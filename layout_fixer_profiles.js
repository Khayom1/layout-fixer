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

  // Receives the bundled version-1 data; no file/network access and no auto-detection.
  function createProfileConverter(data) {
    if (!data || data.version !== 1 || !Array.isArray(data.keys) || data.keys.length !== 47 ||
        new Set(data.keys).size !== 47 || !data.profiles) {
      throw new TypeError("Invalid bundled profile data");
    }
    const profiles = new Map();
    for (const id of ids) {
      const profile = data.profiles[id];
      const table = new Map();
      for (const state of states.unknown) {
        const row = profile?.states?.[state];
        if (typeof row !== "string" || Array.from(row).length !== data.keys.length) {
          throw new TypeError("Invalid bundled profile state");
        }
        table.set(state, Array.from(row));
      }
      profiles.set(id, table);
    }
    return function convertProfile(text, source, target, caps = "unknown") {
      if (typeof text !== "string" || !profiles.has(source) || !profiles.has(target) ||
          !Object.hasOwn(states, caps)) throw new TypeError("Invalid text, profile or Caps Lock state");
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
  return {createProfileConverter};
});
