# Baby contrast cards verification map

Read this index before driving the site, then use the matching feature file.

## Baseline preconditions

- Launch with `control-cards.mjs launch --port 8777`.
- Run `control-cards.mjs doctor` and require `total` 168.
- Never drive an instance that this verification run did not start.
- The catalog is `docs/data/cards.json`. Animal card titles currently include `熊貓卡` and `長頸鹿卡`.

## Driving conventions

- Start from the launched homepage unless a feature says otherwise.
- Prefer the ids and aria labels named in each feature file.
- Keep proof under `/tmp/bcc-verify/evidence/`.
- Cleanup must not delete that evidence directory.

## Proof and skip reporting

- Capture the user action and the resulting count or title, plus a screenshot.
- Report an unreachable path with the command and the unmet precondition.
- Do not treat a different feature as proof of the one you skipped.

## Feature entry contract

Each feature file uses `Sub-features`, `How to get to it (user POV)`, `Driving it with control-cards`, and `Gotchas`.

## Features

- [Browse and filter](./browse-filter.md) covers the 168-card grid, age chips, and theme chips.
- [Search cards](./search-cards.md) covers matching, empty, and cleared search.
- [View a card](./view-card.md) covers opening the viewer and moving to the next card.
- [Select for print](./print-select.md) covers adding a card to the print list.
