// Explicit physical keyboard profile engine, independent of legacy escapes.
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.LayoutFixerProfiles = factory();
})(typeof globalThis === "object" ? globalThis : this, function () {
  "use strict";
  const states = Object.freeze({
    off: ["base", "shift"],
    on: ["caps", "capsShift"],
    unknown: ["base", "shift", "caps", "capsShift"]
  });
  const ids = ["us", "ru", "tg"];
  const keys = ["Backquote", "Digit1", "Digit2", "Digit3", "Digit4", "Digit5", "Digit6", "Digit7", "Digit8", "Digit9", "Digit0", "Minus", "Equal", "KeyQ", "KeyW", "KeyE", "KeyR", "KeyT", "KeyY", "KeyU", "KeyI", "KeyO", "KeyP", "BracketLeft", "BracketRight", "KeyA", "KeyS", "KeyD", "KeyF", "KeyG", "KeyH", "KeyJ", "KeyK", "KeyL", "Semicolon", "Quote", "Backslash", "KeyZ", "KeyX", "KeyC", "KeyV", "KeyB", "KeyN", "KeyM", "Comma", "Period", "Slash"];
  const glyph = /^[\p{L}\p{N}\p{P}\p{S}]$/u;
  const record = value => value !== null && typeof value === "object" &&
    (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
  const shape = (value, fields) => record(value) && Object.keys(value).length === fields.length &&
    fields.every(field => Object.hasOwn(value, field));

  function validateHeader(data) {
    if (!shape(data, ["version", "keys", "profiles"]) || data.version !== 1 ||
        !Array.isArray(data.keys) || data.keys.length !== keys.length ||
        !keys.every((key, index) => data.keys[index] === key)) {
      throw new TypeError("Invalid profile header or physical key order");
    }
  }
  function validateRows(rows) {
    if (!shape(rows, states.unknown)) throw new TypeError("Invalid profile modifier states");
    const table = new Map();
    for (const state of states.unknown) {
      const row = rows[state];
      if (typeof row !== "string" || row.length > 94) throw new TypeError("Invalid profile row");
      const chars = Array.from(row);
      if (chars.length !== keys.length || !chars.every(char => glyph.test(char))) {
        throw new TypeError("Each state needs 47 visible single-code-point glyphs");
      }
      table.set(state, chars);
    }
    return table;
  }
  function customTables(custom) {
    validateHeader(custom);
    if (!Array.isArray(custom.profiles) || custom.profiles.length < 1 || custom.profiles.length > 16) {
      throw new TypeError("Provide 1–16 custom profiles");
    }
    const tables = new Map();
    for (const entry of custom.profiles) {
      if (!shape(entry, ["id", "states"]) || typeof entry.id !== "string" ||
          !/^[a-z][a-z0-9-]{0,31}$/.test(entry.id) || /[^a-z0-9-]/.test(entry.id) ||
          ids.includes(entry.id) || tables.has(entry.id)) {
        throw new TypeError("Invalid, reserved or duplicate custom profile ID");
      }
      tables.set(entry.id, validateRows(entry.states));
    }
    return tables;
  }
  // Parse only caller-supplied JSON; no file, network, evaluator or storage access.
  function parseCustomProfiles(raw) {
    if (typeof raw !== "string" || raw.length > 65536 || new TextEncoder().encode(raw).length > 65536) {
      throw new TypeError("Custom profile file exceeds 64 KiB");
    }
    let data;
    try { data = JSON.parse(raw); } catch (_) { throw new TypeError("Invalid profile JSON"); }
    customTables(data);
    return data;
  }
  // Both bundled and custom rows are validated and copied into private tables.
  function createProfileConverter(data, custom) {
    validateHeader(data);
    if (!shape(data.profiles, ids)) throw new TypeError("Invalid bundled profiles");
    const profiles = new Map();
    for (const id of ids) {
      const profile = data.profiles[id];
      if (!shape(profile, ["klid", "states"]) || typeof profile.klid !== "string" ||
          !/^[a-fA-F0-9]{8}$/.test(profile.klid) || profile.klid.length !== 8) {
        throw new TypeError("Invalid bundled profile");
      }
      profiles.set(id, validateRows(profile.states));
    }
    if (custom !== undefined) {
      for (const [id, table] of customTables(custom)) profiles.set(id, table);
    }
    return function convertProfile(text, source, target, caps = "unknown") {
      if (typeof text !== "string" || !profiles.has(source) || !profiles.has(target) ||
          typeof caps !== "string" || !Object.hasOwn(states, caps)) throw new TypeError("Invalid text, profile or Caps Lock state");
      const candidates = new Map();
      for (const state of states[caps]) {
        const from = profiles.get(source).get(state);
        const to = profiles.get(target).get(state);
        from.forEach((char, index) => {
          if (!candidates.has(char)) candidates.set(char, new Set());
          candidates.get(char).add(to[index]);
        });
      }
      const mappings = new Map();
      const ambiguous = new Set();
      for (const [char, targets] of candidates) {
        if (targets.size === 1) mappings.set(char, targets.values().next().value);
        else ambiguous.add(char);
      }
      let count = 0;
      let output = "";
      for (const char of text) {
        if (ambiguous.has(char)) count++;
        output += mappings.get(char) ?? char;
      }
      return {text: output, ambiguous: count};
    };
  }
  return {createProfileConverter, parseCustomProfiles};
});
