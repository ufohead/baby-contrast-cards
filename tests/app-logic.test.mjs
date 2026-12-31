import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import {
  escapeHtml, cardMatches, filterCards, parseSelected, crc32, buildZip,
} from '../docs/assets/card-utils.js';

const cards = [
  { id: 'geometric-01', title: '大圓點卡', motif: '大圓點', theme: 'geometric', themeLabel: '幾何圖形', desc: '大圓點高對比', age: '0-2' },
  { id: 'animal-01', title: '熊貓卡', motif: '熊貓', theme: 'animal', themeLabel: '動物輪廓', desc: '熊貓高對比', age: '0-2' },
  { id: 'animal-05', title: '企鵝卡', motif: '企鵝', theme: 'animal', themeLabel: '動物輪廓', desc: '企鵝高對比', age: '2-4' },
  { id: 'count-05', title: '5 點卡', motif: '5 點', theme: 'count', themeLabel: '數量點數', desc: '5 點高對比', age: '2-4' },
];

describe('filter and search', () => {
  it('returns every card when filters are open', () => {
    assert.equal(filterCards(cards, { age: 'all', theme: 'all', q: '' }).length, 4);
  });

  it('filters by age and theme together', () => {
    const got = filterCards(cards, { age: '0-2', theme: 'animal', q: '' });
    assert.deepEqual(got.map((c) => c.id), ['animal-01']);
  });

  it('searches title, motif, theme label, and description', () => {
    assert.deepEqual(filterCards(cards, { age: 'all', theme: 'all', q: '熊貓' }).map((c) => c.id), ['animal-01']);
    assert.deepEqual(filterCards(cards, { age: 'all', theme: 'all', q: '動物' }).map((c) => c.id), ['animal-01', 'animal-05']);
    assert.deepEqual(filterCards(cards, { age: 'all', theme: 'all', q: '5 點' }).map((c) => c.id), ['count-05']);
    assert.equal(filterCards(cards, { age: 'all', theme: 'all', q: '不存在' }).length, 0);
  });

  it('treats blank search as no query and ignores surrounding space', () => {
    assert.equal(cardMatches(cards[0], { age: 'all', theme: 'all', q: '   ' }), true);
    assert.equal(cardMatches(cards[1], { age: 'all', theme: 'all', q: ' 熊貓 ' }), true);
  });

  it('does not match a card from another age band', () => {
    assert.equal(cardMatches(cards[2], { age: '0-2', theme: 'all', q: '' }), false);
  });
});

describe('selection storage and HTML escaping', () => {
  it('parses a stored id list and ignores corrupt values', () => {
    assert.deepEqual(parseSelected('["animal-01","count-05"]'), ['animal-01', 'count-05']);
    assert.deepEqual(parseSelected('not-json'), []);
    assert.deepEqual(parseSelected('{"a":1}'), []);
    assert.deepEqual(parseSelected(null), []);
  });

  it('escapes markup before it can be interpolated into HTML', () => {
    assert.equal(escapeHtml(`<img src=x onerror=alert(1)>`), '&lt;img src=x onerror=alert(1)&gt;');
    assert.equal(escapeHtml(`"&'`), '&quot;&amp;&#39;');
  });
});

describe('in-browser ZIP builder', () => {
  it('computes the standard CRC-32 of 123456789', () => {
    const data = new TextEncoder().encode('123456789');
    assert.equal(crc32(data), 0xcbf43926);
  });

  it('writes a ZIP that Python can open and read back', () => {
    const payload = new TextEncoder().encode('hello cards');
    const zip = buildZip([
      { name: 'geometric/png/geometric-01.txt', data: payload },
      { name: '說明.txt', data: new TextEncoder().encode('免費') },
    ]);
    assert.equal(zip[0], 0x50);
    assert.equal(zip[1], 0x4b);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bcc-zip-'));
    const zipPath = path.join(dir, 'out.zip');
    fs.writeFileSync(zipPath, zip);
    const report = execFileSync('python3', ['-c', `
import zipfile, sys
z = zipfile.ZipFile(sys.argv[1])
assert z.testzip() is None
names = z.namelist()
assert names == ['geometric/png/geometric-01.txt', '說明.txt'], names
assert z.read('geometric/png/geometric-01.txt') == b'hello cards'
assert z.read('說明.txt').decode('utf-8') == '免費'
print('ok')
`, zipPath], { encoding: 'utf8' });
    assert.match(report, /ok/);
  });
});
