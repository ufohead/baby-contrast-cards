# Search cards

Search lets a parent find a card by title, motif, theme, or description, and see an empty state when nothing matches.

## Sub-features

- `search-match` shows only cards whose text contains the query.
- `search-empty` shows the empty message when nothing matches.
- `search-clear` restores the full grid after the query is cleared.

## How to get to it (user POV)

- Type in the search box labeled `搜尋卡片`.

## Driving it with control-cards

Preconditions:

- Doctor reports `ok` and `total` 168.
- The grid starts with 168 cards.

- **Title match.** Search for the panda card. Run `node .cursor/skills/verify-baby-contrast-cards/scripts/control-cards.mjs search --query 熊貓`. Expect `count` `1` and titles `["熊貓卡"]`.
- **Empty state.** Search for a missing name. Run `node .cursor/skills/verify-baby-contrast-cards/scripts/control-cards.mjs search --query 不存在的卡`. Expect `count` `0` and `emptyHidden` false.
- **Clear query.** Search for an empty string. Run `node .cursor/skills/verify-baby-contrast-cards/scripts/control-cards.mjs search --query ""`. Expect `count` `168`.
- **Proof.** Capture the panda result. Run `node .cursor/skills/verify-baby-contrast-cards/scripts/control-cards.mjs screenshot --path /tmp/bcc-verify/evidence/search-panda.png`. The screenshot shows the gallery with one panda card.

## Gotchas

- Search matches title, motif, theme label, and description. A theme word such as `動物` returns every animal card, not one card.
- The result count is `#resultCount`, not the number of images that have finished loading.
- Search waits 160 ms after the last keystroke. Read `#resultCount` only after that pause.
