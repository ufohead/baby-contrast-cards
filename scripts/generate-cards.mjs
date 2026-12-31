// 產生 168 張原創黑白卡 SVG + 網站用的 manifest
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { THEMES } from './lib-cards.mjs';
import { SIZE } from './lib-draw.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'docs');

export const AGE_LABEL = { '0-2': '0-2 個月', '2-4': '2-4 個月', '3-6': '3-6 個月' };

export const ageOf = (i) => (i < 4 ? '0-2' : i < 8 ? '2-4' : '3-6');

export function svgDoc(body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}" role="img">
  <rect width="${SIZE}" height="${SIZE}" fill="#ffffff"/>
  ${body}
</svg>
`;
}

export function buildCards() {
  const cards = [];
  let n = 0;
  for (const theme of THEMES) {
    theme.cards.forEach((card, i) => {
      const id = `${theme.slug}-${String(i + 1).padStart(2, '0')}`;
      const age = AGE_LABEL[card.age] ? card.age : ageOf(i);
      n++;
      cards.push({
        id,
        theme: theme.slug,
        themeLabel: theme.label,
        themeDesc: theme.desc,
        ageNote: theme.ageNote,
        title: `${card.title}卡`,
        motif: card.title,
        desc: `${card.title}高對比黑白圖卡，適合${AGE_LABEL[age]}寶寶短時間觀看，做視覺刺激與注視練習。`,
        age,
        ageLabel: AGE_LABEL[age],
        svg: `cards/${theme.slug}/${id}.svg`,
        png: `cards/${theme.slug}/${id}.png`,
        thumb: `thumbs/${theme.slug}/${id}.png`,
        order: n,
        body: card.draw(),
      });
    });
  }
  return cards;
}

export function buildManifest(cards, generated = new Date().toISOString()) {
  return {
    generated,
    total: cards.length,
    themes: THEMES.map((t) => ({ slug: t.slug, label: t.label, desc: t.desc, ageNote: t.ageNote, count: t.cards.length })),
    cards: cards.map(({ body, ...card }) => card),
  };
}

export function writeSite(outDir = OUT) {
  const cards = buildCards();
  for (const card of cards) {
    const dir = path.join(outDir, 'cards', card.theme);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, `${card.id}.svg`), svgDoc(card.body), 'utf8');
  }
  fs.mkdirSync(path.join(outDir, 'data'), { recursive: true });
  const manifest = buildManifest(cards);
  fs.writeFileSync(path.join(outDir, 'data', 'cards.json'), JSON.stringify(manifest), 'utf8');
  return manifest;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const manifest = writeSite();
  console.log(`✅ 產生 ${manifest.cards.length} 張 SVG → docs/cards/`);
  console.log(`📄 manifest → docs/data/cards.json`);
}
