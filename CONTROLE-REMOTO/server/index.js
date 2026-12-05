import { createServer } from "node:http";
import { randomInt, randomUUID } from "node:crypto";
import { WebSocketServer, WebSocket } from "ws";
import { validateCommand } from "./protocol.js";

const HOST = process.env.HOST || "127.0.0.1";
const PORT = Number(process.env.PORT || 8787);
const PAIR_TTL_MS = 120_000;
const MAX_PAYLOAD = 16 * 1024;
const MAX_MESSAGES_PER_WINDOW = 60;
const RATE_WINDOW_MS = 10_000;
const pairs = new Map();
const sessions = new Map();
const deviceSessions = new WeakMap();

const server = createServer((req, res) => {
  if (req.url !== "/health") {
    res.writeHead(404, { "content-type": "application/json", "cache-control": "no-store" });
    res.end(JSON.stringify({ error: "not_found" }));
    return;
  }
  res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" });
  res.end(JSON.stringify({ service: "GEON Remote Relay", status: "online", transport: "websocket" }));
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
function closeSession(session, reason) {
  if (!sessions.has(session.id)) return;
  sessions.delete(session.id);
  deviceSessions.delete(session.device);
  for (const peer of [session.controller, session.device]) {
    if (peer.sessionId === session.id) peer.sessionId = null;
    send(peer, { type: "session.closed", reason });
  }
}
function rateLimited(ws) {
  const now = Date.now();
  if (now - ws.rateWindowStart >= RATE_WINDOW_MS) {
    ws.rateWindowStart = now;
    ws.messageCount = 0;
  }
  ws.messageCount += 1;
  return ws.messageCount > MAX_MESSAGES_PER_WINDOW;
}

wss.on("connection", ws => {
  ws.id = randomUUID();
  ws.role = null;
  ws.sessionId = null;
  ws.rateWindowStart = Date.now();
  ws.messageCount = 0;

  ws.on("message", raw => {
    if (rateLimited(ws)) {
      send(ws, { type: "error", error: "rate_limited" });
      ws.close(1008, "Rate limit exceeded");
      return;
    }
    let msg;
    try { msg = JSON.parse(raw.toString()); } catch {
      send(ws, { type: "error", error: "invalid_json" }); return;
    }
    if (!msg || typeof msg.type !== "string") {
      send(ws, { type: "error", error: "invalid_message" }); return;
    }

    if (msg.type === "device.register" && !ws.role) {
      ws.role = "device";
      ws.deviceName = typeof msg.deviceName === "string" ? msg.deviceName.trim().slice(0, 60) : "Dispositivo";
      let code;
      do { code = newCode(); } while (pairs.has(code));
      pairs.set(code, { ws, expiresAt: Date.now() + PAIR_TTL_MS });
      ws.pairCode = code;
      send(ws, { type: "device.pair_code", code, expiresInSeconds: 120, approvalRequired: true });
      return;
    }

    if (msg.type === "controller.pair" && !ws.role) {
      const code = typeof msg.code === "string" ? msg.code : "";
      const pair = pairs.get(code);
      if (!pair || pair.expiresAt < Date.now() || pair.ws.readyState !== WebSocket.OPEN) {
        pairs.delete(code);
        send(ws, { type: "error", error: "pair_code_invalid_or_expired" }); return;
      }
      if (deviceSessions.has(pair.ws)) {
        send(ws, { type: "error", error: "device_already_in_session" }); return;
      }
      ws.role = "controller";
      ws.sessionId = randomUUID();
      const session = { id: ws.sessionId, controller: ws, device: pair.ws, approved: false };
      sessions.set(session.id, session);
      deviceSessions.set(pair.ws, session.id);
      pair.ws.sessionId = session.id;
      pairs.delete(code);
      send(ws, { type: "pair.pending", sessionId: session.id, deviceName: pair.ws.deviceName });
      send(pair.ws, { type: "pair.request", sessionId: session.id, controllerId: ws.id, approvalRequired: true });
      return;
    }

    const session = sessions.get(ws.sessionId);
    if (!session) { send(ws, { type: "error", error: "not_paired" }); return; }

    if (msg.type === "pair.approve" && ws === session.device && !session.approved) {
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
      const error = validateCommand(msg.command);
      if (error) { send(ws, { type: "error", error }); return; }
      send(session.device, {
        type: "command",
        command: { name: msg.command.name, data: msg.command.data ?? {} },
        commandId: randomUUID()
      });
      return;
    }

    if (msg.type === "session.stop" && (ws === session.controller || ws === session.device)) {
      closeSession(session, "stopped");
      return;
    }
    send(ws, { type: "error", error: "message_not_allowed" });
  });

  ws.on("close", () => {
    if (ws.pairCode) pairs.delete(ws.pairCode);
    const session = sessions.get(ws.sessionId);
    if (session) closeSession(session, "peer_disconnected");
  });
});

const expiryTimer = setInterval(() => {
  for (const [code, pair] of pairs) if (pair.expiresAt < Date.now()) {
    pairs.delete(code);
    send(pair.ws, { type: "error", error: "pair_code_expired" });
    pair.ws.pairCode = null;
  }
}, 10_000);
expiryTimer.unref();

server.listen(PORT, HOST, () => console.log(`GEON Remote Relay listening on http://${HOST}:${PORT}`));
