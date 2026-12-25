# Conversion history and privacy

Layout Fixer processes input and output locally. The history setting controls
whether new successful conversions are recorded:

| Choice | New conversions | Existing saved history |
| --- | --- | --- |
| Off | Not recorded | Hidden but not deleted |
| This tab only | Memory, until the tab closes | Still available locally |
| Save on this device | Browser local storage | Preserved |

New installations start in tab-only mode. Existing valid, nonempty legacy history
keeps the previous saved-history behavior unless the user changes the setting.
The explicit setting is remembered separately from conversion text. Switching
to device storage does not upload or copy earlier tab-only entries to storage.

Use **Clear all history** to delete saved history and the current tab's history
after confirmation. The current source and result remain unchanged. If the
saved-storage operation fails or another tab changes the stored snapshot, the UI
does not report a successful deletion. Other open tabs can still retain earlier
text in memory until they are reloaded or closed. This control does not erase
system backups, clipboard contents or files downloaded by the user.

If the browser prevents saving a preference, new history is not written by that
tab; the interface warns that the setting may not persist for the next visit.
A privacy-setting change in another tab blocks subsequent writes before a
reload or explicit new choice. The browser's local-storage operations are not
an atomic multi-tab transaction, so sequential conflict detection is not a
guarantee against all simultaneous races. Older cached app versions that predate
the feature do not enforce its new setting. Reload other open tabs after an
update or privacy change.

Automated tests exercise the editor handlers using synthetic storage,
conversion and tab fixtures. Native browser and PWA update acceptance is still
required before shipping.
