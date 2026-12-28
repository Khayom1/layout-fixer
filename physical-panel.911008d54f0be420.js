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

(function(){
'use strict';
const data = {"version":1,"keys":["Backquote","Digit1","Digit2","Digit3","Digit4","Digit5","Digit6","Digit7","Digit8","Digit9","Digit0","Minus","Equal","KeyQ","KeyW","KeyE","KeyR","KeyT","KeyY","KeyU","KeyI","KeyO","KeyP","BracketLeft","BracketRight","KeyA","KeyS","KeyD","KeyF","KeyG","KeyH","KeyJ","KeyK","KeyL","Semicolon","Quote","Backslash","KeyZ","KeyX","KeyC","KeyV","KeyB","KeyN","KeyM","Comma","Period","Slash"],"profiles":{"us":{"klid":"00000409","states":{"base":"`1234567890-=qwertyuiop[]asdfghjkl;'\\zxcvbnm,./","shift":"~!@#$%^&*()_+QWERTYUIOP{}ASDFGHJKL:\"|ZXCVBNM<>?","caps":"`1234567890-=QWERTYUIOP[]ASDFGHJKL;'\\ZXCVBNM,./","capsShift":"~!@#$%^&*()_+qwertyuiop{}asdfghjkl:\"|zxcvbnm<>?"}},"ru":{"klid":"00000419","states":{"base":"ё1234567890-=йцукенгшщзхъфывапролджэ\\ячсмитьбю.","shift":"Ё!\"№;%:?*()_+ЙЦУКЕНГШЩЗХЪФЫВАПРОЛДЖЭ/ЯЧСМИТЬБЮ,","caps":"Ё1234567890-=ЙЦУКЕНГШЩЗХЪФЫВАПРОЛДЖЭ\\ЯЧСМИТЬБЮ.","capsShift":"ё!\"№;%:?*()_+йцукенгшщзхъфывапролджэ/ячсмитьбю,"}},"tg":{"klid":"00000428","states":{"base":"ё1234567890ғӯйқукенгшҳзхъфҷвапролджэ\\ячсмитӣбю.","shift":"Ё!\"№;%:?*()ҒӮЙҚУКЕНГШҲЗХЪФҶВАПРОЛДЖЭ/ЯЧСМИТӢБЮ,","caps":"Ё1234567890ҒӮЙҚУКЕНГШҲЗХЪФҶВАПРОЛДЖЭ/ЯЧСМИТӢБЮ.","capsShift":"ё!\"№;%:?*()ғӯйқукенгшҳзхъфҷвапролджэ\\ячсмитӣбю,"}}}};
const engine=globalThis.LayoutFixerProfiles;
const ids=['physicalPanel','physicalHeading','physicalHelp','physicalFrom','physicalTo','physicalCaps','physicalFromLabel','physicalToLabel','physicalCapsLabel','physicalInput','physicalInputLabel','physicalPreview','physicalClear','physicalOutput','physicalOutputLabel','physicalStatus','physicalCustomHeading','physicalImportHelp','physicalJsonLabel','physicalJson','physicalImport','physicalRemove','physicalImportStatus','physicalProfileFile','physicalProfileFileLabel','physicalCopy','physicalCopyStatus','physicalFingerprint','physicalFingerprintLabel','physicalFingerprintValue','physicalFingerprintStatus','physicalInspect','physicalInspectStatus','physicalAmbiguityDetails','physicalAmbiguityHeading','physicalAmbiguityHelp','physicalAmbiguityList'];
const dom=Object.fromEntries(ids.map(id=>[id,document.getElementById(id)]));if(!engine||ids.some(id=>!dom[id]))return;
const t={
 en:{heading:'Physical keyboard preview',help:'Windows key positions, separate from legacy conversion. Preview only; no history or automatic replacement. Text limit: 64 KiB.',from:'Source layout',to:'Target layout',caps:'Original Caps Lock',input:'Text to preview',preview:'Preview',clear:'Clear panel',output:'Preview (read only)',custom:'Import custom layouts',importHelp:'Paste or choose a local UTF-8 version 1 profile JSON (up to 64 KiB). Validate and import explicitly. Kept only in this panel until removed or page exit. Uses Unicode 15 glyph categories.',json:'Profile JSON',import:'Validate and import',remove:'Remove custom layouts',us:'US (Windows)',ru:'Russian (Windows)',tg:'Tajik (Windows)',unknown:'Unknown – preserve ambiguity',off:'Off',on:'On',ready:'Choose layouts and enter text.',stale:'Text or options changed. Preview again.',done:'Preview ready. Nothing has been replaced.',ambiguous:'Ambiguous glyphs preserved: {n}. Review before using.',empty:'Enter text first.',tooLarge:'Text exceeds 64 KiB.',invalid:'No valid preview for these settings.',importReady:'No custom layouts imported.',imported:'Custom layouts imported for this panel only.',importFailed:'Invalid or oversized profile JSON. Previous layouts retained.',removed:'Custom layouts removed.'},
 ru:{heading:'Физическая раскладка: предпросмотр',help:'Позиции клавиш Windows, отдельно от обычного преобразования. Только предпросмотр, без истории и автозамены. Лимит текста: 64 КиБ.',from:'Исходная раскладка',to:'Целевая раскладка',caps:'Исходный Caps Lock',input:'Текст для предпросмотра',preview:'Предпросмотр',clear:'Очистить панель',output:'Предпросмотр (только чтение)',custom:'Импорт своих раскладок',importHelp:'Вставьте или выберите локальный JSON профиля версии 1 в UTF-8 (до 64 КиБ). Проверьте и импортируйте вручную. Хранится только здесь до удаления или закрытия страницы. Категории Unicode 15.',json:'JSON профиля',import:'Проверить и импортировать',remove:'Удалить свои раскладки',us:'Английская США (Windows)',ru:'Русская (Windows)',tg:'Таджикская (Windows)',unknown:'Неизвестно — сохранить неоднозначность',off:'Выкл.',on:'Вкл.',ready:'Выберите раскладки и введите текст.',stale:'Текст или настройки изменены. Повторите предпросмотр.',done:'Предпросмотр готов. Текст не заменён.',ambiguous:'Сохранено неоднозначных символов: {n}. Проверьте результат.',empty:'Сначала введите текст.',tooLarge:'Текст превышает 64 КиБ.',invalid:'Нет корректного предпросмотра для этих настроек.',importReady:'Свои раскладки не импортированы.',imported:'Раскладки импортированы только для этой панели.',importFailed:'Некорректный или слишком большой JSON. Прежние раскладки сохранены.',removed:'Свои раскладки удалены.'},
 tg:{heading:'Пешнамоиши тарҳи физикии клавиатура',help:'Ҷойгиршавии тугмаҳои Windows, ҷудо аз табдили маъмулӣ. Танҳо пешнамоиш, бе таърих ва ивази худкор. Ҳадди матн: 64 КиБ.',from:'Тарҳи ибтидоӣ',to:'Тарҳи мақсаднок',caps:'Caps Lock-и ибтидоӣ',input:'Матн барои пешнамоиш',preview:'Пешнамоиш',clear:'Пок кардани панел',output:'Пешнамоиш (танҳо хондан)',custom:'Ворид кардани тарҳҳои худӣ',importHelp:'JSON-и маҳаллии тарҳи версияи 1 бо UTF-8-ро гузоред ё интихоб кунед (то 64 КиБ). Санҷед ва дастӣ ворид кунед. Танҳо дар ин панел то поккунӣ ё баромадан аз саҳифа мемонад. Категорияҳои Unicode 15.',json:'JSON-и тарҳ',import:'Санҷиш ва воридкунӣ',remove:'Пок кардани тарҳҳои худӣ',us:'Англисии ИМА (Windows)',ru:'Русӣ (Windows)',tg:'Тоҷикӣ (Windows)',unknown:'Номаълум — номуайяниро нигоҳ дор',off:'Хомӯш',on:'Фаъол',ready:'Тарҳҳоро интихоб кунед ва матн ворид кунед.',stale:'Матн ё танзимот дигар шуд. Боз пешнамоиш кунед.',done:'Пешнамоиш омода аст. Ҳеҷ матн иваз нашуд.',ambiguous:'Аломатҳои номуайян нигоҳ дошта шуданд: {n}. Натиҷаро санҷед.',empty:'Аввал матн ворид кунед.',tooLarge:'Матн аз 64 КиБ зиёд аст.',invalid:'Бо ин танзимот пешнамоиши дуруст нест.',importReady:'Тарҳи худӣ ворид нашудааст.',imported:'Тарҳҳо танҳо барои ин панел ворид шуданд.',importFailed:'JSON-и нодуруст ё хеле калон. Тарҳҳои пешина нигоҳ дошта шуданд.',removed:'Тарҳҳои худӣ пок шуданд.'}
};
Object.assign(t.en,{file:'Choose a local JSON file',fileReading:'Reading local profile file…',fileReady:'File text loaded. Validate and import to use it.',fileTooLarge:'Profile file exceeds 64 KiB.',fileBadEncoding:'Profile file must be valid UTF-8.',fileReadFailed:'Could not read the profile file.',fileCancelled:'File read cancelled.',importFailed:'Invalid or oversized profile JSON (duplicate fields are not allowed). Previous layouts retained.'});
Object.assign(t.ru,{file:'Выбрать локальный JSON-файл',fileReading:'Чтение локального файла…',fileReady:'Текст файла загружен. Проверьте и импортируйте его.',fileTooLarge:'Файл профиля превышает 64 КиБ.',fileBadEncoding:'Файл профиля должен быть в корректной кодировке UTF-8.',fileReadFailed:'Не удалось прочитать файл профиля.',fileCancelled:'Чтение файла отменено.',importFailed:'Некорректный или слишком большой JSON (повтор полей недопустим). Прежние раскладки сохранены.'});
Object.assign(t.tg,{file:'Интихоби файли маҳаллии JSON',fileReading:'Файли маҳаллӣ хонда шуда истодааст…',fileReady:'Матни файл бор шуд. Барои истифода санҷиш ва ворид кунед.',fileTooLarge:'Файли тарҳ аз 64 КиБ зиёд аст.',fileBadEncoding:'Файли тарҳ бояд UTF-8-и дуруст бошад.',fileReadFailed:'Файли тарҳ хонда нашуд.',fileCancelled:'Хондани файл бекор шуд.',importFailed:'JSON-и нодуруст ё хеле калон (майдонҳои такрорӣ қабул нестанд). Тарҳҳои пешина нигоҳ дошта шуданд.'});
Object.assign(t.en,{copy:'Copy preview',copyPending:'Copying the selected preview…',copyEarlier:'An earlier copy request is still pending. You can select the new preview manually.',copied:'Preview copied.',copyFailed:'Could not copy. Select and copy the preview manually.'});
Object.assign(t.ru,{copy:'Копировать предпросмотр',copyPending:'Копирование выбранного предпросмотра…',copyEarlier:'Предыдущий запрос копирования ещё выполняется. Новый результат можно скопировать вручную.',copied:'Предпросмотр скопирован.',copyFailed:'Не удалось скопировать. Выделите и скопируйте результат вручную.'});
Object.assign(t.tg,{copy:'Нусхаи пешнамоиш',copyPending:'Пешнамоиши интихобшуда нусха шуда истодааст…',copyEarlier:'Дархости пешинаи нусхабардорӣ ҳанӯз иҷро мешавад. Пешнамоиши навро дастӣ нусха гиред.',copied:'Пешнамоиш нусхабардорӣ шуд.',copyFailed:'Нусхабардорӣ нашуд. Пешнамоишро интихоб карда, дастӣ нусха гиред.'});
Object.assign(t.en,{"fingerprint": "Show mapping fingerprint", "fingerprintLabel": "Mapping fingerprint (read only)", "fingerprintPending": "Calculating mapping fingerprint…", "fingerprintReady": "Mapping identity ready. Share only intentionally; custom layouts may be correlated.", "fingerprintUnavailable": "Fingerprint unavailable in this browser."});
Object.assign(t.ru,{"fingerprint": "Показать отпечаток раскладки", "fingerprintLabel": "Отпечаток раскладки (только чтение)", "fingerprintPending": "Вычисление отпечатка…", "fingerprintReady": "Отпечаток готов. Делитесь только осознанно: свои раскладки можно сопоставить.", "fingerprintUnavailable": "Отпечаток недоступен в этом браузере."});
Object.assign(t.tg,{"fingerprint": "Нишон додани изи тарҳ", "fingerprintLabel": "Изи тарҳ (танҳо хондан)", "fingerprintPending": "Изи тарҳ ҳисоб мешавад…", "fingerprintReady": "Изи тарҳ омода аст. Танҳо бо хоҳиши худ мубодила кунед: тарҳҳои худиро метавон муқоиса кард.", "fingerprintUnavailable": "Изи тарҳ дар ин браузер дастнорас аст."});
Object.assign(t.en,{"inspect": "Inspect mapping", "inspectReady": "Source glyphs: {total}. Changed: {changed}. Unchanged: {unchanged}. Ambiguous: {ambiguous}. Reverse mismatches: {reverse}. Changed glyph reverse mismatches: {changedReverse}. Reverse-only risks: {risk}. These counts describe the selected configuration, not your text or a guarantee of reversibility.", "inspectUnavailable": "Mapping inspection unavailable."});
Object.assign(t.ru,{"inspect": "Проверить раскладку", "inspectReady": "Символы исходной раскладки: {total}. Изменяются: {changed}. Без изменений: {unchanged}. Неоднозначные: {ambiguous}. Не возвращаются при обратном преобразовании: {reverse}. Среди изменившихся: {changedReverse}. Риски только при обратном преобразовании: {risk}. Это свойства раскладки, а не вашего текста или гарантия обратимости.", "inspectUnavailable": "Проверка раскладки недоступна."});
Object.assign(t.tg,{"inspect": "Санҷидани тарҳ", "inspectReady": "Аломатҳои тарҳи ибтидоӣ: {total}. Тағйирёбанда: {changed}. Бетағйир: {unchanged}. Номуайян: {ambiguous}. Номувофиқатии баръакс: {reverse}. Аз аломатҳои тағйирёфта: {changedReverse}. Хатарҳои танҳо табдили баръакс: {risk}. Ин ҳисобҳо ба тарҳи интихобшуда дахл доранд, на ба матни шумо ё кафолати баргардониш.", "inspectUnavailable": "Санҷиши тарҳ дастнорас аст."});
Object.assign(t.en,{inputComposing:'Finish or cancel text entry before previewing.',jsonComposing:'Finish or cancel text entry before importing, choosing a file or clearing layouts.',jsonComposed:'Text entry finished. Validate and import explicitly.'});
Object.assign(t.ru,{inputComposing:'Завершите или отмените ввод перед предпросмотром.',jsonComposing:'Завершите или отмените ввод перед импортом, выбором файла или очисткой раскладок.',jsonComposed:'Ввод завершён. Проверьте и импортируйте вручную.'});
Object.assign(t.tg,{inputComposing:'Пеш аз пешнамоиш воридкунии матнро анҷом диҳед ё бекор кунед.',jsonComposing:'Пеш аз воридкунӣ, интихоби файл ё пок кардани тарҳҳо воридкунии матнро анҷом диҳед ё бекор кунед.',jsonComposed:'Воридкунии матн анҷом ёфт. Тарҳро дастӣ санҷед ва ворид кунед.'});
Object.assign(t.en,{jsonEdited:'JSON draft changed. Validate and import to use it.'});
Object.assign(t.ru,{jsonEdited:'Черновик JSON изменён. Проверьте и импортируйте его.'});
Object.assign(t.tg,{jsonEdited:'Матни JSON тағйир ёфт. Барои истифода онро санҷед ва ворид кунед.'});
Object.assign(t.en,{fileChooseAgain:'The earlier selection is no longer current. Choose the file again.'});
Object.assign(t.ru,{fileChooseAgain:'Прежний выбор больше не актуален. Выберите файл снова.'});
Object.assign(t.tg,{fileChooseAgain:'Интихоби пешина дигар ҷорӣ нест. Файлро дубора интихоб кунед.'});
Object.assign(t.en,{ambiguityHeading:'Review unresolved glyphs ({n} types)',ambiguityHelp:'Choose the original Caps Lock state only if you know it. Otherwise these glyphs remain unchanged. Possible outputs are shown for manual review, not automatic choices.',ambiguityPossible:'Possible outputs: '});
Object.assign(t.ru,{ambiguityHeading:'Неоднозначные символы (видов: {n})',ambiguityHelp:'Укажите исходное состояние Caps Lock, только если вы его знаете. Иначе эти символы остаются без изменений. Возможные результаты показаны для ручной проверки, а не автоматического выбора.',ambiguityPossible:'Возможные результаты: '});
Object.assign(t.tg,{ambiguityHeading:'Аломатҳои номуайян ({n} навъ)',ambiguityHelp:'Ҳолати ибтидоии Caps Lock-ро танҳо агар донед, интихоб кунед. Вагарна ин аломатҳо бетағйир мемонанд. Натиҷаҳои имконпазир барои санҷиши дастӣ нишон дода шудаанд, на интихоби худкор.',ambiguityPossible:'Натиҷаҳои имконпазир: '});
const get=id=>dom['physical'+id],base=['us','ru','tg'];let imported=[],converter,ui='en',status='ready',impStatus='importReady',count=0,readEpoch=0,reading=false,previewEpoch=0,copyVisibilityEpoch=0,copyValue=null,copyPending=false,copyStatus='',fingerprintStatus='',fingerprintOperation=null,inspection=null,inspectionStatus='',ambiguityRows=[],inputComposing=false,jsonComposing=false,pageActive=true,chooser=null;
try{converter=engine.createProfileConverter(data);}catch{return;}
const labels={Heading:'heading',Help:'help',FromLabel:'from',ToLabel:'to',CapsLabel:'caps',InputLabel:'input',Preview:'preview',Clear:'clear',OutputLabel:'output',CustomHeading:'custom',ImportHelp:'importHelp',JsonLabel:'json',Import:'import',Remove:'remove',ProfileFileLabel:'file',Copy:'copy',Fingerprint:'fingerprint',FingerprintLabel:'fingerprintLabel',Inspect:'inspect'};
function lang(){const current=document.documentElement.lang.toLowerCase().split('-')[0];return Object.hasOwn(t,current)?current:'en';}
function text(key){return t[ui][key];}
function options(select,keys,chosen,customLabels=false){const nodes=keys.map(key=>{const node=document.createElement('option');node.value=key;node.textContent=customLabels&&imported.includes(key)?key:(text(key)||key);return node;});select.replaceChildren(...nodes);select.value=keys.includes(chosen)?chosen:keys[0];}
function setStatus(key,n=0){status=key;count=n;get('Status').textContent=text(key).replace('{n}',String(count));}
function setImportStatus(key){impStatus=key;get('ImportStatus').textContent=text(key);}
function showCopy(){get('Copy').setAttribute('aria-disabled',String(!pageVisible()||copyPending||copyValue===null||!copyValue.length||get('Output').value!==copyValue));get('CopyStatus').textContent=copyStatus?text(copyStatus):'';}
function resetFingerprint(){fingerprintStatus='';get('FingerprintValue').value='';showFingerprint();}
function showFingerprint(){get('Fingerprint').setAttribute('aria-disabled',String(!pageVisible()||fingerprintOperation!==null));get('FingerprintStatus').textContent=fingerprintStatus?text(fingerprintStatus):'';}
function showInspection(){let message=inspectionStatus?text(inspectionStatus):'';if(inspection)for(const [key,value] of Object.entries(inspection))message=message.replace('{'+key+'}',String(value));get('InspectStatus').textContent=message;}
function showAmbiguity(){
 const detail=get('AmbiguityDetails');
 detail.hidden=!ambiguityRows.length;if(detail.hidden)detail.open=false;
 get('AmbiguityHeading').textContent=text('ambiguityHeading').replace('{n}',String(ambiguityRows.length));
 get('AmbiguityHelp').textContent=text('ambiguityHelp');
 const glyphNode=glyph=>{const node=document.createElement('bdi');node.setAttribute('dir','auto');node.textContent=glyph;return node;};
 const describe=glyph=>' (U+'+glyph.codePointAt(0).toString(16).toUpperCase().padStart(4,'0')+')';
 const rows=ambiguityRows.map(({glyph,candidates})=>{
  const item=document.createElement('li');
  item.append(glyphNode(glyph),describe(glyph)+' — '+text('ambiguityPossible'));
  candidates.forEach((candidate,index)=>{if(index)item.append(', ');item.append(glyphNode(candidate),describe(candidate));});
  return item;
 });
 get('AmbiguityList').replaceChildren(...rows);
}
function reviewAmbiguity(raw,source,target,caps,count){
 if(!count)return [];
 const report=converter.inspect(source,target,caps);
 if(report.schema!=='layout-fixer-profile-pair-v1'||report.source!==source||report.target!==target||report.caps!==caps||
    !Array.isArray(report.ambiguous)||report.ambiguous.length>188)return [];
 const byGlyph=new Map();let edges=0;
 for(const row of report.ambiguous){
  if(!engine.isProfileGlyph(row.glyph)||byGlyph.has(row.glyph)||!Array.isArray(row.candidates)||row.candidates.length<2||
     row.candidates.some(glyph=>!engine.isProfileGlyph(glyph))||new Set(row.candidates).size!==row.candidates.length)return [];
  edges+=row.candidates.length;if(edges>188)return [];
  byGlyph.set(row.glyph,row);
 }
 const present=new Set();let occurrences=0;
 for(const glyph of raw)if(byGlyph.has(glyph)){present.add(glyph);occurrences++;}
 if(occurrences!==count)return [];
 return report.ambiguous.filter(row=>present.has(row.glyph));
}
function invalidate(key='stale'){previewEpoch++;resetFingerprint();inspection=null;inspectionStatus='';showInspection();ambiguityRows=[];showAmbiguity();copyValue=null;copyStatus=copyPending?'copyEarlier':'';get('Output').value='';setStatus(key);showCopy();}
get('Copy').addEventListener('click',async()=>{
 if(!pageVisible()||copyPending||copyValue===null||!copyValue.length||get('Output').value!==copyValue)return;
 const value=copyValue,token=previewEpoch,visibility=copyVisibilityEpoch;
 const current=()=>pageVisible()&&visibility===copyVisibilityEpoch&&token===previewEpoch&&copyValue===value&&get('Output').value===value;
 const gate=document[Symbol.for("layout-fixer.clipboard-flight-v1")];
 if(!gate||typeof gate.claim!=='function'||typeof gate.release!=='function'){copyStatus='copyFailed';showCopy();return;}
 const owner=gate.claim();
 if(!owner){copyStatus='copyEarlier';showCopy();return;}
 copyPending=true;copyStatus='copyPending';showCopy();
 let copied=false;
 try{const clipboard=globalThis.navigator?.clipboard,write=clipboard?.writeText;if(current()&&typeof write==='function'){await write.call(clipboard,value);copied=true;}}catch{}
 finally{gate.release(owner);copyPending=false;}
 // The deliberate OS request cannot be revoked. Never attach its outcome
 // to a different preview or initiate a second write while pending.
 copyStatus=current()?(copied?'copied':'copyFailed'):'';
 showCopy();
});
function refreshLocale(){ui=lang();for(const [name,key] of Object.entries(labels))get(name).textContent=text(key);const choices=base.concat(imported);options(get('From'),choices,get('From').value||'us',true);options(get('To'),choices,get('To').value||'tg',true);options(get('Caps'),['unknown','off','on'],get('Caps').value||'unknown');get('Remove').disabled=!imported.length;setStatus(status,count);setImportStatus(impStatus);showCopy();showFingerprint();showInspection();showAmbiguity();}
function endRead(){readEpoch++;const was=reading;reading=false;get('Import').disabled=jsonComposing;return was;}
function pageVisible(){return pageActive&&document.hidden!==true;}
function currentFileControl(input){return input===get('ProfileFile')&&document.getElementById('physicalProfileFile')===input;}
function retireFileControl(input){
 if(chooser===input)chooser=null;
 if(!currentFileControl(input))return;
 const restore=document.activeElement===input;
 input.value='';
 const fresh=input.cloneNode(false);fresh.value='';fresh.disabled=jsonComposing||!pageActive;
 bindFileControl(fresh);input.replaceWith(fresh);dom.physicalProfileFile=fresh;
 if(restore&&pageVisible()&&!fresh.disabled&&(document.activeElement===document.body||document.activeElement===input||!document.activeElement))fresh.focus();
}
function cancelFileWork(){
 const hadChooser=chooser!==null;
 if(hadChooser)retireFileControl(chooser);
 return endRead()||hadChooser;
}
function readCurrent(token){return token===readEpoch&&pageVisible()&&!jsonComposing;}
function bindFileControl(input){
 input.addEventListener('click',event=>{
  if(!currentFileControl(input)||!pageVisible()||jsonComposing){event?.preventDefault();return;}
  // The native change event has no portable chooser identifier. Do not reuse
  // an armed control for another opening; retire it and require a fresh click.
  if(chooser===input){event?.preventDefault();cancelFileWork();setImportStatus('fileChooseAgain');return;}
  if(endRead())setImportStatus('fileCancelled');
  chooser=input;
 });
 input.addEventListener('cancel',()=>{
  if(chooser!==input||!currentFileControl(input))return;
  cancelFileWork();setImportStatus('fileCancelled');
 });
 input.addEventListener('change',async()=>{
  if(!currentFileControl(input)){input.value='';return;}
  if(chooser!==input||!pageVisible()||jsonComposing){retireFileControl(input);setImportStatus(jsonComposing?'jsonComposing':'fileChooseAgain');return;}
  const file=input.files?.[0];
  // Consume this exact native control before awaiting any bytes.
  retireFileControl(input);endRead();
  if(!file){setImportStatus('fileCancelled');return;}
  const token=readEpoch;
  if(!Number.isSafeInteger(file.size)||file.size<0||file.size>65536){setImportStatus('fileTooLarge');return;}
  reading=true;get('Import').disabled=true;setImportStatus('fileReading');
  try{
   const bytes=await file.arrayBuffer();
   if(!readCurrent(token)){if(token===readEpoch){endRead();setImportStatus('fileCancelled');}return;}
   if(!(bytes instanceof ArrayBuffer)||bytes.byteLength>65536){endRead();setImportStatus('fileTooLarge');return;}
   let raw;
   try{raw=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes);}catch{endRead();setImportStatus('fileBadEncoding');return;}
   endRead();get('Json').value=raw;setImportStatus('fileReady');
  }catch{if(token===readEpoch){endRead();setImportStatus(pageVisible()?'fileReadFailed':'fileCancelled');}}
 });
}
bindFileControl(get('ProfileFile'));
function showJsonComposition(){get('Import').disabled=reading||jsonComposing;get('ProfileFile').disabled=jsonComposing||!pageActive;}
function startJsonComposition(){if(!pageActive)return;jsonComposing=true;cancelFileWork();showJsonComposition();setImportStatus('jsonComposing');}
get('Json').addEventListener('compositionstart',startJsonComposition);
get('Json').addEventListener('compositionend',()=>{if(!pageActive)return;jsonComposing=false;cancelFileWork();showJsonComposition();setImportStatus('jsonComposed');});
get('Json').addEventListener('input',event=>{
 if(!pageActive)return;
 if(event?.isComposing||event?.inputType==='insertCompositionText'){startJsonComposition();return;}
 if(jsonComposing&&event?.isComposing===false){jsonComposing=false;cancelFileWork();showJsonComposition();setImportStatus('jsonComposed');return;}
 if(cancelFileWork()&&!jsonComposing)setImportStatus('fileCancelled');
 else if(pageVisible()&&!jsonComposing&&impStatus!=='jsonEdited')setImportStatus('jsonEdited');
});
function clearCustom(){cancelFileWork();imported=[];converter=engine.createProfileConverter(data);get('Json').value='';refreshLocale();}
function resetAll(){inputComposing=false;jsonComposing=false;get('Preview').disabled=false;showJsonComposition();clearCustom();get('From').value='us';get('To').value='tg';get('Caps').value='unknown';get('Input').value='';invalidate('ready');setImportStatus('importReady');}
get('Import').addEventListener('click',()=>{
 if(!pageVisible())return;
 if(jsonComposing){setImportStatus('jsonComposing');return;}
 if(reading)return;
 cancelFileWork();invalidate();
 try{const parsed=engine.parseCustomProfiles(get('Json').value);const next=engine.createProfileConverter(data,parsed);converter=next;imported=parsed.profiles.map(p=>p.id);get('Json').value='';refreshLocale();setImportStatus('imported');}
 catch{setImportStatus('importFailed');}
});
get('Remove').addEventListener('click',()=>{if(!pageVisible())return;if(inputComposing||jsonComposing){if(inputComposing)setStatus('inputComposing');if(jsonComposing)setImportStatus('jsonComposing');return;}clearCustom();invalidate();setImportStatus('removed');});
get('Clear').addEventListener('click',()=>{if(!pageVisible())return;if(inputComposing||jsonComposing){if(inputComposing)setStatus('inputComposing');if(jsonComposing)setImportStatus('jsonComposing');return;}resetAll();});
for(const name of ['From','To','Caps'])get(name).addEventListener('change',()=>{if(pageActive)invalidate(inputComposing?'inputComposing':'stale');});
function startInputComposition(){if(!pageActive)return;inputComposing=true;get('Preview').disabled=true;invalidate('inputComposing');}
get('Input').addEventListener('compositionstart',startInputComposition);
get('Input').addEventListener('compositionend',()=>{if(!pageActive)return;inputComposing=false;get('Preview').disabled=false;invalidate();});
get('Input').addEventListener('input',event=>{
 if(!pageActive)return;
 if(event?.isComposing||event?.inputType==='insertCompositionText'){startInputComposition();return;}
 if(inputComposing&&event?.isComposing===false){inputComposing=false;get('Preview').disabled=false;}
 invalidate(inputComposing?'inputComposing':'stale');
});
get('Inspect').addEventListener('click',()=>{
 if(!pageVisible())return;
 inspection=null;inspectionStatus='';
 try{
  const report=converter.inspect(get('From').value,get('To').value,get('Caps').value);
  if(report?.schema!=='layout-fixer-profile-pair-v1')throw new TypeError('Invalid inspection');
  const counts={total:report.sourceGlyphs,changed:report.changed.length,unchanged:report.unchanged.length,ambiguous:report.ambiguous.length,reverse:report.reverseMismatch.length,changedReverse:report.changedReverseMismatch.length,risk:report.reverseOnlyRisk.length};
  if(!Object.values(counts).every(n=>Number.isInteger(n)&&n>=0&&n<=188)||
     counts.changed+counts.unchanged+counts.ambiguous!==counts.total||counts.reverse>counts.total||counts.changedReverse>counts.changed||counts.changedReverse>counts.reverse)throw new TypeError('Invalid inspection counts');
  inspection=counts;inspectionStatus='inspectReady';
 }catch{inspectionStatus='inspectUnavailable';}
 showInspection();
});
get('Fingerprint').addEventListener('click',async()=>{
 if(!pageVisible()||fingerprintOperation!==null)return;
 const operation={snapshot:converter,epoch:previewEpoch,visibility:copyVisibilityEpoch,source:get('From').value,target:get('To').value,caps:get('Caps').value};
 fingerprintOperation=operation;fingerprintStatus='fingerprintPending';get('FingerprintValue').value='';showFingerprint();
 const current=()=>pageVisible()&&operation.visibility===copyVisibilityEpoch&&fingerprintOperation===operation&&operation.snapshot===converter&&operation.epoch===previewEpoch&&operation.source===get('From').value&&operation.target===get('To').value&&operation.caps===get('Caps').value;
 try{
  const report=await operation.snapshot.fingerprint(operation.source,operation.target,operation.caps);
  if(!current())return;
  if(report?.schema!=='LF-PROFILE-1'||report.source!==operation.source||report.target!==operation.target||report.caps!==operation.caps||!(/^[0-9a-f]{64}$/).test(report.sha256))throw new TypeError('Invalid mapping identity');
  get('FingerprintValue').value=report.sha256;fingerprintStatus='fingerprintReady';
 }catch{if(current())fingerprintStatus='fingerprintUnavailable';}
 finally{
  if(fingerprintOperation===operation){if(!current()){get('FingerprintValue').value='';fingerprintStatus='';}fingerprintOperation=null;showFingerprint();}
 }
});
get('Preview').addEventListener('click',()=>{
 if(!pageVisible())return;
 if(inputComposing){setStatus('inputComposing');return;}
 const raw=get('Input').value;invalidate();
 if(!raw.length){setStatus('empty');return;}
 if(raw.length>65536||new TextEncoder().encode(raw).length>65536){setStatus('tooLarge');return;}
 try{const source=get('From').value,target=get('To').value,caps=get('Caps').value;
 const result=converter(raw,source,target,caps);get('Output').value=result.text;copyValue=result.text;setStatus(result.ambiguous?'ambiguous':'done',result.ambiguous);showCopy();
 try{ambiguityRows=reviewAmbiguity(raw,source,target,caps,result.ambiguous);showAmbiguity();}catch{ambiguityRows=[];showAmbiguity();}
 }catch{setStatus('invalid');}
});
new MutationObserver(refreshLocale).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
document.addEventListener('visibilitychange',()=>{
 // A native picker can legitimately hide the page. Keep its one-time
 // selection until it returns, but never retain an in-progress file read.
 if(document.hidden===true){copyVisibilityEpoch++;if(fingerprintOperation)resetFingerprint();if(copyPending)copyStatus='';if(reading){endRead();setImportStatus('fileCancelled');}}
 showCopy();showFingerprint();
});
window.addEventListener('pagehide',()=>{pageActive=false;copyVisibilityEpoch++;retireFileControl(get('ProfileFile'));resetAll();});
window.addEventListener('pageshow',()=>{pageActive=true;showJsonComposition();showCopy();showFingerprint();});
refreshLocale();get('Panel').hidden=false;
})();
