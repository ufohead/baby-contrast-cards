"""檢查已產生的圖卡、縮圖與下載包是否完整。"""
import json
import re
import struct
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / "docs"
MANIFEST = json.loads((DOCS / "data" / "cards.json").read_text(encoding="utf-8"))


def png_size(path: Path):
    data = path.read_bytes()
    assert data[:8] == b"\x89PNG\r\n\x1a\n", path
    width, height = struct.unpack(">II", data[16:24])
    return width, height


def pdf_page_count(path: Path) -> int:
    data = path.read_bytes()
    assert data.startswith(b"%PDF"), path
    return len(re.findall(rb"/Type\s*/Page(?!s)", data))


def test_manifest_counts():
    assert MANIFEST["total"] == 168
    assert len(MANIFEST["cards"]) == 168
    assert len(MANIFEST["themes"]) == 14
    assert {theme["count"] for theme in MANIFEST["themes"]} == {12}


def test_png_and_thumb_dimensions():
    for card in MANIFEST["cards"]:
        assert png_size(DOCS / card["png"]) == (1024, 1024), card["id"]
        assert png_size(DOCS / card["thumb"]) == (320, 320), card["id"]


def test_theme_archives_contain_png_and_svg():
    by_theme = {}
    for card in MANIFEST["cards"]:
        by_theme.setdefault(card["theme"], []).append(card)
    for slug, items in by_theme.items():
        archive = DOCS / "downloads" / f"{slug}.zip"
        with zipfile.ZipFile(archive) as zf:
            assert zf.testzip() is None
            names = set(zf.namelist())
        for card in items:
            assert f"png/{card['id']}.png" in names
            assert f"svg/{card['id']}.svg" in names
        assert "說明.txt" in names


def test_full_archive_and_pdf_page_counts():
    with zipfile.ZipFile(DOCS / "downloads" / "all-png-svg.zip") as zf:
        assert zf.testzip() is None
        names = set(zf.namelist())
    for card in MANIFEST["cards"]:
        assert f"{card['theme']}/png/{card['id']}.png" in names
        assert f"{card['theme']}/svg/{card['id']}.svg" in names

    assert pdf_page_count(DOCS / "downloads" / "all-A4.pdf") == 28
    for theme in MANIFEST["themes"]:
        assert pdf_page_count(DOCS / "downloads" / f"{theme['slug']}-A4.pdf") == 2
