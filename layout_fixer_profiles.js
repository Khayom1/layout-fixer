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
  // Generated from Unicode 15.0.0 category L/N/P/S intervals; gap/length base36.
  const glyphRanges =
    "x.2m.y.c.1.gi.34.8.2.6.4.7.1.1.1.k.1.68.7.4m.1.12.2.1e.2.3.1a.1.1.1.2.1.2.1.9.r.4.6.h.a.b.1.1.1a.l.g" +
    ".1.2t.8.1.6.2.2.1.4.w.2.1.1.u.t.2h.b.1.e.17.9.7.3.o.4.1.9.1.3.1.7.f.1.p.5.1.1.b.5.v.h.16.1m.1i.3.1.i" +
    ".1.7.a.2.t.4.8.2.2.2.m.1.7.1.1.3.4.3.1.g.1.d.2.1.3.4.o.7.6.4.2.2.m.1.7.1.2.1.2.1.2.v.4.1.1.7.a.2.3.1" +
    ".1.e.9.1.3.1.m.1.7.1.2.1.5.3.1.i.1.f.2.4.c.7.1.b.8.2.2.2.m.1.7.1.2.1.5.3.1.u.2.1.3.4.i.b.1.1.6.3.3.1" +
    ".4.3.2.1.1.1.2.3.2.3.3.3.c.m.1.l.l.a.8.1.3.1.n.1.g.3.1.q.3.2.1.2.2.4.a.7.a.3.9.1.3.1.n.1.a.1.5.3.1.v" +
    ".2.1.2.4.a.1.2.h.9.1.3.1.15.2.1.g.2.4.3.1.a.4.q.5.i.3.o.1.9.1.1.2.7.v.a.4.1.c.1c.1.2.b.8.8.d.11.2.1." +
    "1.1.5.1.o.1.1.1.a.1.2.9.1.2.5.1.1.9.a.2.4.w.o.2.r.1.1.1.1.1.4.2.8.1.10.o.1.2.5.1d.8.1.6.1.d.11.17.k." +
    "n.4.4.3.1.3.2.7.3.4.d.c.1.1.a.4.14.1.1.5.1.2.ah.1.4.2.7.1.1.1.4.2.15.1.4.2.x.1.4.2.7.1.1.1.4.2.f.1.1" +
    "l.1.4.2.1v.5.t.3.q.6.2e.2.6.2.hs.1.s.3.2h.7.i.d.j.3.2.9.i.e.d.1.3.f.1g.w.9.3.a.6.a.6.b.5.a.6.2h.7.5." +
    "2.y.1.1.5.1y.a.v.x.1.3.16.2.5.b.18.4.q.6.b.3.1l.7.1j.17.a.6.a.6.e.2f.1b.h.8.3.r.9.b.4.u.d.1k.m.14.n." +
    "f.3.1o.7.17.2.b.b.1.l.4.1.6.1.2.3.1.5.5c.1s.7q.2.6.2.12.2.6.2.8.1.1.1.1.1.1.1.v.2.1h.1.f.1.e.2.6.1.j" +
    ".2.3.1.9.h.o.8.1b.h.2.2.r.1.d.3.x.1r.3w.4.if.p.b.l.1ec.2.w.1.9k.3.2.5.19.1.1.5.1.2.1k.7.2.f.n.9.7.1." +
    "7.1.7.1.7.1.7.1.7.1.7.1.7.x.2m.y.q.1.2h.c.5y.q.c.5.15.6.g.1.2e.4.2t.5.17.1.2m.1.2c.c.1b.1.mlp.3.1j.9" +
    ".9o.k.1b.4.1.a.w.2.28.2.6.8.5n.5.2.1.1.1.5.o.g.1.3.1.4.1.n.5.4.4.a.6.1k.a.1e.q.c.o.d.1.12.8.p.o.u.7." +
    "1b.e.d.1.b.4.7.1.p.1.15.n.3.1.8.4.a.2.v.3.1e.1.1.3.2.2.5.2.1.1.1.o.g.5.5.c.6.2.6.2.6.9.7.1.7.1.1o.4." +
    "37.8.1.4.a.6.8mc.c.n.4.1d.6is.a6.2.2y.12.7.c.5.5.1.1.o.1.5.1.1.1.2.1.2.1.3h.g.cd.2.1i.7.1.w.g.g.a.m." +
    "z.1.j.1.4.4.5.1.3r.4.5a.3.6.2.6.2.6.2.3.3.7.1.7.d.2.2.c.1.q.1.j.1.2.1.f.2.e.y.3f.5.3.4.19.3.2g.1.d.3" +
    ".1.1b.19.3n.t.3.1d.g.r.4.10.9.u.5.12.a.u.1.11.4.e.16.4e.2.a.6.10.4.10.4.14.8.1g.b.c.1.f.1.7.1.2.1.b." +
    "1.f.1.7.1.2.1v.8n.9.m.a.8.o.6.1.16.1.9.1x.6.2.1.1.18.1.2.3.1.2.n.1.20.8.9.1c.j.1.2.5.x.3.r.5.1.1s.1k" +
    ".4.k.2.1b.f.4.1.3.1.t.a.9.7.9.7.1s.w.11.6.c.9.1i.3.t.2.r.5.q.7.4.c.7.28.21.1j.1f.d.1f.7.16.c.a.86.v." +
    "1.16.3.1.2.2.26.14.8.m.b.9.m.i.4.4.12.s.k.n.c.1h.f.7.4.u.1.2.2.1.d.19.b.2.1.4.e.p.7.a.9.10.f.f.2.1.8" +
    ".z.1.3.c.1c.e.8.4.1.2.g.1.k.b.i.1.p.c.6.1.2.1r.7.1.1.1.4.1.f.1.b.6.1b.h.a.b.8.2.2.2.m.1.7.1.2.1.5.3." +
    "1.i.1.c.5.4e.1h.i.l.1.1.1.3.u.1c.k.4.8.a.4m.1b.i.r.10.1c.h.4.b.a.6.d.j.17.d.2.6.a.1i.r.l.n.55.18.f.1" +
    ".2s.2b.c.8.2.1.2.8.1.2.1.o.f.1.1.1.2.3.9.a.1y.8.2.13.g.3.s.1.a.14.7.1.4.8.9.1.b.1a.g.9.d.21.7.a.6u.9" +
    ".1.11.h.6.a.t.3.w.34.7.1.2.1.12.l.1.9.a.6.6.1.2.1.w.e.1.7.a.8m.j.4.2.9.1.1.d.1.y.f.n.2e.1.f.1e.d.pn." +
    "2u.33.1.5.b.5g.218.2r.d.ts.h.6.33t.g7.6nt.ft.7.v.1.a.4.29.1.a.6.u.7.1.a.1c.7.f.a.a.1.7.1.l.5.j.j4.2j" +
    ".2t.23.5.1.1u.d.1s.4.s.4qg.8.ye.16.9.6w7.4.1.7.1.2.1.83.f.1.t.3.2.1.e.4.8.b0.1s4.2z.5.d.3.9.7.a.2.1." +
    "2.1.3ow.38.1o.6u.a.13.2.1o.5.3.m.2.7.u.4.1p.l.1u.3.1.3e.k.c.k.c.2f.9.p.3r.2d.1.1z.1.2.2.1.2.2.2.4.1." +
    "c.1.1.1.7.1.1t.1.4.2.8.1.7.1.s.1.4.1.5.1.1.3.7.1.9g.2.84.2.fm.1j.4.1e.8.1.e.1.7.vo.v.6.6.79.1q.42.19" +
    ".a.7.2.a.4.2.8w.u.i.18.4.a.5.1.cw.s.4.a.km.7.1.4.1.2.1.f.1.5h.2.9.1c.1w.7.1.4.a.4.2.lt.1w.24.1p.5e.4" +
    ".1.r.1.2.1.1.2.1.1.a.1.4.1.1.1.1.6.1.4.1.1.1.1.1.1.3.1.2.1.1.2.1.1.1.1.1.1.1.1.1.1.2.1.1.2.4.1.7.1.4" +
    ".1.4.1.1.1.a.1.h.5.3.1.5.1.h.1g.2.7i.18.4.2s.c.f.2.f.1.f.1.11.a.4u.1k.t.d.18.4.9.7.2.e.6.4a.rc.4.h.3" +
    ".d.3.3b.4.2n.6.c.4.1.f.c.4.1k.8.a.6.14.8.u.2.2.26.9g.c.e.2.d.3.9.7.1a.1.7.8.e.4.9.7.9.7.43.1.1j.11.a" +
    ".sm.wyo.w.37e.6.66.2.4g2.e.5rl.2e7.f2.15u.3t7.5.38g";
  const glyphBounds = [];
  {
    const values = glyphRanges.split(".").map(field => parseInt(field,36));
    let previous = 0;
    for (let i=0; i<values.length; i+=2) {
      const start=previous+values[i];
      previous=start+values[i+1];
      glyphBounds.push(start,previous);
    }
  }
  function isProfileGlyph(char) {
    if(typeof char !== "string" || char.length < 1 || char.length > 2) return false;
    const cp=char.codePointAt(0);
    if(char.length !== (cp > 0xffff ? 2 : 1)) return false;
    let lo=0,hi=glyphBounds.length;
    while(lo<hi) {
      const mid=(lo+hi)>>>1;
      if(glyphBounds[mid]<=cp) lo=mid+1; else hi=mid;
    }
    return lo%2===1;
  }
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
      if (chars.length !== keys.length || !chars.every(char => isProfileGlyph(char))) {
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
  // JSON.parse validates syntax. This bounded lexical pass only discovers
  // decoded object member names; duplicate keys must not silently overwrite.
  function assertUniqueJsonMembers(raw) {
    const stack = [];
    for (let i = 0; i < raw.length; i++) {
      const c = raw[i], top = stack[stack.length - 1];
      if (c === '"') {
        const start = i;
        for (i++; i < raw.length; i++) {
          if (raw[i] === "\\") i++;
          else if (raw[i] === '"') break;
        }
        if (top?.keyExpected) {
          const key = JSON.parse(raw.slice(start, i + 1));
          if (top.keys.has(key)) throw new TypeError("Duplicate profile JSON member");
          top.keys.add(key);
          top.keyExpected = false;
        }
      } else if (c === "{" || c === "[") {
        stack.push(c === "{" ? {keys:new Set(),keyExpected:true} : {});
        if (stack.length > 8) throw new TypeError("Custom profile JSON nesting exceeds 8");
      } else if (c === "}" || c === "]") {
        stack.pop();
      } else if (c === "," && top?.keys) {
        top.keyExpected = true;
      }
    }
  }

  // Parse only caller-supplied JSON; no file, network, evaluator or storage access.
  function parseCustomProfiles(raw) {
    if (typeof raw !== "string" || raw.length > 65536 || new TextEncoder().encode(raw).length > 65536) {
      throw new TypeError("Custom profile file exceeds 64 KiB");
    }
    for (const ch of raw) {
      const cp = ch.codePointAt(0);
      if (cp >= 0xd800 && cp <= 0xdfff) throw new TypeError("Invalid profile Unicode");
    }
    let data;
    try { data = JSON.parse(raw); } catch (_) { throw new TypeError("Invalid profile JSON"); }
    assertUniqueJsonMembers(raw);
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
    function candidateTable(source, target, caps) {
      const candidates = new Map();
      for (const state of states[caps]) {
        const from = profiles.get(source).get(state);
        const to = profiles.get(target).get(state);
        from.forEach((char, index) => {
          if (!candidates.has(char)) candidates.set(char, new Set());
          candidates.get(char).add(to[index]);
        });
      }
      return candidates;
    }
    // Compile only effective changes and ambiguity markers once per bounded
    // source/target/state selection. No document text enters this cache.
    const compiled = new Map();
    function effectiveTable(source,target,caps) {
      const key = source + "/" + target + "/" + caps;
      const cached = compiled.get(key);
      if (cached) {
        compiled.delete(key); compiled.set(key,cached);
        return cached;
      }
      const effects = new Map();
      for (const [char,targets] of candidateTable(source,target,caps)) {
        if (targets.size !== 1) effects.set(char,null);
        else {
          const result=targets.values().next().value;
          if (result !== char) effects.set(char,result);
        }
      }
      // Every glyph is emitted as a Unicode escape; regex metacharacters and
      // astral glyphs are literal single code points, never user-supplied syntax.
      const pattern = effects.size ? new RegExp("[" + [...effects.keys()].map(
        char=>"\\u{"+char.codePointAt(0).toString(16)+"}").join("")+"]","gu") : null;
      const value={effects,pattern};
      if (compiled.size >= 64) compiled.delete(compiled.keys().next().value);
      compiled.set(key,value);
      return value;
    }
    function convertProfile(text, source, target, caps = "unknown") {
      if (typeof text !== "string" || typeof source !== "string" || typeof target !== "string" ||
          !profiles.has(source) || !profiles.has(target) ||
          typeof caps !== "string" || !Object.hasOwn(states, caps)) throw new TypeError("Invalid text, profile or Caps Lock state");
      const {effects,pattern}=effectiveTable(source,target,caps);
      if (!pattern) return {text,ambiguous:0};
      let ambiguous=0;
      const output=text.replace(pattern,char=>{
        const result=effects.get(char);
        if(result!==null)return result;
        ambiguous++;return char;
      });
      return {text:output,ambiguous};
    }
    // Hash only the chosen configuration; document text never enters the digest.
    convertProfile.fingerprint = async function(source, target, caps = "unknown") {
      convertProfile("", source, target, caps);
      const orderedStates = states.unknown;
      const rows = id => orderedStates.map(state => profiles.get(id).get(state).map(ch => ch.codePointAt(0)));
      const material = ["LF-PROFILE-1", source, target, caps, keys, orderedStates, rows(source), rows(target)];
      if (!globalThis.crypto?.subtle) throw new TypeError("Fingerprint unavailable");
      const hash = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(material)));
      const sha256 = Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, "0")).join("");
      return {schema:"LF-PROFILE-1", source, target, caps, sha256};
    };
    convertProfile.inspect = function(source, target, caps = "unknown") {
      convertProfile("",source,target,caps);
      const forward=candidateTable(source,target,caps), backward=candidateTable(target,source,caps);
      const order=(a,b)=>a.codePointAt(0)-b.codePointAt(0);
      const changed=[],unchanged=[],ambiguous=[],reverseMismatch=[],changedReverseMismatch=[];
      // Use the actual conversion semantics, not layout or language heuristics.
      for(const glyph of Array.from(forward.keys()).sort(order)){
        const values=forward.get(glyph), result=values.size===1?values.values().next().value:glyph;
        if(values.size>1)ambiguous.push({glyph,candidates:Array.from(values).sort(order)});
        else if(result===glyph)unchanged.push(glyph);
        else changed.push(glyph);
        const reverse=backward.get(result);
        if((reverse?.size===1?reverse.values().next().value:result)!==glyph){
          reverseMismatch.push(glyph);if(result!==glyph)changedReverseMismatch.push(glyph);
        }
      }
      const reverseOnlyRisk=Array.from(backward.keys()).sort(order).filter(glyph=>{
        const values=backward.get(glyph);
        return !forward.has(glyph)&&values.size===1&&values.values().next().value!==glyph;
      });
      return {schema:"layout-fixer-profile-pair-v1",source,target,caps,sourceGlyphs:forward.size,
        changed,unchanged,ambiguous,reverseMismatch,changedReverseMismatch,reverseOnlyRisk};
    };
    return convertProfile;
  }
  return {createProfileConverter, parseCustomProfiles, isProfileGlyph};
});
