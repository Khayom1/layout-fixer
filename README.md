<div align="center">

<img src="assets/layout-fixer-showcase.svg" alt="Russian-to-English layout correction: mistyped text becomes hello, world! Local conversion, not translation." width="100%">

# LAYOUT FIXER

### Wrong layout? Get your words back.

**Private, offline-ready keyboard-layout correction for Russian, English and Tajik.**

[![Version](https://img.shields.io/badge/browser-4.3-8f86ff?style=for-the-badge)](#version-history)
[![Offline](https://img.shields.io/badge/works-offline-20b486?style=for-the-badge)](#offline-and-privacy)
[![Languages](https://img.shields.io/badge/languages-RU%20%7C%20EN%20%7C%20TJ-4f9bd8?style=for-the-badge)](#interface-languages)
[![Python](https://img.shields.io/badge/Python-CLI-3776ab?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)

[Try it locally](#quick-start-local) · [Features](#features) · [Keyboard mapping](#keyboard-mapping) · [Tests](#tests) · [Russian and Tajik quick-start guides](docs/translations.md)

</div>

---

> **Development status:** The default branch includes the browser 4.3 editor and the opt-in file and physical-profile workflows described below. [PR #11](https://github.com/Khayom1/layout-fixer/pull/11) has been merged, followed by the [documentation update in PR #12](https://github.com/Khayom1/layout-fixer/pull/12). This is not a new packaged release. Tested revisions, platform checks and remaining limitations are listed under [Tests](#tests).

## What it does

You meant to type `hello`, but your keyboard was set to Russian — and the screen shows `руддщ`.

Layout Fixer restores intended text using explicit keyboard-layout mappings, not by translating words. Russian follows standard Windows key positions; Tajik uses an additional legacy escape convention. Conversion happens locally in your browser or through the Python CLI. Your input is not sent to a remote API.

### Try a real example

| Direction | Mistyped input | Corrected key positions |
|---|---|---|
| Russian → English | `руддщб цщкдв!` | `hello, world!` |
| English → Russian | `ghbdtn` | `привет` |
| English → Tajik (legacy codes) | `Nj~jbr~i` | `Тоҷикӣ` |

Choose the specified direction and convert. These examples use the existing
legacy mappings; they do not translate text or guarantee lossless round trips.

## Quick start (local)

With Git and Python 3.10 or newer installed, start the app from the default
branch:

```bash
git clone --branch main https://github.com/Khayom1/layout-fixer.git
cd layout-fixer
python -m http.server 8000 --bind 127.0.0.1
```

Use `python3` if that is your Python command. Open
[http://127.0.0.1:8000/](http://127.0.0.1:8000/), select Russian → English,
and convert `руддщ` to `hello`. The served app also includes the separate
lossless file and physical-keyboard panels. No development branch or server-side
conversion service is required. Keep the local server running while using the app.

See [Android setup](#run-the-web-app) for the same workflow on Termux.

## At a glance

| Capability | Details |
|---|---|
| Four conversion directions | RU → EN, EN → RU, TJ → EN, EN → TJ |
| AUTO mode | Chooses Tajik for input with a Tajik-specific letter and no Latin letters; otherwise Russian for shared Cyrillic. Latin and mixed Latin/Cyrillic are ambiguous. |
| Tajik-specific letters | Legacy escape codes for six Tajik-specific letters; see the round-trip limits below |
| Interface languages | English, Russian and Tajik; remembers an explicit language choice |
| Editing | Paste, clear, swap, import TXT, copy and download; selection preview and undo |
| Lossless files | Explicit LF-TJ1 encode/decode with byte-exact UTF-8 restoration |
| Physical profiles | US, Russian and Windows Tajik keyboard preview plus local custom JSON |
| Local history | Off, tab-only or device storage; fresh installations start with history Off |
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
- **History:** up to 20 recent conversions; the editor supports tab-only, off or explicit device storage.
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

### Local CLI and libraries

The following source workflows were verified in isolated desktop Chromium and local engine tests at the revision listed below. Physical-device acceptance remains unverified.

### Lossless Tajik text (LF-TJ1)

When the original characters must be preserved exactly, choose the separate **LF-TJ1** encoding and decoding modes in the CLI. The format is versioned and opt-in; it does not change the four existing keyboard directions, automatically detect old unversioned output, or rewrite saved history.

| Original text | LF-TJ1 encoding |
|---|---|
| `Ёп` | `LF-TJ1:~~g` |
| `ғ` | `LF-TJ1:~g` |
| Literal `~g` | `LF-TJ1:~!~~!g` |
| `ғӣқӯҳҷ` | `LF-TJ1:~g~i~q~u~h~j` |

The header identifies the format. `~~` represents `Ё`, ordinary Tajik escape pairs retain their letter values, and `~!` protects a following literal character from reinterpretation. Unknown or incomplete escapes and missing headers are rejected. The codec preserves mixed Unicode text, literal keyboard characters, and decomposed spellings without normalization. It is reversible text formatting, not encryption or a physical keyboard profile.

The project includes two CLI modes, a parity-tested JavaScript library, and a separate lossless file panel in the served browser editor. The file panel validates UTF-8 locally, preserves the original bytes, offers explicit encode/decode and download actions, and does not change the editor or its history. A real desktop Chromium fixture verified explicit native browser file selection and download, strict malformed UTF-8 rejection, cancel/focus behavior, zero-byte output, and a 2 MiB round trip. Open the served app over HTTPS or localhost; the ordinary TXT editor is distinct from this file panel. Ordinary Import/Download edits text: the UTF-8 decoder removes a leading BOM, and the browser textarea normalizes CRLF and CR line endings to LF. A downloaded result is therefore not a byte-for-byte restoration of the original file. For exact UTF-8 restoration, use the separate LF-TJ1 encode/decode panel without editing its encoded bytes.

### Physical Windows keyboard profiles

For text actually typed with a Windows Tajik keyboard (KLID `00000428`), use the **physical profile** rather than a legacy escape convention. For example, the US key positions of `қҷҳғӯӣ` are `wso-=m`. All six cross-layout directions are available through a separate UTF-8 command-line tool:

```bash
printf '%s' 'wso-=m' | python3 layout_profiles.py --source us --target tg --caps off
# қҷҳғӯӣ
```

Select `us`, `ru` or `tg` for each layout. The original Caps Lock state defaults to `unknown`: where multiple possible key/modifier states imply different target characters, the converter preserves the original character and reports how many were ambiguous on standard error. Set `--caps off` or `--caps on` if you know the original state. For example, US `-` maps to Tajik `ғ` with Caps Lock off and `Ғ` with it on. Unrecognized characters, spaces and raw line endings are preserved. This is not translation, automatic language detection, or a guaranteed lossless codec.

The bundled profile table describes 47 main printable ANSI key positions and four modifier states (base, Shift, Caps Lock, Caps Lock + Shift). It excludes numpad, extra ISO keys, AltGr, dead keys and mobile keyboard variants. References: [Microsoft Tajik keyboard (00000428)](https://learn.microsoft.com/en-us/globalization/keyboards/kbdtajik), [Unicode CLDR Tajik](https://unicode.org/cldr/cldr-aux/charts/37/keyboards/layouts/tg.html), [Russian](https://unicode.org/cldr/cldr-aux/charts/37/keyboards/layouts/ru.html), and [US English](https://unicode.org/cldr/cldr-aux/charts/37/keyboards/layouts/en.html). The shared profile table and JavaScript library are tested locally for parity. The editor offers an explicit, separate browser preview, with custom JSON import and copy, without changing existing editor text. Desktop Chromium verified the separate preview, explicit import and offline shell behavior. This does not certify native Windows hardware key input or physical mobile keyboards.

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

Import files are limited to 64 KiB of UTF-8 JSON. Version 1 requires the exact ordered 47 key IDs and all four named state rows. Each row contains 47 Unicode letter, number, punctuation or symbol code points; combining marks, controls, whitespace and surrogate code points are rejected. Use a unique lowercase ASCII ID (letters, digits and hyphens, starting with a letter, maximum 32 characters). Repeated glyphs are allowed: where possible outputs disagree, the converter preserves the original glyph and reports ambiguity. Invalid data fails before writing converted output. The profile glyph predicate is pinned to Unicode 15.0.0 in Python and JavaScript, rather than depending on the runtime Unicode version. JSON must not repeat a decoded member name, including escaped equivalents; nesting is bounded. This is profile-validation parity, not a claim about every legacy AUTO or Unicode casing operation.

The browser panel uses the same profile parser and converter as the tested JavaScript library. Open **Physical keyboard preview**, stage a local JSON file or paste JSON, then choose **Validate and import** explicitly. The current preview is separate from the main editor; copy is an explicit action, and clearing the panel removes temporary profiles. Imports are in-memory snapshots, not executable code, keyboard hooks, uploaded data, or automatic system settings changes. Native keyboard installation is not provided.


#### Choosing the right keyboard variant

The bundled profiles describe Windows-style US, Russian and Tajik mappings. Do
not assume that a layout with the same language name uses identical key
positions on another system. Select a bundled profile only when it matches
the keyboard variant you used; otherwise define and import a custom profile.

A synthetic Linux XKB comparison using the `evdev` / `pc105` keymap with
the `us(basic)`, `ru(winkeys)` and `tj(basic)` layouts found that the
US and Russian mappings matched the corresponding bundled rows. The
Tajik mapping differed at the Backslash key in the Caps Lock and
Caps Lock + Shift rows: the tested XKB variant produced backslash and
slash, respectively, rather than slash and backslash. For that specific
variant, a custom Tajik profile can preserve the bundled key order and
replace only those two glyphs. Confirm all four state rows for your own
keyboard before using it. This comparison used synthetic XKB states,
not actual hardware input; other XKB variants, options and physical
keyboards can differ.

Historical [Unicode CLDR macOS keyboard charts](https://www.unicode.org/cldr/charts/43/keyboards/layouts/ru.html)
also show differences between Russian keyboard variants. Use Apple's
[Keyboard Viewer](https://support.apple.com/en-euro/guide/mac-help/mchlp1015/mac)
to identify your chosen input source and check its key positions. No
current macOS physical layout or mobile keyboard is certified by the
bundled profiles. The custom format cannot represent arbitrary extra
keys, dead keys or multi-character outputs.

For explicit lossless file conversion, see the [file CLI guide](docs/file-cli-proposed.md). Physical-profile conversion also supports named input/output files, read-only saved-output verification, configuration fingerprints and mapping inspection. See the [physical profile guide](docs/profile-workflows-followon.md) for limits and examples.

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

Follow the [local quick start](#quick-start-local) above.

The basic editor can also be opened directly in a modern browser. The lossless file panel and offline service-worker behavior require a supported served context such as HTTPS or localhost.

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
| 5 | Encode lossless LF-TJ1 text |
| 6 | Decode explicit LF-TJ1 text |
| A | AUTO for Russian/Tajik Cyrillic |
| 0 | Exit |

AUTO does not infer a target layout for Latin or mixed-script input. Select a direction explicitly in those cases.

### Explicit batch conversion

Choose one legacy direction explicitly: `ru_en`, `en_ru`, `tj_en` or `en_tj`.
For document conversion, start with explicit named files (Python on PATH):

```text
python layout_fixer.py --direction ru_en --input-file "source file.txt" --output-file "converted file.txt"
```

The destination must be a **new file** in an existing directory on a filesystem
that supports hard links. Named-file publication does not overwrite an existing
output. On Windows, if an exFAT or FAT32 output is refused, first create the result
under a new name in a private local NTFS directory. This is a destination
requirement, not a blanket restriction on removable-drive inputs. See the
[named-file guide](docs/legacy-file-batch.md) for filesystem and exit-status details.

For redirected UTF-8 pipelines in **Bash / POSIX shells**:

```bash
python3 layout_fixer.py --direction ru_en < source.txt > converted.txt
```

Use a different, new output path: shell redirection may overwrite or truncate
existing files before Python starts and does not provide exclusive publication.
The `<` recipe is not a native PowerShell command; prefer named files there.
Input is limited to 2 MiB of strict UTF-8. Redirected mode emits only converted
bytes to stdout, without prompts, an added newline, trimming, or newline
normalization. Legacy conversion follows its documented mapping and ambiguity
rules; it is not the separate LF-TJ1 lossless codec. A validation failure emits
no result; a redirected write failure may leave partial output and exits
nonzero. Running without arguments still opens the interactive menu. Native
subprocess tests passed on Linux, macOS and Windows Server 2025, with
platform-specific skips listed below; these do not establish tested PowerShell
syntax or physical-drive compatibility.

## Editor workflow

The editor includes preview and apply for a selected range or
last complete word, and immediate transaction-level undo. It does not replace
the whole document automatically. See [selection review](docs/selection-review.md).
The controls need matching HTML and JavaScript and supported browser
selection/segmentation APIs. The tested staged update pins the matching shell;
actual installation and interaction on other devices and browsers remain separate checks.

The editor imports UTF-8 text using strict decoding; malformed
files are rejected without replacing the current draft. Existing legacy
history is not deleted or silently migrated. Opening a different history entry over a nonempty editor requires confirmation; Clear all history preserves the current editor. See [history privacy](docs/history-privacy.md).
The editor also remembers an explicitly selected English, Russian or Tajik interface language in a dedicated local preference when storage is available. This does not enable text history or change its policy. If storage is unavailable, the current tab remains usable.

## Offline and privacy

- Browser conversion runs in the browser; CLI conversion runs locally in Python.
- The project does not upload entered text to a server or call a conversion API.
- Fresh installations start with history Off. Existing valid nonempty legacy history without a saved preference remains visible in tab-only mode; saving new rows on the device requires an explicit choice. Existing valid preferences are preserved. Saved entries are not encrypted by the application.
- Ordinary imported TXT files are read locally and limited to 2 MiB. The separate LF-TJ1 decoder accepts up to 6,291,463 encoded bytes and restores up to 2 MiB; neither panel uploads text.
- Offline repeat visits require successful service-worker cache preparation in a supported browser; merely opening the page does not guarantee that the cache is ready.
- The first visit still needs the files to be available locally or downloaded over a connection.

**Privacy boundary:** browser extensions, device backups and other software on the device are outside this project's control. Confirmed Clear all history preserves current input/output; other open tabs can still retain earlier text until reload or closure. Local storage operations are not atomic across tabs. On a shared device, avoid entering sensitive text that you do not want retained.

## Tests

```bash
python -m unittest discover -s tests -v
node --test tests/*.cjs
```

The Python and Node suites cover explicit mappings, conservative AUTO behavior, the LF-TJ1 codec, profile parsing, selection/undo, local history and the offline shell. Cross-runtime fixtures require Python on PATH. Use Node 22 or newer for the development validation environment.

### Latest integrated and validated runtime source

The following hosted checks apply to the exact P42 source commit
[`8d506b2`](https://github.com/Khayom1/layout-fixer/commit/8d506b24f4bb9ea7aa84811c4aa2fee76864f24d)
in merged [PR #11](https://github.com/Khayom1/layout-fixer/pull/11), tested against
the previous main commit [`f64515d`](https://github.com/Khayom1/layout-fixer/commit/f64515d6b4ab1b1b2b468b9cb197830b60a8fb9b).
The subsequent documentation update left the runtime files unchanged.
The [tested integration checkout](https://github.com/Khayom1/layout-fixer/commit/e76fc13ef9602de3583437df3afae8e03d9214e3)
has Git tree `cee79656a11490dc2446661f0f9f8a2c6ec741ed`, identical to
the candidate's source tree. Its successful checks were:

| Acceptance | Evidence and scope |
|---|---|
| Engine and fixtures | 168/168 Python and 326/326 Node tests passed in [hosted validation](https://github.com/Khayom1/layout-fixer/actions/runs/51988107492). |
| Desktop Chromium 158 | 325 editor and 522 composed-browser logged PASS assertions in [editor acceptance](https://github.com/Khayom1/layout-fixer/actions/runs/51988107514) and [composed browser validation](https://github.com/Khayom1/layout-fixer/actions/runs/51988107500). The fixtures cover selection/undo, history privacy, three languages at 320/360 px, actual 200% editor zoom, separate file/profile panels and staged offline upgrades. |
| Native file and batch CLI | [Filesystem matrix](https://github.com/Khayom1/layout-fixer/actions/runs/51988107511): Ubuntu 110/110 passed; macOS 108 passed, 2 platform-specific skips; Windows 99 passed, 11 platform-specific skips. Skipped cases are not counted as passes. |
| Still to verify | Installed PWA and physical keyboard behavior on actual mobile hardware (including Galaxy A35), screen readers, real IME and OS clipboard integration, Firefox/WebKit, native PowerShell execution and wider filesystem compatibility. |

These results verify that tested source candidate, not a packaged release,
production deployment or physical-device benchmark. Later local changes
require their own exact-head acceptance before integration.

### Previously validated main source

The prior December 26 integration
[`92e9e17`](https://github.com/Khayom1/layout-fixer/commit/92e9e17f3306b5adcb8f9c678934f2cadccb160b)
has the tested source tree `7acc29278bc959f873512da63d8dcf92106a1bc0`
from [`124369e`](https://github.com/Khayom1/layout-fixer/commit/124369edc1ea5ab2bff650951cb01456d1f8c1e3)
and its [integration checkout](https://github.com/Khayom1/layout-fixer/commit/578697a526be556799158de0ace20db0c18d5152).
The predecessor results were 140 Python and 272 Node passes
([engine](https://github.com/Khayom1/layout-fixer/actions/runs/51895167322)),
118 editor and 377 composed-browser logged PASS assertions
([editor](https://github.com/Khayom1/layout-fixer/actions/runs/51895167555),
[composed](https://github.com/Khayom1/layout-fixer/actions/runs/51895167353)),
and native file CLI Ubuntu 82/82, macOS 80 passes + 2 platform-specific skips,
Windows 75 passes + 7 platform-specific skips
([filesystem matrix](https://github.com/Khayom1/layout-fixer/actions/runs/51895167316)).
These are historical predecessor results, not additional P42 test counts.

The browser clipboard adapter was synthetic in the native fixture; it was not an actual OS clipboard test. The desktop browser viewport is not a physical-phone test. These results establish the stated test scope only, not release or comparative superiority. See [browser acceptance](docs/browser-validation.md), [file CLI guide](docs/file-cli-proposed.md), and [performance measurements](docs/performance.md).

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

- Validate installed PWA behavior, physical Android and other browsers, keyboard input methods, assistive technology, and OS clipboard integration.
- Measure startup and conversion latency, memory and energy on specified reference devices.
- Improve conservative suggestions with separate licensed development data and independent evaluation, without automatic application.

Roadmap items are planned improvements, not features currently claimed as implemented.

## License

No license file is currently included. The repository is therefore not yet explicitly licensed for reuse or redistribution. Add a license file after choosing the terms you want to publish under.

<div align="center">

**Built by [Khayom Abdurahmonov](https://github.com/Khayom1)**

[Repository](https://github.com/Khayom1/layout-fixer) · [Issues](https://github.com/Khayom1/layout-fixer/issues)

*Fix the layout. Keep your words.*

</div>
