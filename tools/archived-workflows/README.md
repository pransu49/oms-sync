# Archived robots (GitHub does not run anything in this folder)

Moved here on 26 Dec 2026 (owner: "cleanup, no functionality breakdown"). Each one was a one-off check or a finished
one-off job; nothing in the tool starts them. Their scripts in `tools/` are kept.

To bring one back: move the `.yml` file back into `.github/workflows/`.

- `dup-clean`, `dup-safe`, `dup-restore` - the 19 Dec 2026 duplicate-listing cleanup (done). Archived so they can never be re-run by mistake.
- `dup-bb`, `dup-diag`, `dup-impact`, `dup-live`, `dup-why` - read-only checks for that cleanup.
- `bbhist-diag` - old Buy Box history doc check (replaced 24 Dec 2026 by the robot's own Buy Box state).
- `profit-diag` - one-off profit vs OMS check (14 Nov 2026).
- `label-date-diag` - one-off ATS label date check (22 Nov 2026).
- `meesho-login-test` - replaced by `meesho-panel.yml` mode `login`.
- `telegram-groups` - one-off "find Telegram group ids".
