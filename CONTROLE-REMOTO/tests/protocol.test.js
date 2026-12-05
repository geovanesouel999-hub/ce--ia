import test from "node:test";
import assert from "node:assert/strict";
import { validateCommand } from "../server/protocol.js";

test("accepts bounded pointer movement", () => {
  assert.equal(validateCommand({ name: "pointer.move", data: { x: 10, y: -5, relative: true } }), null);
});

test("rejects non-finite and extreme pointer coordinates", () => {
  assert.equal(validateCommand({ name: "pointer.move", data: { x: Infinity, y: 0 } }), "invalid_pointer_coordinates");
  assert.equal(validateCommand({ name: "pointer.move", data: { x: 100001, y: 0 } }), "pointer_out_of_bounds");
});

test("accepts supported click buttons with or without coordinates", () => {
  assert.equal(validateCommand({ name: "pointer.click", data: { button: "left" } }), null);
  assert.equal(validateCommand({ name: "pointer.click", data: { button: "left", x: 120, y: 300 } }), null);
  assert.equal(validateCommand({ name: "pointer.click", data: { button: "shell" } }), "invalid_pointer_button");
});

test("rejects incomplete, invalid and out-of-range click coordinates", () => {
  assert.equal(validateCommand({ name: "pointer.click", data: { button: "left", x: 10 } }), "incomplete_click_coordinates");
  assert.equal(validateCommand({ name: "pointer.click", data: { button: "left", x: NaN, y: 10 } }), "invalid_pointer_coordinates");
  assert.equal(validateCommand({ name: "pointer.click", data: { button: "left", x: -1, y: 10 } }), "pointer_out_of_bounds");
});

test("rejects arbitrary keys and commands", () => {
  assert.equal(validateCommand({ name: "key.press", data: { key: "F12" } }), "key_not_allowed");
  assert.equal(validateCommand({ name: "shell.exec", data: { command: "id" } }), "command_not_allowed");
});

test("limits text insertion", () => {
  assert.equal(validateCommand({ name: "text.insert", data: { text: "Olá" } }), null);
  assert.equal(validateCommand({ name: "text.insert", data: { text: "x".repeat(501) } }), "invalid_text");
});

test("requires explicit consent for clipboard and screen requests", () => {
  assert.equal(validateCommand({ name: "screen.request", data: {} }), "explicit_consent_required");
  assert.equal(validateCommand({ name: "clipboard.request", data: { consent: true } }), null);
});
