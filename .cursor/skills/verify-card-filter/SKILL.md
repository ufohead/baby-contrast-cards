---
name: verify-card-filter
description: Check that card filtering on the real 168-card catalog never returns a card outside the chosen age, theme, or search text.
---

# Verify card filter

Use this when `docs/assets/card-utils.js` or `docs/data/cards.json` changes. The property is: every card the gallery returns matches the active age, theme, and search text, and every matching card is returned. A break shows a parent the wrong cards for the age or theme they chose.

This check runs the real `filterCards` function. It does not model the function separately. No TLA+ checker is required, so `/statechart` does not apply.

## Coverage

- `docs/assets/card-utils.js`: `cardMatches`, `filterCards`
- `docs/data/cards.json`: the catalog those functions filter
- Last confirmed commit: `bc0acd06d129cbfa5ec1f83a43ab651200de4fbc`

If either covered file changed after that commit, rerun the check and move the commit forward only after the check still describes the code.

## Run

```bash
node .cursor/skills/verify-card-filter/scripts/check-filter.mjs
```

A pass prints `failures: 0`, `cards: 168`, and age counts of 56. The run covers every combination of ages `all`, `0-2`, `2-4`, `3-6`, every theme slug plus `all`, and the queries empty, `熊貓`, `動物`, `長頸鹿`, `不存在的卡`, and ` 熊貓 `.

## Bounds

- The catalog is the committed `cards.json`, not a generated fixture.
- Queries are the six strings above, not every possible string.
- The check does not cover print selection, ZIP building, or drawing.

## If it fails

Read the first failure object. It names the age, theme, query, and card ids. A modeling error is a checker bug. A real bug is `filterCards` returning a card whose age, theme, or text does not match, or omitting a card that does. Do not weaken the expected filter to make the check pass.

## Prove the check can fail

Temporarily make `cardMatches` ignore age, rerun the command, and confirm it exits nonzero. Restore the file and confirm the check passes again.
