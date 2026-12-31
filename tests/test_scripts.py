"""Python 產生腳本可被匯入，且裁切線與 PDF 組頁邏輯可單獨呼叫。"""
import importlib.util
import sys
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]


def load_script(name):
    path = ROOT / "scripts" / name
    spec = importlib.util.spec_from_file_location(name.replace("-", "_").replace(".py", ""), path)
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


def test_scripts_import_without_running_the_pipeline():
    png = load_script("svg-to-png.py")
    downloads = load_script("build-downloads.py")
    assert callable(png.render)
    assert callable(downloads.build_pdf)
    assert callable(downloads.dashed_rect)
    cards = png.load_cards()
    assert len(cards) == 168


def test_dashed_rect_draws_without_error():
    downloads = load_script("build-downloads.py")
    image = Image.new("RGB", (80, 80), "white")
    draw = ImageDraw.Draw(image)
    downloads.dashed_rect(draw, (4, 4, 76, 76), dash=8, gap=4, width=1)
    assert image.getpixel((4, 4)) != (255, 255, 255)


def test_build_pdf_writes_expected_pages(tmp_path):
    downloads = load_script("build-downloads.py")
    png = load_script("svg-to-png.py")
    cards = png.load_cards()[:7]
    out = tmp_path / "sample.pdf"
    downloads.build_pdf(cards, out, cols=2, rows=3, label="測試")
    data = out.read_bytes()
    assert data.startswith(b"%PDF")
    assert out.stat().st_size > 1000
