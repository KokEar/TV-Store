// Single JSON-RPC style endpoint backed by Neon Postgres.
// POST /api/rpc  { action, token?, ...params }
const { neon } = require("@neondatabase/serverless");
const crypto = require("crypto");

// LOCAL_DB=1 (set by dev-server.js): use an embedded Postgres in ./.localdb instead of Neon, so nothing touches the live database.
const LOCAL = !!process.env.LOCAL_DB;
const DB_URL = LOCAL ? "local" : (process.env.DATABASE_URL || process.env.POSTGRES_URL);
function localSql(){
  let db;
  const open = () => db ||= (async () => {
    const { PGlite } = require(["@electric-sql", "pglite"].join("/"));   // dev-only dependency; keep it out of the Vercel bundle
    const d = new PGlite(require("path").join(__dirname, "..", ".localdb"), { parsers: { 20: Number } });   // int8 -> number, like the Neon driver
    await d.waitReady; return d;
  })();
  return async (strings, ...vals) => {
    let q = strings[0]; vals.forEach((_, i) => q += "$" + (i + 1) + strings[i + 1]);
    return (await (await open()).query(q, vals)).rows;
  };
}
const sql = LOCAL ? localSql() : DB_URL ? neon(DB_URL) : null;
const SECRET = crypto.createHash("sha256").update("tv-store-token|" + (process.env.AUTH_SECRET || DB_URL || "")).digest();
const TOKEN_TTL = 7 * 24 * 3600 * 1000;

const PERMS = {
  admin:   ["sell","discount","viewSales","clearSales","manageProducts","manageUsers","viewOrders"],
  manager: ["sell","discount","viewSales","manageProducts","viewOrders"],
  cashier: ["sell","viewOwnSales","viewOrders"],
};
const ROLES = Object.keys(PERMS);

const SEED_PRODUCTS = [
  [1,"Samsung",'Crystal 43" 4K',43,349],[2,"Samsung",'QLED 55" 4K',55,699],[3,"LG",'UHD 50" Smart',50,429],
  [4,"LG",'OLED 65" C-Series',65,1599],[5,"Sony",'Bravia 55" X80',55,749],[6,"TCL",'32" HD Smart',32,179],
  [7,"TCL",'58" 4K Google TV',58,399],[8,"Hisense",'75" ULED 4K',75,999],
];
const SEED_USERS = [["admin","admin123","admin"],["manager","manager123","manager"],["cashier","cashier123","cashier"]];

class HttpError extends Error { constructor(status, msg){ super(msg); this.status = status; } }
const fail = (s, m) => { throw new HttpError(s, m); };

/* ---- passwords & tokens ---- */
const hashPass = pass => { const salt = crypto.randomBytes(16).toString("hex"); return salt + ":" + crypto.scryptSync(pass, salt, 32).toString("hex"); };
const checkPass = (pass, stored) => {
  const [salt, h] = String(stored).split(":"); if (!salt || !h) return false;
  const a = crypto.scryptSync(pass, salt, 32), b = Buffer.from(h, "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};
const sign = p => { const b = Buffer.from(JSON.stringify(p)).toString("base64url"); return b + "." + crypto.createHmac("sha256", SECRET).update(b).digest("base64url"); };
function verify(token){
  if (!token || typeof token !== "string") return null;
  const [b, s] = token.split("."); if (!b || !s) return null;
  const good = crypto.createHmac("sha256", SECRET).update(b).digest("base64url");
  if (s.length !== good.length || !crypto.timingSafeEqual(Buffer.from(s), Buffer.from(good))) return null;
  try { const p = JSON.parse(Buffer.from(b, "base64url").toString()); return p.e > Date.now() && ROLES.includes(p.r) ? {name:p.n, role:p.r} : null; } catch { return null; }
}

function khmerDesc(p){
  const m = p.model, f = [];
  if (/smart|google tv/i.test(m)) f.push("ស្មាតធីវី ភ្ជាប់អ៊ីនធឺណិត មើល YouTube និង Netflix បាន");
  if (/google tv/i.test(m)) f.push("ប្រើប្រព័ន្ធ Google TV");
  if (/4k/i.test(m)) f.push("គុណភាពរូបភាព 4K Ultra HD ច្បាស់ល្អិត");
  else if (/uhd/i.test(m)) f.push("គុណភាពរូបភាព UHD ច្បាស់");
  if (/qled/i.test(m)) f.push("បច្ចេកវិទ្យា QLED ពណ៌រស់រវើក");
  if (/oled/i.test(m)) f.push("បច្ចេកវិទ្យា OLED ពណ៌ខ្មៅជ្រៅ");
  return `ទូរទស្សន៍ ${p.brand} ទំហំ ${p.size} អ៊ីញ${f.length ? " · " + f.join(" · ") : ""}។ សមស្របសម្រាប់ការមើលកម្សាន្តក្នុងគ្រួសារ។`;
}

/* ---- schema ---- */
// Product images live in Vercel Blob; the database keeps only the public URL.
const DATA_IMG = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+\/=]+)$/;
const BLOB_URL = /^https:\/\/[a-z0-9]+\.public\.blob\.vercel-storage\.com\//;
async function img(v){
  v = String(v ?? ""); if (!v) return "";
  if (/^\/img\/[\w.-]+$/.test(v)) return v;                          // static catalogue image shipped with the site
  if (LOCAL && (DATA_IMG.test(v) || /^https?:\/\//.test(v))) return v;   // local: keep the image as-is, no Blob upload
  if (BLOB_URL.test(v) && v.length < 500) return v;                  // already stored
  const m = DATA_IMG.exec(v); if (!m || v.length > 400000) throw new Error("Invalid or too large image");
  const { put } = require("@vercel/blob");
  const ext = m[1] === "jpeg" ? "jpg" : m[1];
  const r = await put(`products/${Date.now()}-${crypto.randomBytes(4).toString("hex")}.${ext}`, Buffer.from(m[2], "base64"), {access:"public", contentType:"image/" + m[1], addRandomSuffix:false});
  return r.url;
}
let ready;
function ensure(){
  return ready ||= (async () => {
    await sql`create table if not exists products (id serial primary key, brand text not null, model text not null, size int not null, price numeric not null, discount numeric not null default 0, dtype text)`;
    await sql`alter table products add column if not exists description text`;
    await sql`alter table products add column if not exists image text`;
    await sql`alter table products add column if not exists variants jsonb not null default '[]'::jsonb`;
    await sql`alter table products add column if not exists kind text not null default 'tv'`;
    // one-time backfill: products that have never had a description (NULL) get a Khmer one; later edits/blank values are left alone
    for (const p of await sql`select id, brand, model, size from products where description is null`)
      await sql`update products set description = ${khmerDesc(p)} where id = ${p.id} and description is null`;
    // one-time backfill: accessories that have no picture yet get the matching catalogue image shipped in /img
    for (const [re, file] of [[/stv.*remote/i, "stv-remote"], [/lg.*remote/i, "lg-remote"], [/remote/i, "remote"], [/stand/i, "stand"], [/wall\s*mount/i, "wallmount"]])
      for (const p of await sql`select id, model from products where kind = 'accessory' and (image is null or image = '')`)
        if (re.test(p.model)) await sql`update products set image = ${"/img/" + file + ".webp"} where id = ${p.id} and (image is null or image = '')`;
    await sql`create table if not exists users (name text primary key, pass_hash text not null, role text not null)`;
    await sql`create table if not exists sales (id serial primary key, date bigint not null, seller text, customer text, items int not null, total numeric not null)`;
    await sql`create table if not exists orders (id bigint primary key, date bigint not null, customer text not null, phone text not null, status text not null default 'pending', lines jsonb not null, total numeric not null)`;
    await sql`alter table orders add column if not exists address text not null default ''`;
    await sql`create table if not exists carts (name text primary key, cart jsonb not null default '{}'::jsonb)`;
    await sql`create table if not exists meta (key text primary key, value text)`;
    if (LOCAL) {   // local database: a single admin account + the shipped catalogue
      await sql`insert into users (name, pass_hash, role) values ('admin', ${hashPass("admin123")}, 'admin') on conflict do nothing`;
      const claimed = await sql`insert into meta (key, value) values ('seeded','1') on conflict do nothing returning key`;
      if (claimed.length) {
        for (const p of JSON.parse(require("fs").readFileSync(require("path").join(__dirname, "..", "export", "products.json"), "utf8")))
          await sql`insert into products (id,brand,model,size,price,discount,dtype,description,image,kind,variants) values (${p.id},${p.brand},${p.model},${p.size},${p.price},${p.discount || 0},${p.dtype},${p.description || ""},${p.image || null},${p.kind === "accessory" ? "accessory" : "tv"},${JSON.stringify(p.kind === "accessory" ? cleanVariants(p.variants, "accessory") : [])}::jsonb) on conflict do nothing`;
        await sql`select setval(pg_get_serial_sequence('products','id'), (select max(id) from products))`;
      }
      return;
    }
    const [{n}] = await sql`select count(*)::int as n from meta where key = 'seeded'`;
    if (!n) {
      const claimed = await sql`insert into meta (key, value) values ('seeded','1') on conflict do nothing returning key`;
      if (claimed.length) {
        for (const [id,b,m,s,p] of SEED_PRODUCTS) await sql`insert into products (id,brand,model,size,price) values (${id},${b},${m},${s},${p}) on conflict do nothing`;
        await sql`select setval(pg_get_serial_sequence('products','id'), (select max(id) from products))`;
        for (const [n2,p,r] of SEED_USERS) await sql`insert into users (name,pass_hash,role) values (${n2},${hashPass(p)},${r}) on conflict do nothing`;
      }
    }
  })().catch(e => { ready = null; throw e; });
}

/* ---- helpers ---- */
const eff = p => Math.round((p.dtype === "$" ? Math.max(0, p.price - p.discount) : p.price * (1 - p.discount / 100)) * 100) / 100;
const num = (v, min, max) => { v = +v; if (!Number.isFinite(v)) fail(400, "Invalid number"); return Math.min(max, Math.max(min, v)); };
const str = (v, max, what) => { v = String(v ?? "").trim(); if (!v || v.length > max) fail(400, `Invalid ${what}`); return v; };
// per-size prices (accessories): [{size, price}], sorted by size, one entry per size
const cleanVariants = (v, kind) => {
  if (kind !== "accessory" || !Array.isArray(v)) return [];
  const m = new Map();   // size is a label: "32" or a range like "50-60"
  for (const x of v.slice(0, 30)) {
    const mm = /^(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?$/.exec(String(x.size ?? "").trim());
    if (!mm || +mm[1] < 1 || (mm[2] && +mm[2] <= +mm[1])) fail(400, "Invalid size (use e.g. 32 or 50-60)");
    m.set(mm[2] ? `${+mm[1]}-${+mm[2]}` : String(+mm[1]), num(x.price, 0, 1e7));
  }
  return [...m].sort((a, b) => parseInt(a[0]) - parseInt(b[0])).map(([size, price]) => ({size, price}));
};
const need = (user, perm) => { if (!user) fail(401, "Please log in"); if (!(PERMS[user.role] || []).includes(perm)) fail(403, "Not allowed"); };

async function allProducts(onlyDiscounted = false){
  const rows = onlyDiscounted
    ? await sql`select id, brand, model, size, price::float8 as price, discount::float8 as discount, dtype, description, image, kind, variants from products where discount > 0 order by id`
    : await sql`select id, brand, model, size, price::float8 as price, discount::float8 as discount, dtype, description, image, kind, variants from products order by id`;
  return rows.map(r => ({id:r.id, brand:r.brand, model:r.model, size:r.size, price:r.price, discount:r.discount, dtype:r.dtype, description:r.description || "", image:r.image || "", kind:r.kind || "tv", variants:Array.isArray(r.variants) ? r.variants : []}));
}
async function priceLines(lines){
  if (!Array.isArray(lines) || !lines.length || lines.length > 100) fail(400, "Cart is empty");
  const ps = await allProducts(), out = [];
  for (const l of lines) {
    const p = ps.find(x => x.id === +l.id), qty = Math.floor(num(l.qty, 1, 1000));
    if (!p) fail(400, "A product in your cart no longer exists");
    const v = p.variants.length ? p.variants.find(x => String(x.size) === String(l.size)) : null;
    if (p.variants.length && !v) fail(400, "A size in your cart is no longer available");
    out.push({brand:p.brand, model:v ? `${p.model} (${v.size}")` : p.model, qty, price:eff(v ? {...p, price:v.price} : p)});
  }
  return out;
}
const sumLines = ls => Math.round(ls.reduce((s, l) => s + l.price * l.qty, 0) * 100) / 100;

/* ---- actions ---- */
const actions = {
  async login({name, pass}){
    const [u] = await sql`select name, pass_hash, role from users where name = ${String(name || "").trim().toLowerCase()}`;
    if (!u || !checkPass(String(pass || ""), u.pass_hash)) fail(401, "Wrong username or password");
    return {name:u.name, role:u.role, token:sign({n:u.name, r:u.role, e:Date.now() + TOKEN_TTL})};
  },
  async promo(){ return {products: await allProducts(true)}; },   // small + public: lets the hot-deals popup open before the full catalogue arrives
  async state(_, user){
    const out = {products: await allProducts()};
    if (!user) return out;
    const [c] = await sql`select cart from carts where name = ${user.name}`;
    out.cart = c ? c.cart : {};
    const perms = PERMS[user.role];
    if (perms.includes("viewSales")) out.sales = await sql`select date::float8 as date, seller, customer, items, total::float8 as total from sales order by id`;
    else if (perms.includes("viewOwnSales")) out.sales = await sql`select date::float8 as date, seller, customer, items, total::float8 as total from sales where seller = ${user.name} order by id`;
    if (perms.includes("viewOrders")) out.orders = await sql`select id::float8 as id, date::float8 as date, customer, phone, address, status, lines, total::float8 as total from orders where status = 'pending' order by id`;
    if (perms.includes("manageUsers")) out.users = await sql`select name, role from users order by name`;
    return out;
  },
  // staff cart, kept per user so it follows them across devices: { "id" or "id@size": qty }
  async saveCart({cart}, user){
    if (!user) fail(401, "Please log in");
    const clean = {};
    for (const [k, q] of Object.entries(cart && typeof cart === "object" ? cart : {}).slice(0, 100)) {
      if (!/^\d{1,9}(@[\d\-]{1,8})?$/.test(k)) continue;
      const n = Math.floor(+q); if (n >= 1) clean[k] = Math.min(n, 1000);
    }
    await sql`insert into carts (name, cart) values (${user.name}, ${JSON.stringify(clean)}::jsonb) on conflict (name) do update set cart = excluded.cart`;
    return {ok:true};
  },
  async addOrder({name, phone, address, lines}){
    const ls = await priceLines(lines), id = Date.now();
    await sql`insert into orders (id, date, customer, phone, address, lines, total) values (${id}, ${id}, ${str(name,80,"name")}, ${str(phone,40,"phone number")}, ${str(address,200,"address")}, ${JSON.stringify(ls)}::jsonb, ${sumLines(ls)})`;
    return {ok:true};
  },
  async addSale({lines, discount, customer}, user){
    need(user, "sell");
    const ls = await priceLines(lines), sub = sumLines(ls);
    const disc = (PERMS[user.role].includes("discount")) ? num(discount || 0, 0, sub) : 0;
    await sql`insert into sales (date, seller, customer, items, total) values (${Date.now()}, ${user.name}, ${String(customer || "").trim().slice(0,120)}, ${ls.reduce((a,l)=>a+l.qty,0)}, ${Math.round((sub-disc)*100)/100})`;
    return {ok:true};
  },
  async confirmOrder({id}, user){
    need(user, "viewOrders");
    const [o] = await sql`delete from orders where id = ${id} and status = 'pending' returning customer, phone, address, lines, total::float8 as total`;
    if (!o) fail(404, "Order not found (already handled?)");
    await sql`insert into sales (date, seller, customer, items, total) values (${Date.now()}, ${user.name}, ${o.customer + " (" + o.phone + (o.address ? ", " + o.address : "") + ")"}, ${o.lines.reduce((a,l)=>a+l.qty,0)}, ${o.total})`;
    return {ok:true};
  },
  async cancelOrder({id}, user){ need(user, "viewOrders"); await sql`delete from orders where id = ${id}`; return {ok:true}; },
  async clearSales(_, user){ need(user, "clearSales"); await sql`delete from sales`; return {ok:true}; },

  async addProduct(b, user){
    need(user, "manageProducts");
    const kind = b.kind === "accessory" ? "accessory" : "tv", vars = cleanVariants(b.variants, kind);
    await sql`insert into products (brand, model, size, price, description, image, kind, variants) values (${str(b.brand,60,"brand")}, ${str(b.model,120,"model")}, ${kind === "tv" ? Math.round(num(b.size,1,500)) : 0}, ${vars.length ? vars[0].price : num(b.price,0,1e7)}, ${String(b.description ?? "").trim().slice(0,1000)}, ${(await img(b.image)) || null}, ${kind}, ${JSON.stringify(vars)}::jsonb)`;
    return {ok:true};
  },
  async updateProduct(b, user){
    need(user, "manageProducts");
    const kind = b.kind === "accessory" ? "accessory" : "tv", vars = cleanVariants(b.variants, kind);
    await sql`update products set kind=${kind}, variants=${JSON.stringify(vars)}::jsonb, brand=${str(b.brand,60,"brand")}, model=${str(b.model,120,"model")}, size=${kind === "tv" ? Math.round(num(b.size,1,500)) : 0}, price=${vars.length ? vars[0].price : num(b.price,0,1e7)}, description=${String(b.description ?? "").trim().slice(0,1000)} where id=${+b.id}`;
    if (b.image !== undefined) await sql`update products set image=${(await img(b.image)) || null} where id=${+b.id}`;
    return {ok:true};
  },
  async setDiscount({id, discount, dtype}, user){
    need(user, "manageProducts");
    const t = dtype === "$" ? "$" : "%", [p] = await sql`select price::float8 as price from products where id = ${+id}`;
    if (!p) fail(404, "Product not found");
    const d = t === "%" ? num(discount, 0, 100) : num(discount, 0, p.price);
    await sql`update products set discount = ${d}, dtype = ${d ? t : null} where id = ${+id}`;
    return {ok:true};
  },
  async deleteProduct({id}, user){ need(user, "manageProducts"); await sql`delete from products where id = ${+id}`; return {ok:true}; },

  async addUser({name, pass, role}, user){
    need(user, "manageUsers");
    if (!ROLES.includes(role)) fail(400, "Invalid role");
    const n = str(name, 40, "username").toLowerCase();
    if (String(pass || "").length < 4) fail(400, "Password must be at least 4 characters");
    const r = await sql`insert into users (name, pass_hash, role) values (${n}, ${hashPass(String(pass))}, ${role}) on conflict do nothing returning name`;
    if (!r.length) fail(409, "Username already exists");
    return {ok:true};
  },
  async deleteUser({name}, user){
    need(user, "manageUsers");
    if (name === user.name) fail(400, "You can't delete yourself");
    await sql`delete from users where name = ${String(name)}`; return {ok:true};
  },

  // one-time: move images that are still stored inside the database (base64) to Blob
  async migrateImages(_, user){
    need(user, "manageUsers");
    let moved = 0;
    for (const { id } of await sql`select id from products where image like 'data:%'`) {
      const [p] = await sql`select image from products where id = ${id}`;
      let url; try { url = await img(p.image); } catch { continue; }
      await sql`update products set image = ${url} where id = ${id} and image = ${p.image}`; moved++;
    }
    const [{left}] = await sql`select count(*)::int as left from products where image like 'data:%'`;
    return {moved, left};
  },

  // one-time import of data that lived in an admin's browser before the shared database existed
  async migrate({products, sales, orders, force}, user){
    need(user, "manageUsers");
    const [{n}] = await sql`select count(*)::int as n from sales`;
    if (n && !force) fail(409, "The database already has sales; migration skipped");
    if (force) { await sql`delete from sales`; await sql`delete from orders`; }
    if (Array.isArray(products) && products.length) {
      await sql`delete from products`;
      for (const p of products) await sql`insert into products (id,brand,model,size,price,discount,dtype,description,image,kind,variants) values (${+p.id},${String(p.brand)},${String(p.model)},${Math.round(+p.size)},${+p.price},${+p.discount||0},${p.dtype==="$"?"$":(p.discount?"%":null)},${String(p.description||"").slice(0,1000)},${(await img(p.image)) || null},${p.kind==="accessory"?"accessory":"tv"},${JSON.stringify(p.kind==="accessory" ? cleanVariants(p.variants, "accessory") : [])}::jsonb)`;
      await sql`select setval(pg_get_serial_sequence('products','id'), (select max(id) from products))`;
    }
    for (const s of Array.isArray(sales) ? sales : []) await sql`insert into sales (date, seller, customer, items, total) values (${+s.date}, ${String(s.seller||"")}, ${String(s.customer||"")}, ${Math.round(+s.items)||0}, ${+s.total||0})`;
    for (const o of Array.isArray(orders) ? orders : []) await sql`insert into orders (id,date,customer,phone,status,lines,total) values (${+o.id},${+o.date},${String(o.customer)},${String(o.phone)},${o.status==="pending"?"pending":"done"},${JSON.stringify(o.lines||[])}::jsonb,${+o.total||0}) on conflict do nothing`;
    return {ok:true};
  },
};

// When served from localhost (`vercel dev`), forward to the production API so localhost shows the real production data.
// Set LOCAL_DB=1 to use the database directly instead.
const PROD_API = "https://smart-tv-store.vercel.app/api/rpc";

module.exports = async (req, res) => {
  res.setHeader("cache-control", "no-store");
  // CORS so localhost pages can use the production API directly (auth is a bearer token in the body, no cookies)
  res.setHeader("access-control-allow-origin", "*");
  res.setHeader("access-control-allow-headers", "content-type");
  res.setHeader("access-control-allow-methods", "POST, OPTIONS");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({error:"POST only"});
  if (/^(localhost|127\.0\.0\.1|\[::1\]|192\.168\.)/.test(String(req.headers.host || "")) && !LOCAL) {
    try {
      const body = typeof req.body === "string" ? req.body : JSON.stringify(req.body || {});
      const r = await fetch(PROD_API, {method:"POST", headers:{"content-type":"application/json"}, body});
      return res.status(r.status).send(await r.text());
    } catch (e) { console.error(e); return res.status(502).json({error:"Can't reach the production server"}); }
  }
  if (!sql) return res.status(500).json({error:"Database is not configured (missing DATABASE_URL)"});
  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
    const fn = Object.hasOwn(actions, body.action) ? actions[body.action] : null;
    if (!fn) fail(400, "Unknown action");
    await ensure();
    res.status(200).json(await fn(body, verify(body.token)));
  } catch (e) {
    if (e instanceof HttpError) return res.status(e.status).json({error:e.message});
    console.error(e);
    res.status(500).json({error:"Server error"});
  }
};
