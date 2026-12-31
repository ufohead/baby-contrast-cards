# Select for print

A parent adds a card to the print list and sees the selection bar.

## Sub-features

- `print-add` adds one card and shows the print bar.
- `print-clear` clears the selection and hides the bar.

## How to get to it (user POV)

- Click `+ 列印` on a card, then `清除選取`.

## Driving it with control-cards

Preconditions:

- `localStorage` key `bcc.selected` is empty for this Chrome profile. A fresh launch profile starts empty.

- **Add.** Click the first card's `+ 列印` button. `#printBar` is visible and `#selCount` reads `1`.
- **Clear.** Click `#clearSel`. `#printBar` is hidden.
- **Proof.** Screenshot the visible print bar before clearing, saved to `/tmp/bcc-verify/evidence/print-bar.png`.

## Gotchas

- Selection is stored in `localStorage`. Reusing a Chrome profile can start with cards already selected.
- Opening print layout is a separate dialog, `#printModal`.
