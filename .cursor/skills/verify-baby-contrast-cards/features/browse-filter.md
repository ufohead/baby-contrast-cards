# Browse and filter

A parent opens the gallery, sees 168 cards, and narrows them by age or theme.

## Sub-features

- `browse-all` shows 168 cards on first load.
- `filter-age` keeps only cards in one age band.
- `filter-theme` keeps the 12 cards of one theme.

## How to get to it (user POV)

- Open the homepage and use the `月齡` and `主題` chips.

## Driving it with control-cards

Preconditions:

- Doctor reports `ok` and the grid has 168 cards.

- **First load.** Launch is enough. `#resultCount` reads `168`.
- **Age filter.** Click `#ageChips [data-age="0-2"]`. `#resultCount` reads `56`.
- **Theme filter.** Reset age to `all`, then click `#themeChips [data-theme="animal"]`. `#resultCount` reads `12`.
- **Proof.** Screenshot the animal theme grid to `/tmp/bcc-verify/evidence/theme-animal.png`.

## Gotchas

- Age chip counts are rendered from `cards.json`. If generation changed age labels, the chip count changes with them.
- Theme chips use the slug, such as `animal`, not the Chinese label.
