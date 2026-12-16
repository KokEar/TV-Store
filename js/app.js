const $ = s => document.querySelector(s);
// Descriptions are stored as "Khmer text (English text)"; show only the part for the current language.
const descText = d => { const m = /^([\s\S]*?)\s*\(([^()]*)\)\s*$/.exec(d || ""); return m ? (lang === "en" ? m[2] : m[1]).trim() || d : d || ""; };
const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const money = n => "$" + Number(n).toLocaleString(undefined,{minimumFractionDigits:Number.isInteger(+n)?0:2,maximumFractionDigits:2});
const load = (k,d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const store = (k,v) => localStorage.setItem(k, JSON.stringify(v));

/* ---------- Roles & permissions ---------- */
const PERMS = {
  admin:   ["sell","discount","viewSales","clearSales","manageProducts","manageUsers"],
  manager: ["sell","discount","viewSales","manageProducts"],
  cashier: ["sell","viewOwnSales","viewOrders"],
  customer:["buy"],            // guest: no login, can only browse and place an order
};
PERMS.admin.push("viewOrders"); PERMS.manager.push("viewOrders");
const GUEST = {name:"guest", role:"customer"};
let session = load("tv_session", null) || GUEST;
if (session.role !== "customer" && !session.token) session = GUEST;   // pre-database sessions carry no token
const can = p => !!session && (PERMS[session.role] || []).includes(p);

/* ---------- State ---------- */
let users = [], products = [], sales = [], orders = [], loading = true;
let cart = load("tv_cart", {});
let mode = "all", brand = "All", editId = null, current = "shop";
const saveAll = () => store("tv_cart", cart);       // only the cart lives in the browser; everything else is in the shared database

/* ---------- Message / confirm dialog ---------- */
const MSG_ICONS = {
  success:'<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  error:'<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5v.01"/>',
  warn:'<path d="M12 4l9 16H3z"/><path d="M12 10v4.5M12 17.5v.01"/>',
  danger:'<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.5v.01"/>',
};
function ask({title, text="", type="info", ok=t("ok"), cancel=null}){
  const d = $("#msg-dlg");
  if (d.open) d.close();
  $("#msg-icon").className = "micon " + type;
  $("#msg-icon").innerHTML = `<svg viewBox="0 0 24 24">${MSG_ICONS[type] || MSG_ICONS.info}</svg>`;
  $("#msg-title").textContent = title;
  $("#msg-text").textContent = text; $("#msg-text").hidden = !text;
  const okB = $("#msg-ok"), caB = $("#msg-cancel");
  okB.textContent = ok; okB.className = "dbtn " + (type === "danger" ? "danger" : "primary");
  caB.textContent = cancel || ""; caB.hidden = !cancel;
  d.showModal(); okB.focus();
  return new Promise(res => {
    const done = v => { okB.onclick = caB.onclick = d.onclose = d.onclick = null; d.close(); res(v); };
    okB.onclick = () => done(true);
    caB.onclick = () => done(false);
    d.onclose = () => done(false);              // Esc
    d.onclick = e => { if (e.target === d) done(false); };
  });
}
const notify  = (title, text, type="info") => ask({title, text, type});
const confirmBox = (title, text, opts={}) => ask({title, text, type:"warn", ok:t("confirm"), cancel:t("cancel"), ...opts});

/* ---------- Server (Neon Postgres via /api/rpc) ---------- */
// On localhost (static server, `vercel dev`, file preview...) talk straight to the production API so both share the same data.
const API_URL = /^(localhost|127\.0\.0\.1|\[::1\]|192\.168\.)/.test(location.hostname) ? "https://smart-tv-store.vercel.app/api/rpc" : "/api/rpc";
async function api(action, body = {}, quiet = false){
  let r, j = {};
  try {
    r = await fetch(API_URL, {method:"POST", headers:{"content-type":"application/json"}, body:JSON.stringify({action, token:session.token, ...body})});
    j = await r.json().catch(() => ({}));
  } catch { if (!quiet) notify(t("conn_title"),t("conn_text"),"error"); throw new Error("network"); }
  if (!r.ok) {
    if (r.status === 401 && session.token && action !== "login") { session = GUEST; localStorage.removeItem("tv_session"); if (!quiet) notify(t("expired"),t("expired_text"),"warn"); refresh(); }
    else if (!quiet) notify(t("wrong"), j.error || t("try_again"),"error");
    throw new Error(j.error || "error");
  }
  return j;
}
async function refresh(){
  try {
    const s = await api("state", {}, true);
    products = s.products; sales = s.sales || []; orders = s.orders || []; users = s.users || [];
    lastState = JSON.stringify(s);
  } catch {}
  loading = false; show(current);
}
// Live sync: poll the server so edits made anywhere (e.g. on production) appear here without a reload.
let lastState = "";
setInterval(async () => {
  if (document.hidden || loading || document.querySelector("dialog[open]")) return;
  try {
    const s = await api("state", {}, true), j = JSON.stringify(s);
    if (j === lastState) return;
    lastState = j; products = s.products; sales = s.sales || []; orders = s.orders || []; users = s.users || [];
    show(current);
  } catch {}
}, 5000);
const act = (action, body) => api(action, body).then(refresh, () => {});

const byId = id => products.find(p => p.id == id);
// Accessories can have a price per TV size (p.variants = [{size, price}]); such cart lines are keyed "id@size"
const hasV = p => !!(p.variants && p.variants.length);
const sizeSel = {};                                        // product id -> size picked on its card
const curV = p => hasV(p) ? (p.variants.find(v => String(v.size) === String(sizeSel[p.id])) || p.variants[0]) : null;
const keyOf = p => hasV(p) ? p.id + "@" + curV(p).size : String(p.id);
const lineOf = k => { const [id, s] = k.split("@"), p = byId(id); return p ? {p, v: s != null ? (p.variants||[]).find(x => String(x.size) === s) || null : null} : null; };
const cartIds = () => Object.keys(cart).filter(k => { const l = lineOf(k); return l && (!hasV(l.p) || l.v); });
// effective price after the product's discount: p.discount is a percent (0-100) or, when p.dtype==="$", a dollar amount
const eff = p => Math.round((p.dtype==="$" ? Math.max(0, p.price - (p.discount||0)) : p.price * (1 - (p.discount||0)/100)) * 100) / 100;
const discLabel = p => p.dtype==="$" ? `-${money(p.discount)}` : `-${p.discount}%`;
const unit = (p, v) => eff(v ? {...p, price:v.price} : p);
const subtotal = () => cartIds().reduce((s,k) => { const l = lineOf(k); return s + unit(l.p, l.v) * cart[k]; }, 0);

/* ---------- Tabs ---------- */
const ICON = {
  shop:'<path d="M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z"/>',
  catalog:'<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>',
  cart:'<path d="M3 4h2l2.4 11h10.2L20 7H6.2M9 20.5v.01M17 20.5v.01"/>',
  sales:'<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"/>',
  products:'<path d="M4 7l8-4 8 4v10l-8 4-8-4zM4 7l8 4 8-4M12 11v10"/>',
  orders:'<path d="M9 4h6l1 2h3v15H5V6h3zM9 12h6M9 16h4"/>',
  users:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.5-4 3-6 6.5-6s6 2 6.5 6M16 4.5a3.5 3.5 0 0 1 0 7M18 14c2 .6 3.3 2.4 3.5 6"/>'};
function tabs(){
  const list = [{v:"shop"},
    {v:"orders",p:"viewOrders"},
    {v:"sales",p:can("viewSales")?"viewSales":"viewOwnSales"},
    {v:"products",p:"manageProducts"},{v:"users",p:"manageUsers"},{v:"catalog"}];
  return list.filter(x => !x.p || can(x.p));
}
function renderTabbar(){
  const bar = $("#tabbar");
  bar.hidden = current==="login";
  bar.innerHTML = tabs().map(tb =>
    `<button data-view="${tb.v}" class="${(tb.v==="catalog" ? current==="shop"&&mode==="acc" : tb.v==="shop" ? current==="shop"&&mode!=="acc" : tb.v===current)?"active":""}"><svg viewBox="0 0 24 24">${ICON[tb.v]}</svg><small>${t("tab."+tb.v)}</small></button>`).join("");
}
function show(v){
  if (v !== "login" && v !== "cart" && !tabs().some(x => x.v === v)) v = "shop";
  if (v === "cart" && !(can("sell")||can("buy"))) v = "shop";   // permission guard
  current = v;
  document.querySelectorAll(".view").forEach(x => x.classList.remove("active"));
  $("#view-"+v).classList.add("active");
  $("#title").textContent = t("t."+v);
  const staff = session.role !== "customer";
  $("#who").textContent = staff ? `${session.name} · ${t("role."+session.role)}` : t("welcome");
  $("#avatar").hidden = !staff; if (staff) $("#avatar").textContent = session.name[0].toUpperCase();
  $("#logout").hidden = !staff;
  $("#login-btn").hidden = staff || v==="login";
  $("#cart-btn").hidden = v==="login" || !(can("sell")||can("buy"));
  $("#cart-btn").classList.toggle("on", v==="cart");
  renderTabbar(); render();
}

/* ---------- Renderers ---------- */
function render(){
  if (current==="shop") { renderChips(); renderSlider(); renderProducts(); }
  if (current==="cart") renderCart();
  if (current==="sales") renderSales();
  if (current==="products") { renderManageProducts(); setPrev(pf); }
  if (current==="users") renderUsers();
  if (current==="orders") renderOrders();
  updateBadge();
}
function updateBadge(){
  const n = cartIds().reduce((a,id)=>a+cart[id],0), b = $("#badge");
  if (b) { b.textContent = n; b.hidden = !n; }
}
const isMode = p => mode==="all" || (mode==="acc") === (p.kind==="accessory");
function renderChips(){
  const bs = ["All", ...new Set(products.filter(p => p.kind!=="accessory").map(p => p.brand))], acc = mode==="acc";
  $("#chips").innerHTML = bs.map(b => `<button class="chip ${!acc && b===brand?"on":""}" data-b="${esc(b)}">${esc(b)}</button>`).join("")
    + `<button class="chip ${acc?"on":""}" data-acc="1">${t("k.acc")}</button>`;
}
function renderSlider(){
  const el = $("#slider"), list = products.filter(p => isMode(p) && (brand==="All"||p.brand===brand));
  const by = {}; list.filter(p => p.kind!=="accessory").forEach(p => (by[p.size] = by[p.size] || []).push(p));
  const cards = Object.keys(by).sort((x, y) => x - y).map(sz => { const g = by[sz], pr = g.map(eff), min = Math.min(...pr), multi = new Set(pr).size > 1, im = (g.find(p => p.image)||{}).image;
    return `<div class="sl-card"><span class="sl-tag">${multi ? g.length+"×" : "TV"}</span>${im ? `<img src="${esc(im)}" alt="">` : '<div class="sl-ph"></div>'}<div class="sl-info"><div class="sl-sz"><b>${sz}<sup>"</sup></b><small>${t("inch")}</small></div><div class="sl-price">${multi ? "<em>"+t("from")+"</em> " : ""}${money(min)}</div></div></div>`; });
  if (mode!=="tv") list.filter(p => p.kind==="accessory").forEach(p => { const v = p.variants && p.variants.length ? p.variants.map(x => x.price) : null;
    cards.push(`<div class="sl-card">${p.image ? `<img src="${esc(p.image)}" alt="">` : '<div class="sl-ph"></div>'}<div class="sl-info"><b class="sl-name">${esc(p.model)}</b><div class="sl-price">${v ? "<em>"+t("from")+"</em> "+money(Math.min(...v)) : money(eff(p))}</div></div></div>`); });
  el.hidden = !cards.length; el.innerHTML = cards.join("");
}
const TG_ICON = '<svg viewBox="0 0 24 24"><path d="M21.5 4.2 2.9 11.4c-1.3.5-1.2 1.2-.2 1.5l4.8 1.5 1.8 5.6c.2.6.1.8.7.8.5 0 .7-.2 1-.5l2.3-2.2 4.8 3.5c.9.5 1.5.2 1.7-.8l3.1-14.8c.3-1.2-.5-1.8-1.4-1.3zM8.3 13.6l9.4-5.9c.4-.3.8-.1.5.2l-7.8 7-.3 3.3z"/></svg>';
const CART_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.6 12.4a1 1 0 0 0 1 .8h9.2a1 1 0 0 0 1-.8L20 7H6"/><path d="M13 8.5v5M10.5 11h5"/></svg>';
function tgLink(p){
  const v = curV(p), msg = I18N.km.tg_msg.replace("{name}", p.brand+" "+p.model+(v ? ` (${v.size}-inch)` : "")).replace("{price}", money(unit(p, v)));
  return (typeof TELEGRAM_USER === "string" && TELEGRAM_USER)
    ? `https://t.me/${encodeURIComponent(TELEGRAM_USER)}?text=${encodeURIComponent(msg)}`
    : `https://t.me/share/url?url=${encodeURIComponent(location.href)}&text=${encodeURIComponent(msg)}`;
}
// t.me is blocked on some networks: try the Telegram app link (tg://) first, fall back to the web link if the app doesn't open
function openTelegram(webUrl){
  const u = new URL(webUrl), m = u.pathname === "/share/url" ? null : u.pathname.slice(1), text = encodeURIComponent(u.searchParams.get("text")||"");
  const app = m ? `tg://resolve?domain=${encodeURIComponent(m)}&text=${text}` : `tg://msg_url?url=${encodeURIComponent(u.searchParams.get("url")||"")}&text=${text}`;
  let left = false; const onHide = () => { left = true; };
  document.addEventListener("visibilitychange", onHide, {once:true}); window.addEventListener("blur", onHide, {once:true});
  location.href = app;
  setTimeout(() => { if (!left) window.open(webUrl, "_blank", "noopener"); }, 1500);
}
document.addEventListener("click", e => {
  const a = e.target.closest && e.target.closest("a.tg"); if (!a) return;
  e.preventDefault(); openTelegram(a.href);
});
function tgUrl(msg){
  return (typeof TELEGRAM_USER === "string" && TELEGRAM_USER)
    ? `https://t.me/${encodeURIComponent(TELEGRAM_USER)}?text=${encodeURIComponent(msg)}`
    : `https://t.me/share/url?url=${encodeURIComponent(location.href)}&text=${encodeURIComponent(msg)}`;
}
const picInner = p => p.image ? `<img src="${esc(p.image)}" alt="${esc(p.brand+" "+p.model)}" loading="lazy">` : '<div class="tv"><div class="screen"></div></div>';
function tags(p){
  const t=p.kind==="accessory" ? [] : [p.size+'"']; (p.model.match(/OLED|QLED|ULED|UHD|4K|HD|Smart|Google TV/gi)||[]).forEach(x=>{ if(!t.includes(x)) t.push(x); });
  return t.slice(0,4).map(x=>`<span class="tag">${esc(x)}</span>`).join("");
}
function renderProducts(){
  const q = $("#search").value.toLowerCase();
  const list = products.filter(p => isMode(p) && (brand==="All"||p.brand===brand) && (p.brand+" "+p.model).toLowerCase().includes(q));
  $("#products").innerHTML = list.map(p => { const v = curV(p), k = keyOf(p), n = cart[k]||0; return `
    <article class="item pcard">
      <div class="pic">${p.discount ? `<span class="off badge">${discLabel(p)}</span>` : ""}${picInner(p)}
        ${n ? `<div class="qty corner"><button data-dec="${k}">−</button><b>${n}</b><button data-add="${k}">+</button></div>`
            : `<button class="add corner" data-add="${k}" aria-label="${t("add_cart")}" title="${t("add_cart")}">${CART_ICON}</button>`}
      </div>
      <div class="info">
        <small class="brand">${esc(p.brand)}</small>
        <h3>${esc(p.model)}</h3>
        ${v ? `<select class="vsel" data-sel="${p.id}" aria-label="${t("inch")}">${p.variants.map(x => `<option value="${x.size}"${String(x.size)===String(v.size)?" selected":""}>${x.size}" · ${money(x.price)}</option>`).join("")}</select>` : ""}
        <div class="tags">${tags(p)}</div>${p.description ? `<p class="desc">${esc(descText(p.description))}</p>` : ""}
        <div class="foot"><span class="price">${money(unit(p, v))}${p.discount ? ` <s class="was">${money(v ? v.price : p.price)}</s>` : ""}</span></div>
        <a class="tg" href="${tgLink(p)}" target="_blank" rel="noopener" aria-label="${t("chat_tg")}" title="${t("chat_tg")}">${TG_ICON}<span>${t("chat_tg")}</span></a>
      </div>
    </article>`; }).join("") || `<p class="empty">${loading ? t("loading") : t(mode==="acc" ? "no_acc" : "no_tvs")}</p>`;
}
const EMPTY = {
  cart:'<svg viewBox="0 0 24 24"><path d="M3 4h2l2.4 11h10.2L20 7H6.2M9 20.5v.01M17 20.5v.01"/></svg>',
  sales:'<svg viewBox="0 0 24 24"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"/></svg>'};
/* ---------- Telegram phone verification: the typed number must be shared back by the same person in the bot chat ---------- */
let tgBot, vtoken = "", vphone = "", vpoll;   // tgBot: undefined = not asked yet, "" = bot not configured; vphone = number verified for vtoken
const natl = v => String(v).replace(/\D/g, "").replace(/^(00)?(855)?0*/, "");
const phoneOk = () => !!vphone && natl(vphone) === natl($("#phone").value);
function tgStop(){ clearInterval(vpoll); vpoll = null; }
function tgStatus(html){ const b = $("#tg-login"); b.hidden = !html; b.innerHTML = html || ""; }
// Returns true when the typed phone is verified; otherwise opens the bot, waits, and runs onDone() once verified.
async function tgVerifyPhone(onDone){
  const phone = $("#phone").value.trim();
  tgStop(); vtoken = ""; vphone = "";
  try {
    const r = await api("tgStart", {phone}, true); vtoken = r.token;
    const app = `tg://resolve?domain=${r.bot}&start=${r.token}`, web = `https://t.me/${r.bot}?start=${r.token}`;
    tgStatus(`<span>⏳ ${esc(t("tg_waiting"))}</span> <a href="${web}" target="_blank" rel="noopener">${esc(t("tg_open"))}</a>`);
    location.href = app;
    const t0 = Date.now();
    vpoll = setInterval(async () => {
      if (Date.now() - t0 > 10 * 60 * 1000) { tgStop(); return tgStatus(""); }
      try {
        const c = await api("tgCheck", {vtoken}, true);
        if (c.bad) { tgStop(); tgStatus(""); return notify(t("tg_needed"), t("tg_mismatch"), "error"); }
        if (!c.verified) return;
        tgStop(); vphone = c.phone; tgStatus("✅ " + t("tg_ok").replace("{n}", c.phone)); onDone();
      } catch {}
    }, 2000);
  } catch { tgStatus(""); notify(t("wrong"), t("try_again"), "error"); }
}
async function tgWidget(){
  if (tgBot === undefined) { try { tgBot = (await api("tgBot", {}, true)).bot || ""; } catch { return; } }
  if (!tgBot || !vpoll && !vphone) tgStatus("");
}
$("#phone").addEventListener("input", () => { if (vphone && !phoneOk()) { vphone = ""; vtoken = ""; tgStatus(""); } });
function renderCart(){
  const ids = cartIds();
  $("#cart-items").innerHTML = ids.map(id => { const {p, v} = lineOf(id), n = cart[id]; return `
    <div class="citem">
      <div class="pic sm">${picInner(p)}</div>
      <div class="info">
        <small class="brand">${esc(p.brand)}</small>
        <h3>${esc(p.model)}${v ? ` (${v.size}")` : ""}</h3>
        <div class="foot"><div class="qty"><button data-dec="${id}">−</button><b>${n}</b><button data-add="${id}">+</button></div>
        <span class="price">${money(unit(p, v)*n)}</span></div>
      </div>
      <button class="rm" data-rm="${id}" aria-label="${t("remove")}">✕</button>
    </div>`; }).join("") || `<div class="emptybox">${EMPTY.cart}<h3>${t("cart_empty")}</h3><p>${t("cart_empty_sub")}</p><button class="btn primary" data-view="shop">${t("browse")}</button></div>`;
  $("#cart-summary").hidden = !ids.length;
  $("#discount-wrap").hidden = !can("discount");
  const sub = subtotal(), disc = can("discount") ? Math.min(Math.max(+$("#discount").value||0,0), sub) : 0;
  $("#subtotal").textContent = money(sub);
  $("#total").textContent = money(sub - disc);
  const buy = !can("sell");
  $("#phone").hidden = !buy; $("#address").hidden = !buy; tgWidget();
  $("#customer").placeholder = buy ? t("your_name") : t("cust_opt");
  $("#checkout").textContent = (buy ? t("buy_now") : t("complete_sale")) + ` · ${money(sub - disc)}`;
}
function mySales(){ return can("viewSales") ? sales : sales.filter(s => s.seller === session.name); }
function dayLabel(ts){
  const d=new Date(ts), n=new Date(), y=new Date(Date.now()-864e5);
  if (d.toDateString()===n.toDateString()) return t("today");
  if (d.toDateString()===y.toDateString()) return t("yesterday");
  return d.toLocaleDateString(lang==="km"?"km-KH":undefined,{weekday:"short",day:"numeric",month:"short"});
}
function renderSales(){
  const list = mySales(), sum = list.reduce((s,x)=>s+x.total,0);
  $("#rev-label").textContent = can("viewSales") ? t("total_rev") : t("my_rev");
  $("#revenue").textContent = money(sum);
  $("#orders").textContent = list.length;
  $("#avg").textContent = money(list.length ? sum/list.length : 0);
  let last = "";
  $("#sales-list").innerHTML = list.slice().reverse().map(s => {
    const day = dayLabel(s.date), head = day!==last ? `<h4 class="day">${day}</h4>` : ""; last = day;
    const who = s.customer || t("walkin");
    return head + `<div class="sale"><div class="sav">${esc(who[0].toUpperCase())}</div>
      <div class="sinfo"><b>${esc(who)}</b>
        <small>${new Date(s.date).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})} · ${s.items} ${t(s.items>1?"items":"item")}${can("viewSales") ? " · "+esc(s.seller||"?") : ""}</small></div>
      <b class="amt">${money(s.total)}</b></div>`; }).join("")
    || `<div class="emptybox">${EMPTY.sales}<h3>${t("no_sales")}</h3><p>${t("no_sales_sub")}</p></div>`;
  $("#clear-sales").hidden = !can("clearSales") || !list.length;
}
function renderManageProducts(){
  $("#p-save").textContent = t(editId ? "save_changes" : "add_product");
  $("#p-list").innerHTML = products.map(p => `
    <div class="row"><div class="rthumb">${p.image ? `<img src="${esc(p.image)}" alt="">` : ""}</div><div style="flex:1;min-width:0"><b>${esc(p.brand)}</b> <small>${p.kind==="accessory" ? t("k.acc") : p.size+'"'}</small><br><small>${esc(p.model)}</small>${p.description ? `<p class="desc">${esc(descText(p.description))}</p>` : "<br>"}${hasV(p) ? `<small>${p.variants.map(x => `${x.size}" ${money(x.price)}`).join(" · ")}</small>` : p.discount ? `<s class="was">${money(p.price)}</s> <b>${money(eff(p))}</b> <span class="off">${discLabel(p)}</span>` : money(p.price)}</div>
    <div class="acts"><button data-disc="${p.id}">${t("discount")}</button><button data-edit="${p.id}">${t("edit")}</button><button class="del" data-delp="${p.id}">${t("delete")}</button></div></div>`).join("")
    || `<p class="empty">${t("no_products")}</p>`;
}
function renderUsers(){
  $("#u-list").innerHTML = users.map(u => `
    <div class="row"><div><b>${esc(u.name)}</b> <span class="role ${u.role}">${t("role."+u.role)}</span></div>
    <div class="acts">${u.name===session.name ? `<small>${t("you")}</small>` : `<button class="del" data-delu="${esc(u.name)}">${t("delete")}</button>`}</div></div>`).join("");
}

/* ---------- Events ---------- */
document.addEventListener("click", e => {
  const btn = e.target.closest("button"); if (!btn) return;
  const d = btn.dataset;
  if (d.b) { brand = d.b; mode = brand==="All" ? "all" : "tv"; render(); }
  if (d.acc) { mode = "acc"; brand = "All"; render(); }
  if (d.add && (can("sell")||can("buy"))) { cart[d.add] = (cart[d.add]||0)+1; saveAll(); render(); }
  if (d.dec) { if(--cart[d.dec] <= 0) delete cart[d.dec]; saveAll(); render(); }
  if (d.rm) { delete cart[d.rm]; saveAll(); render(); }
  if (d.view==="catalog") { mode = "acc"; brand = "All"; show("shop"); }
  else if (d.view) { if (d.view==="shop") { mode = "all"; brand = "All"; } show(d.view); }
  if (d.edit && can("manageProducts")) {
    const p = byId(d.edit); editId = p.id;
    $("#p-brand").value=p.brand; $("#p-model").value=p.model; $("#p-kind").value=p.kind||"tv"; $("#p-size").value=p.size||""; $("#p-vrows").innerHTML=(p.variants||[]).map(v=>varRow(v.size,v.price)).join(""); kindUI(); $("#p-price").value=p.price; $("#p-desc").value=p.description||""; pImage=undefined; setPrev(p.image||"");
    $("#p-save").textContent=t("save_changes"); $("#p-cancel").hidden=false; scrollTo(0,0);
  }
  if (d.disc && can("manageProducts")) openDiscount(byId(d.disc));
  if (d.delp && can("manageProducts")) {
    const id = d.delp, p = byId(id);
    confirmBox(t("del_prod"), p ? t("del_prod_text",{name:p.brand+" "+p.model}) : "", {type:"danger", ok:t("delete")})
      .then(y => { if (y) { Object.keys(cart).filter(k => k.split("@")[0] == id).forEach(k => delete cart[k]); saveAll(); act("deleteProduct", {id:+id}); } });
  }
  if (d.delu && can("manageUsers")) {
    const n = d.delu;
    confirmBox(t("del_user",{name:n}), t("del_user_text"), {type:"danger", ok:t("delete")})
      .then(y => { if (y) act("deleteUser", {name:n}); });
  }
});
$("#search").addEventListener("input", renderProducts);
$("#discount").addEventListener("input", renderCart);

$("#login-form").addEventListener("submit", async e => {
  e.preventDefault();
  const form = e.target;
  try {
    const u = await api("login", {name:$("#l-user").value, pass:$("#l-pass").value}, true);
    session = {name:u.name, role:u.role, token:u.token}; store("tv_session", session);
    $("#l-err").hidden = true; form.reset(); await refresh(); show("shop"); offerMigration();
  } catch { $("#l-err").textContent = t("wrong_login"); $("#l-err").hidden = false; }
});
$("#logout").addEventListener("click", () => {
  session = GUEST; localStorage.removeItem("tv_session"); cart = {}; saveAll(); sales = []; orders = []; users = []; refresh();
});

$("#checkout").addEventListener("click", async () => {
  if (!cartIds().length) return notify(t("cart_empty_t"),t("cart_empty_t_text"),"warn");
  const lines = cartIds().map(k => ({id:+k.split("@")[0], size:k.includes("@") ? k.split("@")[1] : undefined, qty:cart[k]}));
  const btn = $("#checkout"); btn.disabled = true;
  try {
    if (!can("sell")) {                                   // customer: place an order for staff to confirm
      if (!can("buy")) return;
      const name = $("#customer").value.trim(), phone = $("#phone").value.trim(), address = $("#address").value.trim();
      if (!name || !phone || !address) return notify(t("details"),t("details_text"),"warn");
      if (tgBot === undefined) await tgWidget();
      if (tgBot && !phoneOk()) { await tgVerifyPhone(() => $("#checkout").click()); return; }   // bot configured: the typed phone must be verified via Telegram first
      const km = I18N.km, items = cartIds().map(k => { const {p, v} = lineOf(k); return `• ${cart[k]} × ${p.brand} ${p.model}${v ? ` (${v.size}-inch)` : ""} — ${money(unit(p, v) * cart[k])}`; }).join("\n");
      const msg = km.order_msg.replace("{items}", items).replace("{total}", money(subtotal())).replace("{name}", name).replace("{phone}", phone).replace("{address}", address);
      const res = await api("addOrder", {name, phone, address, lines, vtoken});
      cart = {}; $("#customer").value = ""; $("#phone").value = ""; $("#address").value = ""; vtoken = vphone = ""; tgStatus("");
      saveAll(); await refresh();
      if (res.sent) return notify(t("placed"),t("placed_text"),"success");   // server already sent it to Telegram
      openTelegram(tgUrl(msg)); return;                                       // bot not configured: open Telegram with the message instead
    }
    await api("addSale", {lines, discount:$("#discount").value, customer:$("#customer").value.trim()});
    cart = {}; $("#discount").value = 0; $("#customer").value = "";
    saveAll(); await refresh(); notify(t("sale_done"),t("sale_done_text"),"success");
  } catch {} finally { btn.disabled = false; }
});
$("#clear-sales").addEventListener("click", () => {
  if (can("clearSales")) confirmBox(t("clear_q"), t("clear_text"), {type:"danger", ok:t("clear_ok")}).then(y => { if (y) act("clearSales"); });
});

let pImage; // undefined = unchanged, "" = removed, data URL = new photo
function setPrev(src){
  pf = src; $("#p-prev").classList.toggle("has", !!src);
  $("#p-prev").innerHTML = src ? `<img src="${esc(src)}" alt=""><span class="chg">${t("upload_photo")}</span>` : `<svg viewBox="0 0 24 24"><path d="M4 8a2 2 0 0 1 2-2h1.5l1.2-1.6A1 1 0 0 1 9.500 4h5a1 1 0 0 1 .8.4L16.500 6H18a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM12 16a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7z"/></svg><b>${t("upload_photo")}</b><small>JPG · PNG · WebP</small>`; $("#p-rmimg").hidden = !src;
}
let pf = "";
function shrink(file, max=700){ return new Promise((ok, no) => {
  const im = new Image(), u = URL.createObjectURL(file);
  im.onload = () => { const r = Math.min(1, max/Math.max(im.width, im.height)), c = document.createElement("canvas");
    c.width = Math.round(im.width*r); c.height = Math.round(im.height*r);
    const x = c.getContext("2d"); x.fillStyle="#fff"; x.fillRect(0,0,c.width,c.height); x.drawImage(im,0,0,c.width,c.height);
    URL.revokeObjectURL(u); ok(c.toDataURL("image/jpeg",.82)); };
  im.onerror = () => no(new Error("bad image")); im.src = u; }); }
$("#p-file").addEventListener("change", async e => {
  const f = e.target.files[0]; e.target.value = ""; if (!f) return;
  try { pImage = await shrink(f); setPrev(pImage); } catch { alert(t("no_image")); }
});
$("#p-rmimg").addEventListener("click", () => { pImage = ""; setPrev(""); });
function varRow(size="", price=""){
  return `<div class="vrow"><input type="text" inputmode="text" placeholder="${t("inch")} (32 / 50-60)" value="${size}" data-vs><input type="number" min="0" step="any" inputmode="decimal" placeholder="${t("price")}" value="${price}" data-vp><button type="button" class="vx" data-vx aria-label="${t("remove")}">✕</button></div>`;
}
function readVars(){
  return [...document.querySelectorAll("#p-vrows .vrow")].map(r => ({size:r.querySelector("[data-vs]").value.trim(), price:+r.querySelector("[data-vp]").value}))
    .filter(v => v.size && r2(v.price));
}
const r2 = n => Number.isFinite(n) && n >= 0;
function kindUI(){
  const a = $("#p-kind").value==="accessory", hv = a && !!$("#p-vrows").children.length;
  $("#p-size").hidden = a; $("#p-size").required = !a;
  $("#p-vars").hidden = !a;
  $("#p-price").hidden = hv; $("#p-price").required = !hv;
}
$("#p-addvar").addEventListener("click", () => { $("#p-vrows").insertAdjacentHTML("beforeend", varRow()); kindUI(); });
$("#p-vrows").addEventListener("click", e => { if (e.target.closest("[data-vx]")) { e.target.closest(".vrow").remove(); kindUI(); } });
document.addEventListener("change", e => { const sel = e.target.closest("[data-sel]"); if (sel) { sizeSel[sel.dataset.sel] = sel.value; render(); } });
$("#p-kind").addEventListener("change", kindUI);
function resetPForm(){ editId=null; $("#p-vrows").innerHTML=""; setTimeout(kindUI); pImage=undefined; setPrev(""); $("#p-form").reset(); $("#p-save").textContent=t("add_product"); $("#p-cancel").hidden=true; }
$("#p-cancel").addEventListener("click", resetPForm);
$("#p-form").addEventListener("submit", e => {
  e.preventDefault(); if (!can("manageProducts")) return;
  const data = {brand:$("#p-brand").value.trim(), model:$("#p-model").value.trim(), kind:$("#p-kind").value, variants:readVars(), size:+$("#p-size").value, price:+$("#p-price").value, description:$("#p-desc").value}; if (pImage !== undefined) data.image = pImage;
  act(editId ? "updateProduct" : "addProduct", {...data, id:editId}); resetPForm();
});
$("#u-form").addEventListener("submit", e => {
  e.preventDefault(); if (!can("manageUsers")) return;
  const name = $("#u-name").value.trim().toLowerCase();
  const form = e.target;
  api("addUser", {name, pass:$("#u-pass").value, role:$("#u-role").value}).then(() => { form.reset(); refresh(); }, () => {});
});


$("#login-btn").addEventListener("click", () => show("login"));
$("#back-shop").addEventListener("click", () => show("shop"));

/* ---------- Customer orders (staff) ---------- */
function renderOrders(){
  const pending = orders.filter(o => o.status==="pending");
  $("#o-count").textContent = pending.length;
  $("#o-list").innerHTML = pending.slice().reverse().map(o => `
    <div class="order">
      <div class="ohead"><div><b>${esc(o.customer)}</b><br><small>📞 ${esc(o.phone)} · ${new Date(o.date).toLocaleString()}</small>${o.address ? `<br><small>📍 ${esc(o.address)}</small>` : ""}${o.tg ? `<br><small>✈️ ${esc(o.tg)}</small>` : ""}</div><b class="amt">${money(o.total)}</b></div>
      <ul>${o.lines.map(l => `<li><span>${l.qty} × ${esc(l.brand)} ${esc(l.model)}</span><span>${money(l.price*l.qty)}</span></li>`).join("")}</ul>
      <div class="acts"><button class="ok" data-confirm="${o.id}">${t("confirm_sale")}</button><button class="del" data-cancel="${o.id}">${t("cancel")}</button></div>
    </div>`).join("") || `<div class="emptybox">${EMPTY.sales}<h3>${t("no_pending")}</h3><p>${t("no_pending_sub")}</p></div>`;
}
document.addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b || !can("viewOrders")) return;
  if (b.dataset.confirm) act("confirmOrder", {id:+b.dataset.confirm});
  if (b.dataset.cancel) { const id = +b.dataset.cancel; confirmBox(t("cancel_order"), t("cancel_order_text"), {type:"danger", ok:t("cancel_order_ok"), cancel:t("keep")}).then(y => { if (y) act("cancelOrder", {id}); }); }
});

$("#lang-btn").addEventListener("click", () => { lang = lang==="en" ? "km" : "en"; localStorage.setItem("tv_lang", lang); applyStatic(); show(current); });
applyStatic();
show("shop");
refresh();

/* ---------- Discount dialog ---------- */
let discP = null, dType = "%";
const dlg = $("#disc-dlg"), dIn = $("#disc-input");
const PRESETS = {"%":[5,10,15,20,25,30], "$":[10,20,50,100,200]};
const clampVal = v => { v = Math.max(0, +v || 0); return dType==="%" ? Math.min(100, v) : Math.min(discP.price, v); };
function discPreview(){
  const v = clampVal(dIn.value);
  $("#disc-old").textContent = v ? money(discP.price) : "";
  $("#disc-new").textContent = money(eff({price:discP.price, discount:v, dtype:dType}));
  [...$("#disc-chips").children].forEach(c => c.classList.toggle("on", +c.dataset.val === v));
}
function setDType(ty){
  dType = ty;
  [...$("#disc-type").children].forEach(b => b.classList.toggle("on", b.dataset.t === ty));
  $("#disc-unit").textContent = ty;
  $("#disc-label").textContent = ty==="%" ? t("d.label_pct") : t("d.label_amt");
  dIn.max = ty==="%" ? 100 : discP.price;
  $("#disc-chips").innerHTML = PRESETS[ty].map(n => `<button type="button" data-val="${n}">${ty==="$" ? "$"+n : n+"%"}</button>`).join("");
  discPreview();
}
function openDiscount(p){
  discP = p;
  $("#disc-name").textContent = `${p.brand} ${p.model} · ${money(p.price)}`;
  dIn.value = p.discount || "";
  $("#disc-remove").hidden = !p.discount;
  setDType(p.dtype==="$" ? "$" : "%");
  dlg.showModal(); dIn.focus(); dIn.select();
}
$("#disc-type").addEventListener("click", e => { const b = e.target.closest("button"); if (b && b.dataset.t !== dType) { dIn.value = ""; setDType(b.dataset.t); } });
$("#disc-chips").addEventListener("click", e => { const b = e.target.closest("button"); if (b) { dIn.value = b.dataset.val; discPreview(); } });
dIn.addEventListener("input", discPreview);
$("#disc-cancel").addEventListener("click", () => dlg.close());
$("#disc-remove").addEventListener("click", () => { act("setDiscount", {id:discP.id, discount:0}); dlg.close(); });
$("#disc-form").addEventListener("submit", () => { act("setDiscount", {id:discP.id, discount:clampVal(dIn.value), dtype:dType}); });
dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });

$("#export-json").addEventListener("click", async () => {
  if (session.role !== "admin") return;
  try {
    const s = await api("state");   // fresh copy from the server
    const out = {exported_at:new Date().toISOString(), products:s.products, sales:s.sales||[], orders:s.orders||[], users:s.users||[]};
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(out, null, 2)], {type:"application/json"}));
    a.download = "tv-store-" + new Date().toISOString().slice(0,10) + ".json";
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  } catch {}
});
$("#upload-local").addEventListener("click", async () => {
  if (session.role !== "admin") return;
  const lp = load("tv_products", null);
  if (!lp || !lp.length) return notify(t("nothing"),t("nothing_text"),"info");
  if (!await confirmBox(t("up_q"), t("up_text",{p:lp.length,s:load("tv_sales", []).length}), {ok:t("up_ok")})) return;
  api("migrate", {products:lp, sales:load("tv_sales", []), orders:load("tv_orders", []), force:true})
    .then(() => { localStorage.setItem("tv_migrated", "1"); notify(t("up_done"),t("up_done_text"),"success"); refresh(); }, () => {});
});

/* ---------- One-time import of this browser's old local data (admin only) ---------- */
async function offerMigration(){
  if (session.role !== "admin" || localStorage.getItem("tv_migrated")) return;
  const lp = load("tv_products", null);
  if (!lp || !lp.length) return;
  if (!await confirmBox(t("up_q"), t("mig_text"), {type:"info", ok:t("mig_ok"), cancel:t("not_now")})) return;
  api("migrate", {products:lp, sales:load("tv_sales", []), orders:load("tv_orders", [])})
    .then(() => { localStorage.setItem("tv_migrated", "1"); notify(t("up_done"),t("mig_done_text"),"success"); refresh(); }, () => {});
}

// slider: mouse wheel scrolls sideways, click-drag to pan (scrollbar is hidden)
(() => { const el = document.getElementById("slider"); if (!el) return; let down = false, x0 = 0, s0 = 0;
  el.addEventListener("wheel", e => { if (el.scrollWidth > el.clientWidth && Math.abs(e.deltaY) > Math.abs(e.deltaX)) { e.preventDefault(); el.scrollLeft += e.deltaY; } }, {passive:false});
  el.addEventListener("pointerdown", e => { if (e.pointerType !== "mouse") return; down = true; x0 = e.clientX; s0 = el.scrollLeft; });
  addEventListener("pointermove", e => { if (!down) return; const d = e.clientX - x0; if (Math.abs(d) > 4) el.classList.add("drag"); el.scrollLeft = s0 - d; });
  addEventListener("pointerup", () => { down = false; el.classList.remove("drag"); });
})();

// slider: gentle auto-scroll left -> right, bounces at the ends, pauses while touched/hovered
(() => { const el = document.getElementById("slider"); if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  let pos = 0, dir = 1, hold = false, resume = 0;
  const pause = () => { hold = true; clearTimeout(resume); }, go = (ms = 1500) => { clearTimeout(resume); resume = setTimeout(() => { pos = el.scrollLeft; hold = false; }, ms); };
  el.addEventListener("mouseenter", pause); el.addEventListener("mouseleave", () => go(300));
  el.addEventListener("touchstart", pause, {passive:true}); el.addEventListener("touchend", () => go(2500), {passive:true});
  el.addEventListener("wheel", () => { pause(); go(2500); }, {passive:true});
  (function tick() { const max = el.scrollWidth - el.clientWidth;
    if (!hold && max > 0 && !el.hidden) { pos += dir * 0.6; if (pos >= max) { pos = max; dir = -1; } else if (pos <= 0) { pos = 0; dir = 1; } el.scrollLeft = pos; }
    requestAnimationFrame(tick); })();
})();
