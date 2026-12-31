import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { THEMES } from '../scripts/lib-cards.mjs';
import { buildCards, buildManifest, svgDoc, ageOf } from '../scripts/generate-cards.mjs';

const AGES = new Set(['0-2', '2-4', '3-6']);

describe('lib-cards definitions', () => {
  it('defines exactly 14 themes and 168 cards', () => {
    assert.equal(THEMES.length, 14);
    const total = THEMES.reduce((sum, theme) => sum + theme.cards.length, 0);
    assert.equal(total, 168);
    for (const theme of THEMES) {
      assert.equal(theme.cards.length, 12, theme.slug);
      assert.match(theme.slug, /^[a-z]+$/);
      assert.ok(theme.label);
      assert.ok(theme.desc);
    }
  });

  it('uses unique theme slugs and unique card ids', () => {
    const slugs = THEMES.map((t) => t.slug);
    assert.equal(new Set(slugs).size, slugs.length);
    const cards = buildCards();
    const ids = cards.map((c) => c.id);
    assert.equal(new Set(ids).size, 168);
    assert.equal(cards.length, 168);
  });

  it('assigns a valid age band to every card', () => {
    const cards = buildCards();
    for (const card of cards) {
      assert.ok(AGES.has(card.age), card.id);
      assert.ok(card.ageLabel.includes('個月'));
    }
    assert.equal(ageOf(0), '0-2');
    assert.equal(ageOf(3), '0-2');
    assert.equal(ageOf(4), '2-4');
    assert.equal(ageOf(7), '2-4');
    assert.equal(ageOf(8), '3-6');
    assert.equal(ageOf(11), '3-6');
    const counts = { '0-2': 0, '2-4': 0, '3-6': 0 };
    for (const card of cards) counts[card.age]++;
    assert.deepEqual(counts, { '0-2': 56, '2-4': 56, '3-6': 56 });
  });

  it('draws every card as SVG without NaN or empty bodies', () => {
    for (const theme of THEMES) {
      theme.cards.forEach((card, i) => {
        const body = card.draw();
        assert.equal(typeof body, 'string', `${theme.slug}-${i + 1}`);
        assert.ok(body.includes('<'), `${theme.slug}-${i + 1} empty`);
        assert.doesNotMatch(body, /NaN|undefined/);
        const doc = svgDoc(body);
        assert.match(doc, /<svg[\s\S]*<\/svg>/);
        assert.match(doc, /viewBox="0 0 1024 1024"/);
      });
    }
  });

  it('keeps numbered count cards equal to their titles and separated', () => {
    const count = THEMES.find((t) => t.slug === 'count');
    const expected = {
      '1 點': 1, '2 點': 2, '3 點': 3, '4 點': 4, '5 點': 5, '6 點': 6,
      '7 點': 7, '8 點': 8, '9 點': 9, '10 點': 10, '11 點': 11, '12 點': 12,
    };
    assert.deepEqual(count.cards.map((card) => card.title), Object.keys(expected));
    for (const card of count.cards) {
      const body = card.draw();
      const circles = [...body.matchAll(/<circle cx="([^"]+)" cy="([^"]+)" r="([^"]+)"/g)]
        .map((m) => ({ x: Number(m[1]), y: Number(m[2]), r: Number(m[3]) }));
      assert.equal(circles.length, expected[card.title], card.title);
      for (let i = 0; i < circles.length; i++) {
        for (let j = i + 1; j < circles.length; j++) {
          const dx = circles[i].x - circles[j].x;
          const dy = circles[i].y - circles[j].y;
          const dist = Math.hypot(dx, dy);
          assert.ok(dist + 1e-6 >= circles[i].r + circles[j].r, `${card.title} dots overlap`);
        }
      }
    }
  });

  it('redraws the animal theme as common animals without farm or ocean duplicates', () => {
    const animal = THEMES.find((theme) => theme.slug === 'animal');
    const farm = new Set(THEMES.find((theme) => theme.slug === 'farm').cards.map((card) => card.title));
    const ocean = new Set(THEMES.find((theme) => theme.slug === 'ocean').cards.map((card) => card.title));
    assert.deepEqual(animal.cards.map((card) => card.title), [
      '熊貓', '小貓', '小狗', '兔子', '小熊', '獅子',
      '大象', '老虎', '長頸鹿', '斑馬', '猴子', '貓頭鷹',
    ]);
    for (const card of animal.cards) {
      if (card.title !== '貓頭鷹') assert.equal(farm.has(card.title), false, card.title);
      assert.equal(ocean.has(card.title), false, card.title);
      assert.ok(['0-2', '2-4', '3-6'].includes(card.age), card.title);
    }
    const ages = { '0-2': 0, '2-4': 0, '3-6': 0 };
    for (const card of animal.cards) ages[card.age]++;
    assert.deepEqual(ages, { '0-2': 4, '2-4': 4, '3-6': 4 });
  });

  it('builds a manifest whose card records match the definitions', () => {
    const cards = buildCards();
    const manifest = buildManifest(cards, '2026-01-01T00:00:00.000Z');
    assert.equal(manifest.total, 168);
    assert.equal(manifest.themes.length, 14);
    assert.equal(manifest.cards.length, 168);
    assert.equal(manifest.cards[0].id, 'geometric-01');
    assert.equal(manifest.cards.at(-1).id, 'body-12');
    assert.equal(manifest.cards[0].title, '大圓點卡');
    const countCards = manifest.cards.filter((card) => card.theme === 'count');
    assert.deepEqual(countCards.map((card) => card.id), [
      'count-01', 'count-02', 'count-03', 'count-04', 'count-05', 'count-06',
      'count-07', 'count-08', 'count-09', 'count-10', 'count-11', 'count-12',
    ]);
    assert.deepEqual(countCards.map((card) => card.motif), [
      '1 點', '2 點', '3 點', '4 點', '5 點', '6 點',
      '7 點', '8 點', '9 點', '10 點', '11 點', '12 點',
    ]);
  });
});
