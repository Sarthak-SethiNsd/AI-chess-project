import assert from "node:assert";
import { shouldIgnoreShortcut } from "../lib/shortcutGuard.js";

let passed = 0;
let failed = 0;

function test(description, fn) {
  try {
    fn();
    passed++;
    console.log(`  PASS: ${description}`);
  } catch (err) {
    failed++;
    console.error(`  FAIL: ${description}`);
    console.error(err);
  }
}

console.log("=== testShortcutGuard.mjs ===");

// 1. null, undefined, primitives
test("handles null gracefully", () => {
  assert.strictEqual(shouldIgnoreShortcut(null), false);
});

test("handles undefined gracefully", () => {
  assert.strictEqual(shouldIgnoreShortcut(undefined), false);
});

test("handles non-object primitives", () => {
  assert.strictEqual(shouldIgnoreShortcut("string"), false);
  assert.strictEqual(shouldIgnoreShortcut(123), false);
  assert.strictEqual(shouldIgnoreShortcut(true), false);
});

// 2. Generic non-input elements
test("allows shortcuts on generic containers and buttons", () => {
  assert.strictEqual(shouldIgnoreShortcut({ tagName: "BODY" }), false);
  assert.strictEqual(shouldIgnoreShortcut({ tagName: "DIV" }), false);
  assert.strictEqual(shouldIgnoreShortcut({ tagName: "SPAN" }), false);
  assert.strictEqual(shouldIgnoreShortcut({ tagName: "BUTTON" }), false);
  assert.strictEqual(shouldIgnoreShortcut({ tagName: "button" }), false);
  assert.strictEqual(shouldIgnoreShortcut({ tagName: "BUTTON", role: "switch" }), false);
  assert.strictEqual(shouldIgnoreShortcut({ tagName: "A" }), false);
});

// 3. Textarea and Select
test("ignores shortcuts on textarea", () => {
  assert.strictEqual(shouldIgnoreShortcut({ tagName: "TEXTAREA" }), true);
  assert.strictEqual(shouldIgnoreShortcut({ tagName: "textarea" }), true);
});

test("ignores shortcuts on select", () => {
  assert.strictEqual(shouldIgnoreShortcut({ tagName: "SELECT" }), true);
  assert.strictEqual(shouldIgnoreShortcut({ tagName: "select" }), true);
});

// 4. Contenteditable
test("ignores shortcuts on contenteditable elements", () => {
  assert.strictEqual(shouldIgnoreShortcut({ tagName: "DIV", isContentEditable: true }), true);
  assert.strictEqual(
    shouldIgnoreShortcut({
      tagName: "DIV",
      getAttribute: (attr) => (attr === "contenteditable" ? "true" : null),
    }),
    true
  );
  assert.strictEqual(
    shouldIgnoreShortcut({
      tagName: "DIV",
      getAttribute: (attr) => (attr === "contenteditable" ? "" : null),
    }),
    true
  );
  assert.strictEqual(
    shouldIgnoreShortcut({
      tagName: "DIV",
      getAttribute: (attr) => (attr === "contenteditable" ? "plaintext-only" : null),
    }),
    true
  );
  assert.strictEqual(
    shouldIgnoreShortcut({
      tagName: "DIV",
      getAttribute: (attr) => (attr === "contenteditable" ? "false" : null),
    }),
    false
  );
});

// 5. Text-entry inputs
test("ignores shortcuts on text-entry inputs", () => {
  assert.strictEqual(shouldIgnoreShortcut({ tagName: "INPUT", type: "text" }), true);
  assert.strictEqual(shouldIgnoreShortcut({ tagName: "input", type: "TEXT" }), true);
  assert.strictEqual(shouldIgnoreShortcut({ tagName: "INPUT", type: "number" }), true);
  assert.strictEqual(shouldIgnoreShortcut({ tagName: "INPUT", type: "search" }), true);
  assert.strictEqual(shouldIgnoreShortcut({ tagName: "INPUT", type: "email" }), true);
  assert.strictEqual(shouldIgnoreShortcut({ tagName: "INPUT", type: "url" }), true);
  assert.strictEqual(shouldIgnoreShortcut({ tagName: "INPUT", type: "password" }), true);
  assert.strictEqual(shouldIgnoreShortcut({ tagName: "INPUT", type: "tel" }), true);
  assert.strictEqual(shouldIgnoreShortcut({ tagName: "INPUT" }), true); // no type attribute
  assert.strictEqual(shouldIgnoreShortcut({ tagName: "INPUT", type: "" }), true); // empty type
  assert.strictEqual(shouldIgnoreShortcut({ tagName: "INPUT", type: undefined }), true);
});

// 6. Non-text inputs (checkbox, radio, button)
test("allows shortcuts on checkbox (Show arrows switch)", () => {
  assert.strictEqual(shouldIgnoreShortcut({ tagName: "INPUT", type: "checkbox" }), false);
  assert.strictEqual(shouldIgnoreShortcut({ tagName: "input", type: "CHECKBOX" }), false);
});

test("allows shortcuts on radio, button, submit, reset", () => {
  assert.strictEqual(shouldIgnoreShortcut({ tagName: "INPUT", type: "radio" }), false);
  assert.strictEqual(shouldIgnoreShortcut({ tagName: "INPUT", type: "button" }), false);
  assert.strictEqual(shouldIgnoreShortcut({ tagName: "INPUT", type: "submit" }), false);
  assert.strictEqual(shouldIgnoreShortcut({ tagName: "INPUT", type: "reset" }), false);
  assert.strictEqual(shouldIgnoreShortcut({ tagName: "INPUT", type: "range" }), false);
  assert.strictEqual(shouldIgnoreShortcut({ tagName: "INPUT", type: "color" }), false);
  assert.strictEqual(shouldIgnoreShortcut({ tagName: "INPUT", type: "file" }), false);
});

console.log(`\nResults: ${passed} PASSED, ${failed} FAILED`);
if (failed > 0) process.exit(1);
