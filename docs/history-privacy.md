# Conversion history and privacy

Layout Fixer processes input and output locally. The history setting controls
whether new successful conversions are recorded:

| Choice | New conversions | Existing saved history |
| --- | --- | --- |
| Off | Not recorded | Hidden but not deleted |
| This tab only | Memory, until the tab closes | Still available locally |
| Save on this device | Browser local storage | Preserved |

New installations start with history Off. Existing valid, nonempty legacy history
without a saved preference remains visible in tab-only mode; device storage for
new entries requires an explicit valid setting. An invalid stored preference
defaults to Off. No stored row is deleted by
this choice.
The explicit setting is remembered separately from conversion text. Switching
to device storage does not upload or copy earlier tab-only entries to storage.

Opening a different saved conversion while the current editor contains text now requires explicit confirmation. The row and editor state are checked again before replacement; canceling, an observed history or privacy change, or new input preserves the current editor. Opening a valid entry into an empty editor does not need the replacement prompt. No additional history row is created.

Use **Clear all history** to delete saved history and the current tab's history
after confirmation. The current source and result remain unchanged. The
current page, history snapshot and privacy choice must still match the
confirmation; a nested clear, observed preference change (including a change
back), page restoration or unavailable dialog cannot reuse an old approval. If the
saved-storage operation fails or another tab changes the stored snapshot, the UI
does not report a successful deletion. Other open tabs can still retain earlier
text in memory until they are reloaded or closed. This control does not erase
system backups, clipboard contents or files downloaded by the user.

If the browser prevents saving a preference, new history is not written by that
tab; the interface warns that the setting may not persist for the next visit.
A privacy-setting change in another tab blocks subsequent writes before a
reload or explicit new choice; an observed Off event remains restrictive even
if the preference value has already changed back. Denied preference reads hide
local rows and pause saved-history operations; previously rendered controls
recheck the current preference and saved snapshot. Hiding rows is not deletion. The browser's local-storage operations are not
an atomic multi-tab transaction, so sequential conflict detection is not a
guarantee against all simultaneous races. Older cached app versions that predate
the feature do not enforce its new setting. Reload other open tabs after an
update or privacy change.

Automated tests exercise editor handlers using synthetic storage, conversion and tab fixtures. The December 26 merged source passed [desktop Chromium editor validation](https://github.com/Khayom1/layout-fixer/actions/runs/51895167555) and [composed browser validation](https://github.com/Khayom1/layout-fixer/actions/runs/51895167353). Physical-device, system clipboard and real-world multi-tab race behavior remain separate acceptance scopes.
