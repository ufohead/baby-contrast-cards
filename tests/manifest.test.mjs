import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { THEMES } from '../scripts/lib-cards.mjs';
import { buildCards, svgDoc } from '../scripts/generate-cards.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DOCS = path.join(ROOT, 'docs');
const manifest = JSON.parse(fs.readFileSync(path.join(DOCS, 'data', 'cards.json'), 'utf8'));

describe('cards.json and generated files', () => {
  it('matches the card definitions', () => {
    const expected = buildCards();
    assert.equal(manifest.total, 168);
    assert.equal(manifest.cards.length, 168);
    assert.equal(manifest.themes.length, 14);
    assert.deepEqual(
      manifest.themes.map((t) => t.slug),
      THEMES.map((t) => t.slug),
    );
    for (let i = 0; i < expected.length; i++) {
      const got = manifest.cards[i];
      const want = expected[i];
      for (const key of ['id', 'theme', 'themeLabel', 'title', 'motif', 'age', 'ageLabel', 'svg', 'png', 'thumb', 'order']) {
        assert.equal(got[key], want[key], `${want.id} ${key}`);
      }
    }
  });

  it('references SVG, PNG, and thumb files that exist', () => {
    for (const card of manifest.cards) {
      for (const key of ['svg', 'png', 'thumb']) {
        const file = path.join(DOCS, card[key]);
        assert.ok(fs.existsSync(file), `missing ${card[key]}`);
        assert.ok(fs.statSync(file).size > 0, `empty ${card[key]}`);
      }
    }
  });

  it('keeps committed SVG files in sync with the generators', () => {
    for (const card of buildCards()) {
      const committed = fs.readFileSync(path.join(DOCS, card.svg), 'utf8');
      assert.equal(committed, svgDoc(card.body), card.id);
    }
  });

  it('provides a theme ZIP, theme PDF, and the site-wide downloads', () => {
    for (const theme of manifest.themes) {
      for (const name of [`${theme.slug}.zip`, `${theme.slug}-A4.pdf`]) {
        const file = path.join(DOCS, 'downloads', name);
        assert.ok(fs.existsSync(file), `missing downloads/${name}`);
        assert.ok(fs.statSync(file).size > 1000, `too small downloads/${name}`);
      }
    }
    for (const name of ['all-png-svg.zip', 'all-A4.pdf']) {
      const file = path.join(DOCS, 'downloads', name);
      assert.ok(fs.existsSync(file), `missing downloads/${name}`);
    }
  });
});
