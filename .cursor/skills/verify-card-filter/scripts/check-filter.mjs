#!/usr/bin/env node
/* Check filterCards against the real catalog for every age, theme, and query pair. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const { filterCards, cardMatches } = await import(pathToFileURL(path.join(ROOT, 'docs/assets/card-utils.js')));
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/data/cards.json'), 'utf8'));
const cards = manifest.cards;
const ages = ['all', '0-2', '2-4', '3-6'];
const themes = ['all', ...manifest.themes.map((theme) => theme.slug)];
const queries = ['', '熊貓', '動物', '長頸鹿', '不存在的卡', ' 熊貓 '];

const failures = [];
for (const age of ages) {
  for (const theme of themes) {
    for (const q of queries) {
      const state = { age, theme, q };
      const got = filterCards(cards, state);
      const expected = cards.filter((card) => {
        if (age !== 'all' && card.age !== age) return false;
        if (theme !== 'all' && card.theme !== theme) return false;
        const needle = q.trim().toLowerCase();
        if (!needle) return true;
        const hay = `${card.title} ${card.motif} ${card.themeLabel} ${card.desc}`.toLowerCase();
        return hay.includes(needle);
      });
      if (got.length !== expected.length || got.some((card, i) => card.id !== expected[i].id)) {
        failures.push({ age, theme, q, got: got.map((card) => card.id), expected: expected.map((card) => card.id) });
      }
      for (const card of got) {
        if (!cardMatches(card, state)) failures.push({ age, theme, q, id: card.id, reason: 'returned card does not match' });
      }
    }
  }
}

const ageCounts = { '0-2': 0, '2-4': 0, '3-6': 0 };
for (const card of cards) ageCounts[card.age] = (ageCounts[card.age] || 0) + 1;

const report = {
  cards: cards.length,
  combinations: ages.length * themes.length * queries.length,
  ageCounts,
  failures: failures.length,
};
console.log(JSON.stringify(report));
if (cards.length !== 168 || failures.length || ageCounts['0-2'] !== 56 || ageCounts['2-4'] !== 56 || ageCounts['3-6'] !== 56) {
  if (failures[0]) console.error(JSON.stringify(failures[0]));
  process.exit(1);
}
