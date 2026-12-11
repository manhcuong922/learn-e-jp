"""Chuyển 2 sách ngữ pháp (Word) thành HTML theo từng chương trong public/data/books/.

Chạy:  pip install mammoth && python scripts/convert_docx.py
"""
import html
import json
import re
import sys
from pathlib import Path

import mammoth

sys.stdout.reconfigure(encoding="utf-8")

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "data" / "books"

BOOKS = {
    "jp": ROOT / "doc" / "Ngữ pháp tiếng Nhật toàn tập - N5 đến N3.docx",
    "en": ROOT / "doc" / "Ngữ pháp tiếng Anh toàn tập - IELTS 7.0.docx",
}

STYLE_MAP = """
p[style-name='Title'] => h1.book-title:fresh
p[style-name='Subtitle'] => p.book-subtitle:fresh
p[style-name='Block Text'] => div.note > p:fresh
"""

TAG_RE = re.compile(r"<[^>]+>")
H1_SPLIT = re.compile(r"(?=<h1>)")
H23_RE = re.compile(r"<(h[23])>(.*?)</\1>", re.S)


def text_of(fragment):
    return html.unescape(TAG_RE.sub("", fragment)).strip()


def convert(lang, path):
    with path.open("rb") as f:
        result = mammoth.convert_to_html(f, style_map=STYLE_MAP)
    body = result.value
    title_match = re.search(r'<h1 class="book-title">(.*?)</h1>', body, re.S)
    sub_match = re.search(r'<p class="book-subtitle">(.*?)</p>', body, re.S)
    book_title = text_of(title_match.group(1)) if title_match else path.stem
    book_sub = text_of(sub_match.group(1)) if sub_match else ""

    chunks = [c for c in H1_SPLIT.split(body) if c.startswith("<h1>")]
    out_dir = OUT / lang
    out_dir.mkdir(parents=True, exist_ok=True)
    for old in out_dir.glob("*.html"):
        old.unlink()

    chapters = []
    part = ""
    for chunk in chunks:
        h1_end = chunk.index("</h1>") + len("</h1>")
        title = text_of(chunk[4:h1_end - 5])
        content = chunk[h1_end:].strip()
        upper = title.upper()
        is_part = upper.startswith("PHẦN") or upper == "PHỤ LỤC"
        if is_part:
            part = title
            if not text_of(content):
                continue
            # Phần có đoạn giới thiệu riêng → thành mục "Giới thiệu" trong phần đó
            title = "Giới thiệu phần"

        slug = f"ch-{len(chapters):02d}"
        headings = []

        def add_id(m, slug=slug, headings=headings):
            tag, inner = m.group(1), m.group(2)
            hid = f"{slug}-s{len(headings) + 1}"
            headings.append({"id": hid, "level": int(tag[1]), "text": text_of(inner)})
            return f'<{tag} id="{hid}">{inner}</{tag}>'

        content = H23_RE.sub(add_id, content)
        (out_dir / f"{slug}.html").write_text(content, encoding="utf-8")
        chapters.append({
            "slug": slug,
            "title": title,
            "part": part,
            "headings": headings,
        })

    index = {"lang": lang, "title": book_title, "subtitle": book_sub, "chapters": chapters}
    (out_dir / "index.json").write_text(
        json.dumps(index, ensure_ascii=False, indent=1), encoding="utf-8"
    )
    warnings = [m.message for m in result.messages if m.type == "warning"]
    print(f"{lang}: {book_title} — {len(chapters)} chương, {len(warnings)} cảnh báo")
    for w in sorted(set(warnings))[:5]:
        print("   ", w)


def main():
    for lang, path in BOOKS.items():
        convert(lang, path)


if __name__ == "__main__":
    main()
