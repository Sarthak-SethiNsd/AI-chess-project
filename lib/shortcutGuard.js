/**
 * Determines whether a keyboard shortcut should be ignored because focus
 * is on an editable text input or form control where typing should not trigger
 * application-wide shortcuts (like navigating chess moves).
 *
 * Text-entry targets to ignore:
 * - <textarea>
 * - <select>
 * - elements with contenteditable (isContentEditable or contenteditable attribute)
 * - <input> with text-entry types: "text", "number", "search", "email", "url", "password", "tel", or no type attribute
 *
 * Targets that should NOT be ignored (allow shortcuts):
 * - <input type="checkbox"> (e.g. "Show arrows")
 * - <input type="radio">
 * - <input type="button">, <input type="submit">, <input type="reset">
 * - <button> (e.g. "My mistakes only" switch, navigation buttons)
 * - null, undefined, <body>, <div>, etc.
 *
 * @param {HTMLElement|Object|null|undefined} target - The event target or document.activeElement
 * @returns {boolean} True if shortcuts should be ignored, false otherwise
 */
export function shouldIgnoreShortcut(target) {
  if (!target || typeof target !== "object") {
    return false;
  }

  // Check contenteditable
  if (target.isContentEditable === true) {
    return true;
  }
  if (typeof target.getAttribute === "function") {
    const ce = target.getAttribute("contenteditable");
    if (ce === "" || ce === "true" || ce === "plaintext-only") {
      return true;
    }
  }

  const tagName = typeof target.tagName === "string" ? target.tagName.toUpperCase() : "";

  if (tagName === "TEXTAREA" || tagName === "SELECT") {
    return true;
  }

  if (tagName === "INPUT") {
    const type = typeof target.type === "string" ? target.type.toLowerCase() : "";
    const nonTextTypes = new Set([
      "checkbox",
      "radio",
      "button",
      "submit",
      "reset",
      "image",
      "range",
      "color",
      "file",
    ]);

    if (!type || !nonTextTypes.has(type)) {
      return true;
    }
    return false;
  }

  return false;
}
