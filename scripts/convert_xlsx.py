"""Chuyển file Excel trong doc/ thành JSON tĩnh trong public/data/.

Chạy:  python scripts/convert_xlsx.py
"""
import json
import re
import sys
from pathlib import Path

import openpyxl

sys.path.insert(0, str(Path(__file__).resolve().parent))
from english_vocab import build_english  # noqa: E402
from romaji import to_romaji  # noqa: E402

sys.stdout.reconfigure(encoding="utf-8")

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "doc" / "Bộ dữ liệu học tiếng Nhật Anh Việt - N5 đến N2.xlsx"
OUT = ROOT / "public" / "data"


def clean(v):
    if v is None:
        return ""
    s = str(v).strip()
    return "" if s in ("—", "-") else s


def read_sheet(wb, name):
    rows = list(wb[name].iter_rows(values_only=True))
    header = [clean(h) for h in rows[0]]
    out = []
    for r in rows[1:]:
        if not any(c not in (None, "") for c in r):
            continue
        out.append({header[i]: r[i] for i in range(len(header)) if header[i]})
    return header, out


def pick(row, *names):
    for n in names:
        if n in row and row[n] not in (None, ""):
            return clean(row[n])
    return ""


def write(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"  -> {path.relative_to(ROOT)} ({len(data)} mục)")


def convert_vocab(wb):
    _, rows = read_sheet(wb, "Từ vựng JP")
    by_level = {}
    for r in rows:
        stt = int(r["STT"])
        item = {
            "id": f"v-{stt:04d}",
            "level": pick(r, "Cấp"),
            "topic": pick(r, "Chủ đề"),
            "word": pick(r, "Từ (Kanji)"),
            "reading": pick(r, "Cách đọc"),
            "romaji": to_romaji(pick(r, "Cách đọc")),
            "pos": pick(r, "Loại từ"),
            "hanViet": pick(r, "Âm Hán Việt"),
            "vi": pick(r, "Nghĩa tiếng Việt"),
            "en": pick(r, "Tiếng Anh"),
            "ipa": pick(r, "IPA"),
            "collocation": pick(r, "Collocation / Đồng nghĩa (IELTS)"),
            "exJp": pick(r, "Ví dụ (JP)"),
            "exVi": pick(r, "Ví dụ (VN)"),
            "exEn": pick(r, "Ví dụ (EN)"),
        }
        by_level.setdefault(item["level"], []).append(item)
    for level, items in by_level.items():
        write(OUT / "vocab" / f"{level.lower()}.json", items)
    return by_level


EXAMPLE_RE = re.compile(r"^(.+?)（(.+?)）\s*(.*)$")


def parse_kanji_examples(s):
    out = []
    for part in clean(s).split("；"):
        part = part.strip()
        if not part:
            continue
        m = EXAMPLE_RE.match(part)
        if m:
            out.append({"word": m.group(1), "reading": m.group(2), "romaji": to_romaji(m.group(2)), "vi": m.group(3)})
        else:
            out.append({"word": part, "reading": "", "romaji": "", "vi": ""})
    return out


def convert_kanji(wb):
    _, rows = read_sheet(wb, "Kanji")
    items = []
    for r in rows:
        k = pick(r, "Kanji")
        items.append({
            "id": f"k-{ord(k[0]):x}",
            "level": pick(r, "Cấp xuất hiện đầu tiên"),
            "kanji": k,
            "on": pick(r, "On'yomi"),
            "kun": pick(r, "Kun'yomi"),
            "onRomaji": to_romaji(pick(r, "On'yomi")).upper(),
            "kunRomaji": to_romaji(pick(r, "Kun'yomi")),
            "hanViet": pick(r, "Hán Việt"),
            "vi": pick(r, "Nghĩa tiếng Việt"),
            "en": pick(r, "Nghĩa tiếng Anh"),
            "examples": parse_kanji_examples(r.get("Từ ví dụ (từ kho từ vựng)")),
        })
    write(OUT / "kanji.json", items)
    return len(items)


def convert_grammar(wb):
    _, rows = read_sheet(wb, "Ngữ pháp JP")
    items = []
    for r in rows:
        stt = int(r["STT"])
        items.append({
            "id": f"g-{stt:03d}",
            "level": pick(r, "Cấp"),
            "chapter": pick(r, "Chương"),
            "pattern": pick(r, "Mẫu ngữ pháp"),
            "structure": pick(r, "Cấu trúc"),
            "exJp": pick(r, "Ví dụ (JP)"),
            "exVi": pick(r, "Ví dụ (VN)"),
            "exEn": pick(r, "Ví dụ (EN)"),
            "enLink": pick(r, "Liên hệ ngữ pháp tiếng Anh"),
        })
    write(OUT / "grammar-jp.json", items)
    return len(items)


def convert_ielts(wb):
    header, rows = read_sheet(wb, "IELTS Anh-Nhật")
    print("  cột IELTS:", header)
    items = []
    for r in rows:
        stt = int(r["STT"])
        items.append({
            "id": f"i-{stt:03d}",
            "level": "IELTS",
            "topic": pick(r, "Chủ đề"),
            "word": pick(r, "Từ / cụm từ"),
            "pos": pick(r, "Loại từ"),
            "ipa": pick(r, "IPA"),
            "vi": pick(r, "Nghĩa tiếng Việt"),
            "jp": pick(r, "Tiếng Nhật"),
            "jpReading": pick(r, "Cách đọc (JP)"),
            "jpRomaji": to_romaji(pick(r, "Cách đọc (JP)")),
            "collocation": pick(r, "Collocation / Đồng nghĩa"),
            "exEn": pick(r, "Ví dụ (EN)"),
            "exVi": pick(r, "Ví dụ (VN)"),
            "exJp": pick(r, "Ví dụ (JP)"),
            "band": pick(r, "Band", "Band gợi ý"),
            "senses": "",
        })
    write(OUT / "ielts.json", items)
    return items


def main():
    print("Đọc", SRC.name)
    wb = openpyxl.load_workbook(SRC, read_only=True, data_only=True)
    vocab_by_level = convert_vocab(wb)
    ielts = convert_ielts(wb)
    vocab_all = [v for items in vocab_by_level.values() for v in items]
    english = build_english(vocab_all, {w["word"].lower() for w in ielts})
    write(OUT / "english.json", english)
    english_levels = {}
    for e in english:
        english_levels[e["level"]] = english_levels.get(e["level"], 0) + 1
    summary = {
        "vocab": {k: len(v) for k, v in vocab_by_level.items()},
        "kanji": convert_kanji(wb),
        "grammarJp": convert_grammar(wb),
        "ielts": len(ielts),
        "english": english_levels,
    }
    write(OUT / "summary.json", summary)
    print(json.dumps(summary, ensure_ascii=False))


if __name__ == "__main__":
    main()
