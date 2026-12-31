# View a card

A parent opens a card, reads its title, and moves to the next card.

## Sub-features

- `view-open` opens the large viewer from a card image.
- `view-next` moves to the next filtered card.
- `view-close` closes the viewer with Escape.

## How to get to it (user POV)

- Click a card image, then use the next button or the right arrow.

## Driving it with control-cards

Preconditions:

- The grid is showing the unfiltered 168 cards.

- **Open.** Click the first card image. `#viewer` is visible and `#viewerTitle` reads `大圓點卡`.
- **Next.** Press ArrowRight. `#viewerTitle` reads `靶心卡`.
- **Close.** Press Escape. `#viewer` is hidden.
- **Proof.** Screenshot the open viewer to `/tmp/bcc-verify/evidence/viewer.png`.

## Gotchas

- The download buttons on a card must not open the viewer.
- Next wraps within the current filtered list, not the full catalog.
