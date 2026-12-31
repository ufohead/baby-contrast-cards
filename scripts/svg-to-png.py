#!/usr/bin/env python3
"""把 SVG 轉成 1024px PNG + 320px 縮圖，並產生一張總覽圖方便檢查品質。"""
import json
import os
from concurrent.futures import ThreadPoolExecutor

from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUB = os.path.join(ROOT, "docs")


def load_cards(pub=PUB):
    with open(os.path.join(pub, "data", "cards.json"), encoding="utf-8") as fh:
        return json.load(fh)["cards"]


def render(card, pub=PUB):
    svg_path = os.path.join(pub, card["svg"])
    png_path = os.path.join(pub, card["png"])
    thumb_path = os.path.join(pub, card["thumb"])
    os.makedirs(os.path.dirname(png_path), exist_ok=True)
    os.makedirs(os.path.dirname(thumb_path), exist_ok=True)

    import cairosvg
    cairosvg.svg2png(url=svg_path, write_to=png_path, output_width=1024, output_height=1024,
                     background_color="#ffffff")
    cairosvg.svg2png(url=svg_path, write_to=thumb_path, output_width=320, output_height=320,
                     background_color="#ffffff")
    return card["id"]


def render_all(cards, pub=PUB):
    def _one(card):
        return render(card, pub)

    with ThreadPoolExecutor(max_workers=8) as ex:
        list(ex.map(_one, cards))


def write_contact_sheet(cards, pub=PUB, dest=None):
    dest = dest or os.path.join(ROOT, "contact-sheet.png")
    cols, cell, pad = 12, 150, 8
    themes = []
    for c in cards:
        if c["theme"] not in themes:
            themes.append(c["theme"])
    rows = len(themes)
    sheet = Image.new("RGB", (cols * (cell + pad) + pad, rows * (cell + pad + 26) + pad), "#f4f4f5")
    draw = ImageDraw.Draw(sheet)
    for r, theme in enumerate(themes):
        y = pad + r * (cell + pad + 26)
        draw.text((pad, y), theme, fill="#111")
        subset = [c for c in cards if c["theme"] == theme]
        for i, c in enumerate(subset[:cols]):
            im = Image.open(os.path.join(pub, c["thumb"])).convert("RGB").resize((cell, cell))
            sheet.paste(im, (pad + i * (cell + pad), y + 22))
    sheet.save(dest)
    return dest


def main():
    cards = load_cards()
    render_all(cards)
    sheet = write_contact_sheet(cards)
    print(f"✅ PNG 轉換完成：{len(cards)} 張 1024px + 320px 縮圖")
    print(f"🖼  總覽圖 → {sheet}")


if __name__ == "__main__":
    main()

