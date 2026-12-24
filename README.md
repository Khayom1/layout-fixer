<div align="center">

<img src="assets/layout-fixer-showcase.svg" alt="Animated Layout Fixer showcase: keyboard layout recovery engine" width="100%">

# LAYOUT FIXER

### Wrong layout? Get your words back.

**Private, offline-ready keyboard-layout correction for Russian, English and Tajik.**

[![Version](https://img.shields.io/badge/browser-4.3-8f86ff?style=for-the-badge)](#version-history)
[![Offline](https://img.shields.io/badge/works-offline-20b486?style=for-the-badge)](#offline-and-privacy)
[![Languages](https://img.shields.io/badge/languages-RU%20%7C%20EN%20%7C%20TJ-4f9bd8?style=for-the-badge)](#interface-languages)
[![Python](https://img.shields.io/badge/Python-CLI-3776ab?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)

[Try it locally](#run-the-web-app) · [Features](#features) · [Keyboard mapping](#keyboard-mapping) · [Tests](#tests) · [Russian and Tajik quick-start guides](docs/translations.md)

</div>

---

## What it does

You meant to type `hello`, but your keyboard was set to Russian — and the screen shows `руддщ`.

Layout Fixer restores intended text using explicit keyboard-layout mappings, not by translating words. Russian follows standard Windows key positions; Tajik uses an additional legacy escape convention. Conversion happens locally in your browser or through the Python CLI. Your input is not sent to a remote API.

## At a glance

| Capability | Details |
|---|---|
| Four conversion directions | RU → EN, EN → RU, TJ → EN, EN → TJ |
| AUTO mode | Chooses Tajik for input with a Tajik-specific letter and no Latin letters; otherwise Russian for shared Cyrillic. Latin and mixed Latin/Cyrillic are ambiguous. |
| Tajik-specific letters | Legacy escape codes for six Tajik-specific letters; see the round-trip limits below |
| Interface languages | English, Russian and Tajik |
| Editing | Paste, clear, swap, import TXT, copy and download |
| Local history | Development editor: off, tab-only or device storage; fresh installations use tab-only |
| Themes | Dark and light |
| PWA | Installable app shell with service-worker caching |
| Python CLI | Same four conversion directions from the terminal |

## How conversion works

1. **Read the characters** — inspect the text without uploading it.
2. **Choose a direction** — select one of four mappings or AUTO for Cyrillic input.
3. **Map key positions** — replace each recognized character with the character at the corresponding keyboard position.
4. **Preserve what is unknown** — characters outside the selected mapping remain unchanged.
5. **Review and reuse** — copy, download or swap the result.

AUTO is a script-based heuristic, not language identification. When there are no Latin letters, a Tajik-specific letter selects the Tajik mapping; otherwise recognized Cyrillic selects Russian. Choose EN → RU or EN → TJ explicitly for Latin input.

## Features

- **Browser editor:** two-pane input and result workspace.
- **Four explicit mappings:** predictable source-to-target conversion.
- **Tajik support:** dedicated legacy escape codes for letters not represented by the standard Russian mapping.
- **AUTO detection:** script-based mapping choice; mixed Latin/Cyrillic and Latin-only input remain ambiguous.
- **Three interface languages:** English, Russian and Tajik.
- **Text utilities:** paste, clear, swap, import `.txt`, copy and download.
- **History:** up to 20 recent conversions; the development editor supports tab-only, off or explicit device storage.
- **Themes:** dark and light appearance.
- **Responsive layout:** adapts to mobile, tablet and desktop screens.
- **Installable PWA:** manifest and service worker for repeat visits and offline app-shell use.
- **Python CLI:** local terminal conversion without a browser.

## Keyboard mapping

Russian letters follow standard Windows keyboard key positions. Characters not included in the mapping are preserved.

### Tajik-specific legacy codes

| Tajik | Code | Tajik | Code |
|---|---|---|---|
| ғ | `~g` | Ғ | `~G` |
| ӣ | `~i` | Ӣ | `~I` |
| қ | `~q` | Қ | `~Q` |
| ӯ | `~u` | Ӯ | `~U` |
| ҳ | `~h` | Ҳ | `~H` |
| ҷ | `~j` | Ҷ | `~J` |

These escape sequences are Layout Fixer's legacy convention, not a complete physical Tajik keyboard profile or a lossless codec. Some sequences are ambiguous: both `Ёп` and `ғ` encode as `~g`, and the Tajik decoder uses the longest matching code (`~g` → `ғ`). Keep the original text and review the result before replacing it. Mixed text and literal escape sequences may not round-trip exactly.

### Development-branch CLI and libraries

The features below are present in the coordinated development candidate, not the current main browser build. The editor and embedded libraries have passed local fixture tests; native browser and atomic offline acceptance remain release gates.

### Lossless Tajik text (LF-TJ1)

When the original characters must be preserved exactly, choose the separate **LF-TJ1** encoding and decoding modes in the CLI. The format is versioned and opt-in; it does not change the four existing keyboard directions, automatically detect old unversioned output, or rewrite saved history.

| Original text | LF-TJ1 encoding |
|---|---|
| `Ёп` | `LF-TJ1:~~g` |
| `ғ` | `LF-TJ1:~g` |
| Literal `~g` | `LF-TJ1:~!~~!g` |
| `ғӣқӯҳҷ` | `LF-TJ1:~g~i~q~u~h~j` |

The header identifies the format. `~~` represents `Ё`, ordinary Tajik escape pairs retain their letter values, and `~!` protects a following literal character from reinterpretation. Unknown or incomplete escapes and missing headers are rejected. The codec preserves mixed Unicode text, literal keyboard characters, and decomposed spellings without normalization. It is reversible text formatting, not encryption or a physical keyboard profile.

This candidate includes two CLI modes, a parity-tested JavaScript library, and a separate lossless file panel in the served browser editor. The file panel validates UTF-8 locally, preserves the original bytes, offers explicit encode/decode and download actions, and does not change the editor or its history. Local mounted fixtures with real Node workers passed; actual browser file controls are not yet certified.

### Physical Windows keyboard profiles

For text actually typed with a Windows Tajik keyboard (KLID `00000428`), use the **physical profile** rather than a legacy escape convention. For example, the US key positions of `қҷҳғӯӣ` are `wso-=m`. All six cross-layout directions are available through a separate UTF-8 command-line tool:

```bash
printf '%s' 'wso-=m' | python3 layout_profiles.py --source us --target tg --caps off
# қҷҳғӯӣ
```

Select `us`, `ru` or `tg` for each layout. The original Caps Lock state defaults to `unknown`: where multiple possible key/modifier states imply different target characters, the converter preserves the original character and reports how many were ambiguous on standard error. Set `--caps off` or `--caps on` if you know the original state. For example, US `-` maps to Tajik `ғ` with Caps Lock off and `Ғ` with it on. Unrecognized characters, spaces and raw line endings are preserved. This is not translation, automatic language detection, or a guaranteed lossless codec.

The bundled profile table describes 47 main printable ANSI key positions and four modifier states (base, Shift, Caps Lock, Caps Lock + Shift). It excludes numpad, extra ISO keys, AltGr, dead keys and mobile keyboard variants. References: [Microsoft Tajik keyboard (00000428)](https://learn.microsoft.com/en-us/globalization/keyboards/kbdtajik), [Unicode CLDR Tajik](https://unicode.org/cldr/cldr-aux/charts/37/keyboards/layouts/tg.html), [Russian](https://unicode.org/cldr/cldr-aux/charts/37/keyboards/layouts/ru.html), and [US English](https://unicode.org/cldr/cldr-aux/charts/37/keyboards/layouts/en.html). The shared profile table and JavaScript library are tested locally for parity. The candidate offers an explicit, separate browser preview, with custom JSON import and copy, without changing existing editor text. Native browser and Windows keyboard input testing remain separate gates.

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

For explicit lossless file conversion from the terminal, see the [proposed file CLI guide](docs/file-cli-proposed.md). Linux tests have passed; Windows and macOS have not yet been verified.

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
prototype, not a statistical language model. The fixed synthetic fixture contains 29 actually changed inputs and seven identity controls. Of those 29, 20 received correct suggestions and nine abstained; all seven identity and all 19 negative controls abstained. This is **not** measured real-world accuracy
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
python -m http.server 8000 --bind 127.0.0.1
```

Open **http://127.0.0.1:8000/**.

You can also open `index.html` directly in a modern browser. Service-worker installation and offline caching require a supported secure context such as HTTPS or localhost.

## Python command-line interface

Python 3.10 or newer is recommended. The current browser metadata is 4.3; the CLI banner still reports 4.2.

```bash
python layout_fixer.py
```

Choose:

| Option | Direction |
|---|---|
| 1 | Russian → English |
| 2 | English → Russian |
| 3 | Tajik → English |
| 4 | English → Tajik |
| 5 | Encode lossless LF-TJ1 text (development branch) |
| 6 | Decode explicit LF-TJ1 text (development branch) |
| A | AUTO for Russian/Tajik Cyrillic |
| 0 | Exit |

AUTO does not infer a target layout for Latin or mixed-script input. Select a direction explicitly in those cases.

## Editor development branch

The coordinated editor draft includes preview and apply for a selected range or
last complete word, and immediate transaction-level undo. It does not replace
the whole document automatically. See [selection review](docs/selection-review.md).
The new controls need matching HTML and JavaScript and supported browser
selection/segmentation APIs; the staged offline update remains a separate
release gate.

The development editor imports UTF-8 text using strict decoding; malformed
files are rejected without replacing the current draft. Existing legacy
history is not deleted or silently migrated. See [history privacy](docs/history-privacy.md).
The candidate also remembers an explicitly selected English, Russian or Tajik interface language in a dedicated local preference when storage is available. This does not enable text history or change its policy. If storage is unavailable, the current tab remains usable. These editor changes are not yet in the current main browser build.

## Offline and privacy

- Browser conversion runs in the browser; CLI conversion runs locally in Python.
- The project does not upload entered text to a server or call a conversion API.
- In the current main browser build, recent conversions are stored by default in local storage. In the coordinated development editor, fresh installations start with tab-only history; existing valid nonempty saved history retains its device-storage behavior until explicitly changed. Saved entries are not encrypted by the application.
- Imported TXT files are read locally; files larger than 2 MiB are rejected.
- Offline repeat visits require successful service-worker cache preparation in a supported browser; merely opening the page does not guarantee that the cache is ready.
- The first visit still needs the files to be available locally or downloaded over a connection.

**Privacy boundary:** browser extensions, device backups and other software on the device are outside this project's control. The current main browser build requires closing all tabs and clearing the site’s stored data. The development editor adds confirmed Clear all history and preserves current input/output; other open tabs can still retain earlier text until reload or closure. Local storage operations are not atomic across tabs. On a shared device, avoid entering sensitive text that you do not want retained.

## Tests

```bash
python -m unittest discover -s tests -v
node --test tests/*.cjs
```

The Python suite covers specific Russian/Tajik mapping examples, preservation of unmapped characters, invalid directions and CLI AUTO behavior. The Node suite (Node 18+) covers browser AUTO detection, including pure Russian/Tajik input and rejection of mixed-script or Latin-only input. The browser detection tests use Node's built-in test runner and need no third-party JavaScript packages. This development branch also tests the CLI and pure JavaScript LF-TJ1, physical profiles and conservative ranking; cross-runtime fixtures require Python on PATH.

Manual browser testing is still recommended for clipboard permissions, file import, PWA installation and offline cache behavior.

## Project structure

```text
layout-fixer/
├── index.html                       # Responsive browser application
├── app.js                           # Browser conversion UI
├── layout_fixer_detection.js        # Pure, testable browser AUTO detection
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
- Added longest-match Tajik reverse conversion for the legacy escape codes.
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
- Complete native browser and atomic offline integration acceptance for the candidate file and physical-profile panels.

Roadmap items are planned improvements, not features currently claimed as implemented.

## License

No license file is currently included. The repository is therefore not yet explicitly licensed for reuse or redistribution. Add a license file after choosing the terms you want to publish under.

<div align="center">

**Built by [Khayom Abdurahmonov](https://github.com/Khayom1)**

[Repository](https://github.com/Khayom1/layout-fixer) · [Issues](https://github.com/Khayom1/layout-fixer/issues)

*Fix the layout. Keep your words.*

</div>
