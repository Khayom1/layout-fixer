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
| Local history | Up to 20 recent conversions in browser storage |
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
- **History:** up to 20 recent conversions, stored locally in the current browser.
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
| A | AUTO for Russian/Tajik Cyrillic |
| 0 | Exit |

AUTO does not infer a target layout for Latin or mixed-script input. Select a direction explicitly in those cases.

## Offline and privacy

- Browser conversion runs in the browser; CLI conversion runs locally in Python.
- The project does not upload entered text to a server or call a conversion API.
- Recent conversions are stored by default in the browser's local storage on that device. They are not encrypted by the application.
- Imported TXT files are read locally; files larger than 2 MiB are rejected.
- Offline repeat visits require successful service-worker cache preparation in a supported browser; merely opening the page does not guarantee that the cache is ready.
- The first visit still needs the files to be available locally or downloaded over a connection.

**Privacy boundary:** browser extensions, device backups and other software on the device are outside this project's control. Close all Layout Fixer tabs, then remove the site's stored data in browser settings to clear saved history; this also resets other site preferences. Open tabs can retain history in memory and save it again. On a shared device, avoid entering sensitive text that you do not want retained.

## Tests

```bash
python -m unittest discover -s tests -v
node --test tests/*.cjs
```

The Python suite covers specific Russian/Tajik mapping examples, preservation of unmapped characters, invalid directions and CLI AUTO behavior. The Node suite (Node 18+) covers browser AUTO detection, including pure Russian/Tajik input and rejection of mixed-script or Latin-only input. The browser detection tests use Node's built-in test runner and need no third-party JavaScript packages.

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
- Configurable keyboard profiles.

Roadmap items are planned improvements, not features currently claimed as implemented.

## License

No license file is currently included. The repository is therefore not yet explicitly licensed for reuse or redistribution. Add a license file after choosing the terms you want to publish under.

<div align="center">

**Built by [Khayom Abdurahmonov](https://github.com/Khayom1)**

[Repository](https://github.com/Khayom1/layout-fixer) · [Issues](https://github.com/Khayom1/layout-fixer/issues)

*Fix the layout. Keep your words.*

</div>
