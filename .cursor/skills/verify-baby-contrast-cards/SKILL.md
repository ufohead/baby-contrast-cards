---
name: verify-baby-contrast-cards
description: Drive the baby contrast cards website the way a parent does, and capture proof of browsing, search, viewing, and print selection.
---

# Verify baby contrast cards

Use this when a change touches the card gallery, filters, search, viewer, print selection, or downloads. The site is static files under `docs/`. There is no login and no database.

## Launch

From the repo root:

```bash
node .cursor/skills/verify-baby-contrast-cards/scripts/control-cards.mjs launch --port 8777
```

Ready means `docs/data/cards.json` is served and the grid shows 168 cards. The helper records its own server and Chrome PIDs in `/tmp/bcc-verify/state.json`. Do not drive a server you did not start. Two runs cannot share port 8777; pick another `--port` and set `BCC_VERIFY_STATE` to a separate state file.

Teardown is the Cleanup section.

## Doctor

```bash
node .cursor/skills/verify-baby-contrast-cards/scripts/control-cards.mjs doctor
```

Require `"ok": true`, `"total": 168`, and PIDs that are still alive. If doctor fails, do not continue.

## Drive

Helper: `node .cursor/skills/verify-baby-contrast-cards/scripts/control-cards.mjs`

- Search: `search --query 熊貓`
- Screenshot: `screenshot --path /tmp/bcc-verify/evidence/search.png`

Stable handles: `#search` (`aria-label="搜尋卡片"`), `#ageChips [data-age]`, `#themeChips [data-theme="animal"]`, `#grid .card`, `#resultCount`, `#viewer`, `#viewerTitle`.

Read `features/README.md` before driving, then follow the matching feature file.

## Evidence

Write proof under `/tmp/bcc-verify/evidence/`. A proof includes the action and the resulting state: result count, visible card titles, and a screenshot that shows the gallery. Search proof must show the query result, not only the homepage. Do not use internal setters beyond the same `input` event the page listens for.

## Cleanup

```bash
node .cursor/skills/verify-baby-contrast-cards/scripts/control-cards.mjs cleanup
```

This kills only the PIDs recorded at launch and removes the Chrome profile and state file. It leaves `/tmp/bcc-verify/evidence/` in place.

## Helpers

`scripts/control-cards.mjs` is the harness. Invoke it with `node` as shown above.
