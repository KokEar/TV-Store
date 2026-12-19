// Local dev server: static files + /api/rpc backed by an embedded Postgres in ./.localdb (never touches the live database).
// Usage: npm run dev [port]   ->  http://localhost:8000  and  http://localhost:8000/admin
process.env.LOCAL_DB = "1";
const http = require("http"), fs = require("fs"), path = require("path");
const rpc = require("./api/rpc.js");
const TYPES = {".html":"text/html; charset=utf-8",".js":"text/javascript",".css":"text/css",".json":"application/json",".svg":"image/svg+xml",".png":"image/png",".jpg":"image/jpeg",".jpeg":"image/jpeg",".webp":"image/webp",".ico":"image/x-icon"};

http.createServer(async (req, res) => {
  const url = decodeURIComponent(req.url.split("?")[0]);
  if (url === "/api/rpc") {
    let raw = ""; for await (const c of req) raw += c;
    try { req.body = raw ? JSON.parse(raw) : {}; } catch { req.body = {}; }
    res.status = c => (res.statusCode = c, res);
    res.json = o => (res.setHeader("content-type", "application/json"), res.end(JSON.stringify(o)));
    res.send = t => res.end(t);
    return rpc(req, res);
  }
  let f = path.join(__dirname, /^\/admin\/?$/.test(url) ? "index.html" : url === "/" ? "index.html" : url);
  if (!f.startsWith(__dirname + path.sep) || /[\\/]\.(env|git|localdb)/.test(f) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.statusCode = 404; return res.end("Not found"); }
  res.setHeader("cache-control", "no-store");
  res.setHeader("content-type", TYPES[path.extname(f)] || "application/octet-stream");
  fs.createReadStream(f).pipe(res);
}).listen(+process.argv[2] || 8000, () => console.log("Local dev server (local database): http://localhost:" + (+process.argv[2] || 8000)));
