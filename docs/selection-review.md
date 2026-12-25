# Review a selection or the last word

Layout Fixer can correct a small part of text without converting or replacing the entire document. The new controls are in the editor, not a system-wide keyboard hook.

1. Choose a conversion direction, or use AUTO for a supported Cyrillic selection.
2. Highlight exactly the text you want to correct. Choose **Preview selection**.
   Alternatively, place the caret after a complete word, optionally followed by whitespace, and choose **Preview last word**. This uses Unicode word segmentation and will not guess when the caret is inside a word. For punctuation-heavy keyboard sequences, explicitly select the relevant text instead.
3. Review the before and after text and direction. No source, result, clipboard or history change occurs until **Apply correction**.
4. Apply to replace only that range in the source. The old full-text result is cleared to prevent copying a stale result; the new text remains selected.
5. **Undo correction** restores the immediately preceding source and selection, prior result and its direction, within the same editor transaction. It is not a multi-step browser undo stack. A later input, conversion, mode change, clear, swap, import, paste, history-open, composition start or new preview discards the undo snapshot.

The preview and undo snapshot remain in this tab's memory. Neither preview, apply nor undo writes a history entry or changes saved history; an ordinary subsequent full-text conversion follows the separate history privacy setting. No uploads, clipboard access, or cross-app actions are performed by these controls. Cancel clears the preview without modifying the draft. If the editor or captured selection changes before Apply, the preview is refused.

Review supports documents up to 2,097,152 UTF-16 units and review ranges up to 16,384 UTF-16 units. A selection cannot split a grapheme cluster (including combined letters and emoji). During an active IME composition the conversion shortcut and review actions do not convert unfinished text. AUTO uses the existing detector on the range alone, rather than inferring the language of the entire document. Nothing is automatically replaced.

These controls require a browser with `Intl.Segmenter`, textarea selection APIs, and matching editor markup. Older cached markup and browsers without these capabilities keep the ordinary whole-text workflow. The implementation has passing isolated Node editor-transaction fixtures; physical mobile selection handles, touch input, keyboard focus, screen-reader announcement, IME composition and offline upgrade must still be tested in actual browsers before release.
