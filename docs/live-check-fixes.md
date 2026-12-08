# Live check page fixes (found 8 Dec 2026)

Changes the live checks showed are needed. Not built yet. Linked from `docs/remaining-work.md` right after Task 2.

## 1. Admin checkboxes wrap one word per line
Seen on gracengatsby `/admin/settings/security` (50 checkboxes, most affected: "Require two-step sign-in or a passkey for the admin" is 173 px tall).

- Cause: Shine's `.checkbox, .radio` rule (`src/styles/shine/shine.css:678`, width and height `1.125rem`, `flex: none`) also hits the wrapper `<div class="field-type checkbox">` that `src/admin/fields/CheckboxField.tsx:20` renders. The wrapper becomes 18 px wide, so the label text wraps at every word. Same wrapper in `CloudflarePurgeOnPublishField.tsx:24` and `SubscriptionPlanField.tsx:34`.
- Fix (small): in `src/app/(engage)/custom.css` next to the `.field-type.checkbox label` rule add `.field-type.checkbox { width: auto; height: auto; flex: 1 1 auto; }`. Cleaner: scope Shine to `input.checkbox, input.radio`.
- Check after: re-run the wrap scan (labels taller than 1.5 lines) on Security, General, Commerce, Communication, Speed, Data and System, and Features settings at 600 px and 1400 px wide.

## 2. Checkbox as button (option, needs Matt's pick)
For long yes/no lists make each checkbox a toggle button: a pill with the label, pressed state filled with the primary tone, `role="switch"` or `aria-pressed`, whole pill clickable, wraps as a flex row of pills. Options: (a) pill button per checkbox, (b) the existing Shine `.switch` toggle at the row end (already in `shine.css`), (c) keep checkbox, only fix item 1. Recommend (b) for settings pages (clear on/off), (a) for tag-style pick lists.
