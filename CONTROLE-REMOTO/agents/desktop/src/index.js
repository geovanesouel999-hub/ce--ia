import readline from "node:readline";
import os from "node:os";
import { WebSocket } from "ws";
import { mouse, keyboard, Button, Key, Point } from "@nut-tree-fork/nut-js";

const RELAY_URL = process.env.GEON_RELAY_URL || "ws://127.0.0.1:8787/ws";
const DEVICE_NAME = process.env.GEON_DEVICE_NAME || `${process.platform}-${os.hostname()}`;
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = question => new Promise(resolve => rl.question(question, answer => resolve(answer.trim())));
const ws = new WebSocket(RELAY_URL, { handshakeTimeout: 10_000 });
let approved = false;
let closing = false;

const KEY_MAP = {};
function addKey(label, value) {
  if (value !== undefined && value !== null) KEY_MAP[label] = value;
}
addKey("Backspace", Key.Backspace);
addKey("Tab", Key.Tab);
addKey("Enter", Key.Enter);
addKey("Escape", Key.Escape);
addKey("ArrowUp", Key.Up ?? Key.ArrowUp);
addKey("ArrowDown", Key.Down ?? Key.ArrowDown);
addKey("ArrowLeft", Key.Left ?? Key.ArrowLeft);
addKey("ArrowRight", Key.Right ?? Key.ArrowRight);
addKey("Home", Key.Home);
addKey("End", Key.End);
addKey("PageUp", Key.PageUp);
addKey("PageDown", Key.PageDown);
addKey("Delete", Key.Delete);
addKey(" ", Key.Space);
for (const ch of "abcdefghijklmnopqrstuvwxyz") addKey(ch, Key[ch.toUpperCase()]);
for (const ch of "0123456789") addKey(ch, Key[`Num${ch}`] ?? Key[ch]);

function send(data) {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data));
}
function validCommand(command) {
  if (!command || typeof command !== "object" || Array.isArray(command)) return false;
  const d = command.data ?? {};
  switch (command.name) {
    case "pointer.move":
      return Number.isFinite(d.x) && Number.isFinite(d.y) &&
        Math.abs(d.x) <= 100000 && Math.abs(d.y) <= 100000 &&
        (d.relative === undefined || typeof d.relative === "boolean");
    case "pointer.click": return ["left", "right", "middle"].includes(d.button);
    case "key.press": return typeof d.key === "string" && Object.hasOwn(KEY_MAP, d.key);
    case "text.insert": return typeof d.text === "string" && d.text.length > 0 && d.text.length <= 500;
    default: return false;
  }
}

async function execute(command) {
  if (!approved || !validCommand(command)) throw new Error("Comando inválido ou sessão não autorizada.");
  const d = command.data ?? {};
  switch (command.name) {
    case "pointer.move": {
      let x = d.x, y = d.y;
      if (d.relative) {
        const p = await mouse.getPosition();
        x += p.x; y += p.y;
      }
      await mouse.move([new Point(Math.round(x), Math.round(y))]);
      break;
    }
    case "pointer.click": {
      const button = { left: Button.LEFT, right: Button.RIGHT, middle: Button.MIDDLE }[d.button];
      await mouse.click(button);
      break;
    }
    case "key.press": await keyboard.pressKey(KEY_MAP[d.key]); break;
    case "text.insert": await keyboard.type(d.text); break;
    default: throw new Error("Este agente não implementa esse recurso.");
  }
}

ws.on("open", () => {
  console.log(`Conectado ao relay: ${RELAY_URL}`);
  send({ type: "device.register", deviceName: DEVICE_NAME });
});
ws.on("message", async raw => {
  let message;
  try { message = JSON.parse(raw.toString()); } catch { return; }
  if (message.type === "device.pair_code") {
    console.log(`\nCódigo de pareamento: ${message.code} (válido por ${message.expiresInSeconds}s)`);
    console.log("Informe este código somente ao seu controlador.");
  } else if (message.type === "pair.request") {
    console.log(`\nSolicitação de controle recebida. Sessão: ${message.sessionId}`);
    const answer = await ask("Autorizar controle deste computador? Digite SIM para aprovar: ");
    approved = answer.toUpperCase() === "SIM";
    send({ type: "pair.approve", approved });
    if (!approved) console.log("Solicitação recusada.");
  } else if (message.type === "session.ready") {
    console.log("\nSessão autorizada. O computador está sob controle remoto.");
    console.log("Para encerrar, pressione Ctrl+C nesta janela.");
  } else if (message.type === "command") {
    try { await execute(message.command); }
    catch (error) { console.error("Comando recusado/falhou:", error.message); }
  } else if (message.type === "session.closed") {
    approved = false;
    console.log(`Sessão encerrada: ${message.reason}`);
  } else if (message.type === "error") {
    console.error("Relay:", message.error);
  }
});
ws.on("error", error => console.error("Falha WebSocket:", error.message));
ws.on("close", () => {
  approved = false;
  rl.close();
  console.log("Conexão encerrada.");
});

function stop() {
  if (closing) return;
  closing = true;
  send({ type: "session.stop" });
  approved = false;
  if (ws.readyState === WebSocket.OPEN) ws.close(1000, "User stopped");
  rl.close();
}
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
