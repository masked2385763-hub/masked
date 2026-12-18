// Masked: anonymous random chat server. No database, no logs of messages or IPs.
const http = require("http");
const fs = require("fs");
const path = require("path");
const { WebSocketServer } = require("ws");

const PORT = process.env.PORT || 3000;
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || ""; // e.g. https://masked.com (optional)
const INDEX = path.join(__dirname, "public", "index.html");

const server = http.createServer((req, res) => {
  if (req.url === "/healthz") { res.writeHead(200); return res.end("ok"); }
  fs.readFile(INDEX, (err, data) => {
    if (err) { res.writeHead(500); return res.end("error"); }
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache" });
    res.end(data);
  });
});

const wss = new WebSocketServer({ server, maxPayload: 4096 });
let waiting = [];          // sockets waiting for a stranger
const pubHistory = [];     // last 50 public messages (memory only)

const send = (ws, obj) => { if (ws.readyState === 1) ws.send(JSON.stringify(obj)); };
const online = () => wss.clients.size;
const broadcastOnline = () => { const n = online(); wss.clients.forEach(c => send(c, { t: "online", n })); };
const clean = (s, n) => String(s || "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, n);

function detach(ws, notify) {
  waiting = waiting.filter(w => w !== ws);
  const p = ws.partner;
  if (p) {
    p.partner = null; p.last = ws; ws.last = p;
    p.state = "idle";
    if (notify) send(p, { t: "left" });
  }
  ws.partner = null;
}

function find(ws) {
  detach(ws, true);
  ws.state = "queue";
  const i = waiting.findIndex(w => w !== ws && w.readyState === 1 && w !== ws.last && ws !== w.last);
  if (i === -1) { waiting.push(ws); return send(ws, { t: "searching" }); }
  const other = waiting.splice(i, 1)[0];
  ws.partner = other; other.partner = ws;
  ws.state = other.state = "chat";
  send(ws, { t: "matched" }); send(other, { t: "matched" });
}

wss.on("connection", (ws, req) => {
  if (ALLOWED_ORIGIN && req.headers.origin !== ALLOWED_ORIGIN) return ws.close();
  ws.alias = "Anonymous"; ws.hue = 230; ws.state = "idle"; ws.partner = null; ws.last = null;
  ws.alive = true; ws.lastMsg = 0;
  ws.on("pong", () => { ws.alive = true; });
  send(ws, { t: "online", n: online() });
  broadcastOnline();

  ws.on("message", raw => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (m.t === "hello") { ws.alias = clean(m.alias, 30) || "Anonymous"; ws.hue = Number(m.hue) % 360 || 230; }
    else if (m.t === "find" || m.t === "next") find(ws);
    else if (m.t === "pub") {
      detach(ws, true); ws.state = "pub";
      send(ws, { t: "pubjoined", items: pubHistory });
    }
    else if (m.t === "leave") { detach(ws, true); ws.state = "idle"; }
    else if (m.t === "msg") {
      const text = clean(m.text, 500); const now = Date.now();
      if (!text || now - ws.lastMsg < 600) return;
      ws.lastMsg = now;
      const out = { t: "msg", alias: ws.alias, hue: ws.hue, text, ts: now };
      if (ws.state === "chat" && ws.partner) { send(ws, { ...out, mine: true }); send(ws.partner, out); }
      else if (ws.state === "pub") {
        pubHistory.push(out); if (pubHistory.length > 50) pubHistory.shift();
        wss.clients.forEach(c => { if (c.state === "pub") send(c, { ...out, mine: c === ws }); });
      }
    }
  });

  ws.on("close", () => { detach(ws, true); broadcastOnline(); });
});

setInterval(() => {
  wss.clients.forEach(ws => { if (!ws.alive) return ws.terminate(); ws.alive = false; ws.ping(); });
}, 30000);

server.listen(PORT, () => console.log("Masked running on port " + PORT));
