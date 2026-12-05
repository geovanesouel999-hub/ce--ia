import { createServer } from "node:http";
import { randomInt, randomUUID } from "node:crypto";
import { WebSocketServer, WebSocket } from "ws";

const HOST = process.env.HOST || "127.0.0.1";
const PORT = Number(process.env.PORT || 8787);
const PAIR_TTL_MS = 120_000;
const MAX_PAYLOAD = 16 * 1024;
const ALLOWED = new Set(["pointer.move", "pointer.click", "key.press", "text.insert", "clipboard.request", "screen.request", "session.stop"]);
const pairs = new Map();
const sessions = new Map();

const server = createServer((req, res) => {
  res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" });
  res.end(JSON.stringify({ service: "GEON Remote Relay", status: "online", transport: "websocket", securePairing: true }));
});
const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_PAYLOAD });

server.on("upgrade", (req, socket, head) => {
  if (req.url !== "/ws") { socket.destroy(); return; }
  wss.handleUpgrade(req, socket, head, ws => wss.emit("connection", ws, req));
});

function send(ws, data) {
  if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data));
}
function newCode() { return String(randomInt(100000, 1_000_000)); }

wss.on("connection", ws => {
  ws.id = randomUUID();
  ws.role = null;
  ws.sessionId = null;

  ws.on("message", raw => {
    let msg;
    try { msg = JSON.parse(raw.toString()); } catch { send(ws, { type: "error", error: "invalid_json" }); return; }
    if (!msg || typeof msg.type !== "string") return;

    if (msg.type === "device.register" && !ws.role) {
      ws.role = "device";
      ws.deviceName = String(msg.deviceName || "Dispositivo").slice(0, 60);
      const code = newCode();
      pairs.set(code, { ws, expiresAt: Date.now() + PAIR_TTL_MS });
      ws.pairCode = code;
      send(ws, { type: "device.pair_code", code, expiresInSeconds: 120, approvalRequired: true });
      return;
    }

    if (msg.type === "controller.pair" && !ws.role) {
      const code = String(msg.code || "");
      const pair = pairs.get(code);
      if (!pair || pair.expiresAt < Date.now() || pair.ws.readyState !== WebSocket.OPEN) {
        pairs.delete(code); send(ws, { type: "error", error: "pair_code_invalid_or_expired" }); return;
      }
      ws.role = "controller";
      ws.sessionId = randomUUID();
      const session = { id: ws.sessionId, controller: ws, device: pair.ws, approved: false };
      sessions.set(session.id, session);
      pair.ws.sessionId = session.id;
      pair.ws.pendingController = ws;
      pairs.delete(code);
      send(ws, { type: "pair.pending", sessionId: session.id, deviceName: pair.ws.deviceName });
      send(pair.ws, { type: "pair.request", sessionId: session.id, controllerId: ws.id, approvalRequired: true });
      return;
    }

    const session = sessions.get(ws.sessionId);
    if (!session) { send(ws, { type: "error", error: "not_paired" }); return; }

    if (msg.type === "pair.approve" && ws === session.device) {
      session.approved = msg.approved === true;
      if (session.approved) {
        send(session.controller, { type: "session.ready", sessionId: session.id });
        send(session.device, { type: "session.ready", sessionId: session.id });
      } else {
        send(session.controller, { type: "error", error: "pairing_rejected" });
        closeSession(session, "rejected");
      }
      return;
    }

    if (msg.type === "command" && ws === session.controller && session.approved) {
      const command = msg.command;
      if (!command || !ALLOWED.has(command.name)) { send(ws, { type: "error", error: "command_not_allowed" }); return; }
      const encoded = JSON.stringify(command);
      if (encoded.length > 4096) { send(ws, { type: "error", error: "command_too_large" }); return; }
      send(session.device, { type: "command", command: { name: command.name, data: command.data ?? {} }, commandId: randomUUID() });
      return;
    }

    if (msg.type === "session.stop") closeSession(session, "stopped");
  });

  ws.on("close", () => {
    if (ws.pairCode) pairs.delete(ws.pairCode);
    const session = sessions.get(ws.sessionId);
    if (session) closeSession(session, "peer_disconnected");
  });
});

function closeSession(session, reason) {
  sessions.delete(session.id);
  for (const peer of [session.controller, session.device]) {
    peer.sessionId = null;
    send(peer, { type: "session.closed", reason });
  }
}
setInterval(() => {
  for (const [code, pair] of pairs) if (pair.expiresAt < Date.now()) {
    pairs.delete(code); send(pair.ws, { type: "error", error: "pair_code_expired" });
  }
}, 10_000).unref();

server.listen(PORT, HOST, () => console.log(`GEON Remote Relay listening on http://${HOST}:${PORT}`));
