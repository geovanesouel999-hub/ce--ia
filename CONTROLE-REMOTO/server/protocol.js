export const ALLOWED_COMMANDS = new Set([
  "pointer.move", "pointer.click", "key.press", "text.insert",
  "clipboard.request", "screen.request"
]);

const MAX_TEXT_LENGTH = 500;
const MAX_COORDINATE = 100000;
const SAFE_KEYS = new Set([
  "Backspace", "Tab", "Enter", "Escape", "ArrowUp", "ArrowDown",
  "ArrowLeft", "ArrowRight", "Home", "End", "PageUp", "PageDown",
  "Delete", " ", ..."abcdefghijklmnopqrstuvwxyz0123456789".split("")
]);

export function validateCommand(command) {
  if (!command || typeof command !== "object" || Array.isArray(command)) return "invalid_command";
  if (!ALLOWED_COMMANDS.has(command.name)) return "command_not_allowed";
  const data = command.data ?? {};
  if (!data || typeof data !== "object" || Array.isArray(data)) return "invalid_command_data";

  switch (command.name) {
    case "pointer.move":
      if (![data.x, data.y].every(Number.isFinite)) return "invalid_pointer_coordinates";
      if (Math.abs(data.x) > MAX_COORDINATE || Math.abs(data.y) > MAX_COORDINATE) return "pointer_out_of_bounds";
      if (data.relative !== undefined && typeof data.relative !== "boolean") return "invalid_pointer_mode";
      break;
    case "pointer.click":
      if (!["left", "right", "middle"].includes(data.button)) return "invalid_pointer_button";
      if ((data.x === undefined) !== (data.y === undefined)) return "incomplete_click_coordinates";
      if (data.x !== undefined) {
        if (![data.x, data.y].every(Number.isFinite)) return "invalid_pointer_coordinates";
        if (data.x < 0 || data.y < 0 || data.x > MAX_COORDINATE || data.y > MAX_COORDINATE) return "pointer_out_of_bounds";
      }
      break;
    case "key.press":
      if (typeof data.key !== "string" || !SAFE_KEYS.has(data.key)) return "key_not_allowed";
      break;
    case "text.insert":
      if (typeof data.text !== "string" || data.text.length < 1 || data.text.length > MAX_TEXT_LENGTH) return "invalid_text";
      break;
    case "clipboard.request":
    case "screen.request":
      if (data.consent !== true) return "explicit_consent_required";
      break;
  }
  return null;
}
