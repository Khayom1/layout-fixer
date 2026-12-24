<div align="center">

<img src="assets/layout-fixer-showcase.svg" alt="Animated Layout Fixer showcase: keyboard layout recovery engine" width="100%">

# LAYOUT FIXER

### Wrong layout? Get your words back.

**Private, offline-ready keyboard-layout correction for Russian, English and Tajik.**

[![Version](https://img.shields.io/badge/version-4.3-8f86ff?style=for-the-badge)](#version-history)
[![Offline](https://img.shields.io/badge/works-offline-20b486?style=for-the-badge)](#offline-and-privacy)
[![Languages](https://img.shields.io/badge/languages-RU%20%7C%20EN%20%7C%20TJ-4f9bd8?style=for-the-badge)](#interface-languages)
[![Python](https://img.shields.io/badge/Python-CLI-3776ab?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)

[Try it locally](#run-the-web-app) · [Features](#features) · [Keyboard mapping](#keyboard-mapping) · [Tests](#tests) · [TJ/RU quick-start guides](docs/translations.md)

</div>

---

## What it does

You meant to type `hello`, but your keyboard was set to Russian — and the screen shows `руддщ`.

Layout Fixer restores intended text through keyboard-position mappings, not translation. Russian follows the standard Windows layout; the legacy Tajik mode uses additional escape conventions. Conversion happens locally in your browser or through the Python CLI. Your input is not sent to a remote API.

## At a glance

| Capability | Details |
|---|---|
| Four conversion directions | RU → EN, EN → RU, TJ → EN, EN → TJ |
| AUTO mode | Detects pure Russian/Tajik Cyrillic; rejects mixed-script and Latin input as ambiguous |
| Tajik-specific letters | Legacy escape codes for ғ, ӣ, қ, ӯ, ҳ and ҷ |
| Lossless Tajik text | Opt-in versioned LF-TJ1 CLI format; exact Unicode round trip |
| Windows physical profiles | Separate CLI for US, Russian and Tajik key positions; all six cross-layout directions |
| Interface languages | English, Russian and Tajik |
| Editing | Paste, clear, swap, import TXT, copy and download |
| Local history | Up to 20 recent conversions in browser storage |
| Themes | Dark and light |
| PWA | Installable app shell with service-worker caching |
| Python CLI | Four layout directions, conservative AUTO and two explicit lossless codec modes |

## How conversion works

1. **Read the characters** — inspect the text without uploading it.
2. **Choose a direction** — select one of four mappings or AUTO for Cyrillic input.
3. **Map key positions** — replace each recognized character with the character at the corresponding keyboard position.
4. **Preserve what is unknown** — characters outside the selected mapping remain unchanged.
5. **Review and reuse** — copy, download or swap the result.

AUTO is intentionally conservative: it can identify Russian/Tajik Cyrillic input, but Latin text is ambiguous. Choose EN → RU or EN → TJ explicitly.

## Features

- **Browser editor:** two-pane input and result workspace.
- **Four explicit mappings:** predictable source-to-target conversion.
- **Tajik support:** dedicated legacy codes for letters not represented by the standard Russian mapping; optional lossless CLI codec for exact text recovery.
- **AUTO detection:** pure Cyrillic source detection; mixed Latin/Cyrillic and Latin-only input remain ambiguous.
- **Three interface languages:** English, Русский, Тоҷикӣ.
- **Text utilities:** paste, clear, swap, import `.txt`, copy and download.
- **History:** up to 20 recent conversions, stored locally in the current browser.
- **Themes:** dark and light appearance.
- **Responsive layout:** adapts to mobile, tablet and desktop screens.
- **Installable PWA:** manifest and service worker for repeat visits and offline app-shell use.
- **Python CLI:** local terminal conversion without a browser.

## Keyboard mapping

Russian letters follow standard Windows keyboard key positions. Characters not included in the mapping are preserved.

### Legacy Tajik escape convention

| Tajik | Code | Tajik | Code |
|---|---|---|---|
| ғ | `~g` | Ғ | `~G` |
| ӣ | `~i` | Ӣ | `~I` |
| қ | `~q` | Қ | `~Q` |
| ӯ | `~u` | Ӯ | `~U` |
| ҳ | `~h` | Ҳ | `~H` |
| ҷ | `~j` | Ҷ | `~J` |

These codes are Layout Fixer's convention, not physical key positions shared by all Tajik keyboards.

**EN → TJ reads recognized two-character codes first.** For example, `~g` becomes `ғ`; a bare `~` becomes `Ё`. If there is no matching code, the characters are mapped separately: `~x` becomes `Ёч`. Both `Ёп` and `ғ` become `~g` in TJ → EN, so switching directions does not always restore the original text. Check the result before replacing your original. This rule does not apply to EN → RU.

The shared Tajik fixtures exercise escape precedence and collisions in Python and in the editor’s event handlers under Node. `tests/canonical_cyrillic_cases.json` covers the Python CLI’s selected composed and decomposed Cyrillic spellings, including AUTO detection and preserved unrelated marks. It is available for browser parity tests; it does not imply that the browser already implements the same canonical matching.

### Lossless Tajik text (LF-TJ1)

When the original characters must be preserved exactly, choose the separate **LF-TJ1** encoding and decoding modes in the CLI. The format is versioned and opt-in; it does not change the four existing keyboard directions, automatically detect old unversioned output, or rewrite saved history.

| Original text | LF-TJ1 encoding |
|---|---|
| `Ёп` | `LF-TJ1:~~g` |
| `ғ` | `LF-TJ1:~g` |
| Literal `~g` | `LF-TJ1:~!~~!g` |
| `ғӣқӯҳҷ` | `LF-TJ1:~g~i~q~u~h~j` |

The header identifies the format. `~~` represents `Ё`, ordinary Tajik escape pairs retain their letter values, and `~!` protects a following literal character from reinterpretation. Unknown or incomplete escapes and missing headers are rejected. The codec preserves mixed Unicode text, literal keyboard characters, and decomposed spellings without normalization. It is reversible text formatting, not encryption or a physical keyboard profile.

The CLI provides the new modes. The pure JavaScript implementation is parity-tested but is not wired to the browser editor yet. It will be available there only after explicit UI and offline integration pass their checks.

### Physical Windows keyboard profiles

For text actually typed with a Windows Tajik keyboard (KLID `00000428`), use the **physical profile** rather than a legacy escape convention. For example, the US key positions of `қҷҳғӯӣ` are `wso-=m`. All six cross-layout directions are available through a separate UTF-8 command-line tool:

```bash
printf '%s' 'wso-=m' | python3 layout_profiles.py --source us --target tg --caps off
# қҷҳғӯӣ
```

Select `us`, `ru` or `tg` for each layout. The original Caps Lock state defaults to `unknown`: where multiple possible key/modifier states imply different target characters, the converter preserves the original character and reports how many were ambiguous on standard error. Set `--caps off` or `--caps on` if you know the original state. For example, US `-` maps to Tajik `ғ` with Caps Lock off and `Ғ` with it on. Unrecognized characters, spaces and raw line endings are preserved. This is not translation, automatic language detection, or a guaranteed lossless codec.

The bundled profile table describes 47 main printable ANSI key positions and four modifier states (base, Shift, Caps Lock, Caps Lock + Shift). It excludes numpad, extra ISO keys, AltGr, dead keys and mobile keyboard variants. References: [Microsoft Tajik keyboard (00000428)](https://learn.microsoft.com/en-us/globalization/keyboards/kbdtajik), [Unicode CLDR Tajik](https://unicode.org/cldr/cldr-aux/charts/37/keyboards/layouts/tg.html), [Russian](https://unicode.org/cldr/cldr-aux/charts/37/keyboards/layouts/ru.html), and [US English](https://unicode.org/cldr/cldr-aux/charts/37/keyboards/layouts/en.html). The shared profile table and JavaScript library are tested locally for parity; browser controls and native Windows input testing remain planned.

#### Custom physical profiles

Extend the CLI with up to 16 locally defined profiles without replacing the bundled US, Russian or Tajik layouts. Start from the bundled key order and state rows:

```bash
python3 - <<'PYTHON'
import json
from pathlib import Path

bundled = json.loads(Path("keyboard_profiles.json").read_text(encoding="utf-8"))
custom = {
    "version": 1,
    "keys": bundled["keys"],
    "profiles": [{"id": "my-layout", "states": dict(bundled["profiles"]["us"]["states"])}],
}
# Example: change the glyph on the unshifted Backquote key.
custom["profiles"][0]["states"]["base"] = "★" + custom["profiles"][0]["states"]["base"][1:]
Path("my-profiles.json").write_text(
    json.dumps(custom, ensure_ascii=False, indent=2), encoding="utf-8"
)
PYTHON
printf '%s' '`' | python3 layout_profiles.py --profiles my-profiles.json --source us --target my-layout --caps off
# ★
```

Import files are limited to 64 KiB of UTF-8 JSON. Version 1 requires the exact ordered 47 key IDs and all four named state rows. Each row contains 47 Unicode letter, number, punctuation or symbol code points; combining marks, controls, whitespace and surrogate code points are rejected. Use a unique lowercase ASCII ID (letters, digits and hyphens, starting with a letter, maximum 32 characters). Repeated glyphs are allowed: where possible outputs disagree, the converter preserves the original glyph and reports ambiguity. Invalid data fails before writing converted output. Newly assigned Unicode characters may differ between runtime Unicode databases; use established characters for portable profiles.

The JavaScript library exposes `parseCustomProfiles(jsonText)` and `createProfileConverter(bundledData, customData)` for future explicit editor integration. Imports are snapshots in memory, not executable code, keyboard hooks, uploaded data or automatic settings changes. No custom-profile browser UI or native keyboard installation is provided yet.

### Conservative offline layout suggestions (experimental)

The optional ranking CLI offers a suggestion only when an entire short,
single-script passage maps to a unique dictionary-supported candidate. It
never applies a correction automatically and does not send text to a service.

```bash
printf '%s' 'руддщ цщкдв' | python3 layout_ranker.py
# JSON with status "suggestion" and candidate text "hello world"
```

If the Caps Lock state is known, pass `--caps off` or `--caps on`. The
default preserves ambiguities. A partly readable draft, URL/email/code-like
input, numbers, unsupported scripts, one-word samples and ambiguous candidates
abstain instead of guessing. Repeated compatible physical source profiles are
grouped; a suggestion is not proof of the original keyboard layout.

The current compact, independently authored EN/RU/TG vocabulary is a conservative
prototype, not a statistical language model. On the fixed synthetic fixture,
20 of 36 mistyped phrases received correct suggestions and 16 abstained; all
19 negative controls abstained. This is **not** measured real-world accuracy
or competitor superiority. See [ranking evaluation](docs/ranking-evaluation.md).
The pure JavaScript ranking API is parity-tested; editor integration remains
pending.

## Run the web app

### Android — Termux

```bash
pkg update
pkg install git python
git clone https://github.com/Khayom1/layout-fixer.git
cd layout-fixer
python -m http.server 8000 --bind 127.0.0.1
```

Open **http://127.0.0.1:8000/** in the phone browser. Keep the Termux session running.

### Desktop

```bash
git clone https://github.com/Khayom1/layout-fixer.git
cd layout-fixer
python -m http.server 8000
```

Open **http://localhost:8000/**.

You can also open `index.html` directly in a modern browser. Service-worker installation and offline caching require a supported secure context such as HTTPS or localhost.

## Python command-line interface

Python 3.10 or newer is recommended.

```bash
python layout_fixer.py
```

Choose:

| Option | Direction |
|---|---|
| 1 | Russian → English |
| 2 | English → Russian |
| 3 | Tajik → English |
| 4 | English → Tajik (legacy) |
| 5 | Encode using the lossless LF-TJ1 format |
| 6 | Decode an explicit LF-TJ1 string |
| A | AUTO for Russian/Tajik Cyrillic |
| 0 | Exit |

AUTO does not infer a target layout for Latin or mixed-script input. Select a direction explicitly in those cases.

## Offline and privacy

- Browser conversion runs in the browser; CLI conversion runs locally in Python.
- The project does not upload entered text to a server or call a conversion API.
- Recent conversions are stored in the browser's local storage on that device.
- Imported TXT files are read locally; files larger than 2 MB are rejected.
- The service worker caches the app shell after a successful load, enabling repeat visits offline in supported browsers.
- The first visit still needs the files to be available locally or downloaded over a connection.

**Privacy boundary:** browser extensions, device backups and other software on the device are outside this project's control. Clear local history if you do not want it retained in that browser.

## Tests

```bash
python -m unittest discover -s tests -v
node --test tests/*.cjs
```

The Python suite covers Russian/Tajik round trips, preservation of unmapped characters, invalid directions and CLI AUTO behavior. The Node suite (Node 18+) covers browser AUTO detection, including pure Russian/Tajik input and rejection of mixed-script or Latin-only input. The browser detection tests use Node's built-in test runner and need no third-party JavaScript packages.

Manual browser testing is still recommended for clipboard permissions, file import, PWA installation and offline cache behavior.

The LF-TJ1 tests additionally check documented legacy collisions, exact Unicode recovery, malformed inputs and every supported single letter and ordered pair against the actual Python and editor maps. The cross-runtime Node test requires Python on PATH (or set the PYTHON environment variable). The physical-profile suite also checks every supported key state across all profile pairs, conservative ambiguity handling, UTF-8 CLI behavior and Python/JavaScript parity.

## Project structure

```text
layout-fixer/
├── index.html                       # Responsive browser application
├── app.js                           # Browser conversion UI
├── layout_fixer_detection.js        # Pure, testable browser AUTO detection
├── layout_fixer_lossless.js         # LF-TJ1 codec library (UI integration pending)
├── keyboard_profiles.json           # Shared physical Windows key-position data
├── layout_profiles.py               # Physical-profile CLI
├── layout_fixer_profiles.js         # Physical profile library (UI integration pending)
├── layout_fixer.py                  # Python CLI conversion engine
├── manifest.webmanifest             # PWA metadata
├── sw.js                            # Offline app-shell cache
├── tests/
│   ├── test_layout_fixer.py         # Python unit tests
│   ├── test_auto_cli.py             # Python CLI regression tests
│   └── test_browser_detection.cjs   # Browser detection tests
└── assets/
    ├── icon.svg                     # Application icon
    ├── layout-fixer-hero.svg        # Compact animated hero
    ├── layout-fixer-showcase.svg    # Full product showcase
    └── layout-fixer-preview.png     # Application screenshot
```

## Interface languages

The interface is available in **English**, **Russian** and **Tajik**. Choose the language selector in the top-right corner of the app.

## Version history

### 4.3 — 2 December 2026

- Reject mixed Latin/Cyrillic input in browser AUTO mode, matching the conservative Python CLI behavior.
- Extract browser AUTO detection into a pure module with Node regression tests.
- Update the PWA cache and browser version metadata to 4.3.

### 4.2 — 10 November 2026

- Rebuilt browser conversion logic as a separate `app.js` module.
- Added longest-token parsing for the legacy Tajik escape convention.
- Made AUTO detection conservative for Latin and mixed-script input.
- Fixed direction labels, swap behavior, local history and file-size validation.
- Rebuilt the Python CLI and added automated unit tests.
- Added animated SVG repository artwork and expanded project documentation.

### 4.0 — 9 November 2026

- Added AUTO mode, three interface languages and browser history.
- Added import, download, copy, paste, swap and theme controls.

### 3.0 — 9 November 2026

- Added Tajik keyboard mapping and multilingual interface.

## Roadmap

- End-to-end browser interaction tests for clipboard, import, PWA installation and offline cache behavior.
- Integrate the explicit LF-TJ1 codec into the browser editor and verify offline updates.
- Integrate physical profiles into the editor, validate against actual native input, and add validated custom profiles.

Roadmap items are planned improvements, not features currently claimed as implemented.

## License

No license file is currently included. The repository is therefore not yet explicitly licensed for reuse or redistribution. Add a license file after choosing the terms you want to publish under.

<div align="center">

**Built by [Khayom Abdurahmonov](https://github.com/Khayom1)**

[Repository](https://github.com/Khayom1/layout-fixer) · [Issues](https://github.com/Khayom1/layout-fixer/issues)

*Fix the layout. Keep your words.*

</div>
