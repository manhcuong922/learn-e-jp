"""Sinh khối cụm từ (phrases.json) và bài đọc hiểu (readings.json).

Nguồn:
- Sách ngữ pháp EN (đã chuyển HTML): Phụ lục A (bất quy tắc), B (động từ + V-ing / to V), C (cụm động từ), D (cấu trúc học thuật)
- Sách ngữ pháp JP: Chương 21 (cụm trợ từ phức)
- content/phrases_extra.tsv, content/phrasal_doc_extra.tsv: nội dung bổ sung
- content/readings*.json: bài đọc bổ sung (kèm nhãn ngữ pháp)

Chạy (sau convert_xlsx.py và convert_docx.py):  python scripts/convert_extra.py
"""
import csv
import hashlib
import html
import json
import re
import sys
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")
sys.path.insert(0, str(Path(__file__).resolve().parent))
from romaji import to_romaji  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
BOOKS = ROOT / "public" / "data" / "books"
CONTENT = ROOT / "content"
OUT = ROOT / "public" / "data"

DOC = "tài liệu"
EXTRA = "bổ sung"
EN_PATTERNS = {"B.1": "+ V-ing", "B.2": "+ to V", "B.3": "+ O + to V", "B.4": "+ O + V1"}
OPTIONS_PER_QUESTION = 4
# Miền chuyên ngành (khớp DOMAINS trong src/lib/collections.ts)
READING_DOMAINS = {"biz", "tech", "med", "env", "law", "edu", "travel", "culture", "research"}


def phrase_id(group, phrase):
    """Mã ổn định theo nội dung: thêm cụm mới không làm đổi mã cũ (giữ tiến độ học)."""
    return "p-" + hashlib.sha1(f"{group}|{phrase}".encode("utf-8")).hexdigest()[:10]


def text_of(fragment):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", fragment))).strip()


def find_book_chapter(lang, title_prefix):
    index = json.loads((BOOKS / lang / "index.json").read_text(encoding="utf-8"))
    for ch in index["chapters"]:
        if ch["title"].startswith(title_prefix):
            return (BOOKS / lang / f"{ch['slug']}.html").read_text(encoding="utf-8")
    raise SystemExit(f"Không tìm thấy chương '{title_prefix}' trong sách {lang}")


def table_rows(chapter_html):
    rows = []
    for tr in re.findall(r"<tr>(.*?)</tr>", chapter_html, re.S):
        rows.append([text_of(c) for c in re.findall(r"<t[hd]>(.*?)</t[hd]>", tr, re.S)])
    return rows


def read_tsv(path):
    with path.open(encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f, delimiter="\t"))


def item(group, lang, phrase, *, vi="", jp="", en="", note="", exEn="", exVi="", exJp="", reading="", source=DOC):
    return {
        "id": phrase_id(group, phrase), "lang": lang, "group": group, "phrase": phrase,
        "reading": reading, "romaji": to_romaji(reading) if reading else "",
        "vi": vi, "jp": jp, "en": en, "note": note, "exEn": exEn, "exVi": exVi, "exJp": exJp, "source": source,
    }


# ---------- Phụ lục EN ----------

def phrasal_from_doc():
    extra = {r["phrase"]: r for r in read_tsv(CONTENT / "phrasal_doc_extra.tsv")}
    out = []
    for row in table_rows(find_book_chapter("en", "Phụ lục C"))[1:]:
        phrase, vi, formal = (row + ["", "", ""])[:3]
        e = extra.get(phrase, {})
        out.append(item("phrasal", "en", phrase, vi=vi, jp=e.get("jp", ""), note=f"Trang trọng: {formal}" if formal else "",
                        exEn=e.get("exEn", ""), exVi=e.get("exVi", "")))
    return out


def irregular_verbs():
    out = []
    for row in table_rows(find_book_chapter("en", "Phụ lục A"))[1:]:
        if len(row) < 4 or not row[0]:
            continue
        v1, v2, v3, vi = row[:4]
        out.append(item("irregular", "en", v1, vi=vi, note=f"{v1} – {v2} – {v3}"))
    return out


def academic_structures():
    out = []
    current = ""
    for row in table_rows(find_book_chapter("en", "Phụ lục D"))[1:]:
        group_name, structure, example = (row + ["", "", ""])[:3]
        current = group_name or current
        if structure:
            out.append(item("academic", "en", structure, vi=current, exEn=example))
    return out


def parse_patterns(text):
    """Phụ lục B → [(động từ/cụm, mẫu)]. Chỉ lấy B.1–B.4 (B.5 là nhóm khác nghĩa, xem chương 13)."""
    out = []
    parts = re.split(r"(B\.\d)\.", text)
    for i in range(1, len(parts) - 1, 2):
        pattern = EN_PATTERNS.get(parts[i])
        if not pattern:
            continue
        body = parts[i + 1]
        # bỏ tiêu đề mục: "Động từ + V-ing" / "Động từ + O + to V" / "Động từ + O + V1 (…)"
        body = re.sub(r"^\s*Động từ[^,]*?(?:V-ing|to V|\))\s+", "", body)
        body = body.replace("Cụm + V-ing:", ",")
        for raw in re.split(r"[,;]", body):
            word = raw.strip().strip(".").strip()
            # bỏ ghi chú trong ngoặc ("(+ V1 hoặc V-ing)", "(sai khiến)"), giữ "(on)", "(in)"
            word = re.sub(r"\s*\((?:\+|[^)]*[^\x00-\x7f])[^)]*\)", "", word).strip()
            if word and re.match(r"^[a-z]", word):
                out.append((word.replace("’", "'"), pattern))
    return out


PATTERN_RULES = {
    "+ V-ing": ("động từ đuôi -ing", "doing sth"),
    "+ to V": ("to + động từ nguyên mẫu", "to do sth"),
    "+ O + to V": ("tân ngữ + to V", "sb to do sth"),
    "+ O + V1": ("tân ngữ + động từ nguyên mẫu không to", "sb do sth"),
}


def verb_patterns(english_by_word):
    """Học cấu trúc là chính: nghĩa = quy tắc; nghĩa tra từ kho (chỉ mục động từ) ghi là tham khảo."""
    out = []
    text = text_of(find_book_chapter("en", "Phụ lục B"))
    for word, pattern in parse_patterns(text):
        base = re.sub(r"\s*\(.*?\)", "", word).split("/")[0].strip()
        desc, form = PATTERN_RULES[pattern]
        found = english_by_word.get(base.lower())
        is_verb = bool(found) and found.get("pos", "").startswith("v")
        ref = f"Nghĩa tham khảo: {found['vi'].split(';')[0]}" if is_verb else ""
        out.append(item("pattern", "en", f"{word} {pattern}", vi=f"Sau “{base}” dùng {desc} ({base} {form})",
                        jp=found.get("jp", "") if is_verb else "", note=ref))
    return out


# ---------- Chương 21 sách JP ----------

def split_jp_example(cell):
    jp, _, vi = cell.partition("→")
    jp = re.sub(r"[（(][^)）]*[)）]", "", jp)
    return re.sub(r"\s+", "", jp).strip(), vi.strip()


def jp_particles():
    out = []
    for row in table_rows(find_book_chapter("jp", "Chương 21"))[1:]:
        if len(row) < 5 or not row[0]:
            continue
        pattern, modifier, vi, example, en = row[:5]
        ex_jp, ex_vi = split_jp_example(example)
        out.append(item("jp-particle", "ja", pattern, vi=vi, en=en, note=modifier, exJp=ex_jp, exVi=ex_vi))
    return out


# ---------- Bổ sung ----------

def extra_phrases():
    return [
        item(r["group"], "en", r["phrase"], vi=r["vi"], jp=r["jp"], exEn=r["exEn"], exVi=r["exVi"], source=EXTRA)
        for r in read_tsv(CONTENT / "phrases_extra.tsv")
    ]


def ja_phrases():
    """Cụm tiếng Nhật bổ sung: mẫu câu giao tiếp, tượng thanh – tượng hình, thành ngữ 4 chữ, liên từ."""
    return [
        item(r["group"], "ja", r["phrase"], reading=r["reading"], vi=r["vi"], en=r["en"], exJp=r["exJp"], exVi=r["exVi"], source=EXTRA)
        for r in read_tsv(CONTENT / "phrases_ja.tsv")
    ]


def dedupe(items):
    seen = set()
    out = []
    for it in items:
        key = (it["group"], it["phrase"].lower())
        if key in seen:
            continue
        seen.add(key)
        out.append(it)
    return out


# ---------- Bài đọc ----------

def validate_reading(r):
    errs = []
    rid = r.get("id", "?")
    for field in ("id", "lang", "level", "title", "text"):
        if not r.get(field):
            errs.append(f"{rid}: thiếu {field}")
    other = "ja" if r.get("lang") == "en" else "en"
    for lang in ("vi", other):
        if not r.get("trans", {}).get(lang):
            errs.append(f"{rid}: thiếu bản dịch {lang}")
    for i, q in enumerate(r.get("questions", [])):
        if len(q.get("options", [])) != OPTIONS_PER_QUESTION:
            errs.append(f"{rid} câu {i + 1}: cần {OPTIONS_PER_QUESTION} lựa chọn")
        if not 0 <= q.get("answer", -1) < len(q.get("options", [])):
            errs.append(f"{rid} câu {i + 1}: đáp án ngoài phạm vi")
        if not q.get("explain"):
            errs.append(f"{rid} câu {i + 1}: thiếu giải thích")
    if r.get("lang") == "ja" and r.get("text", "").count("{") != r.get("text", "").count("}"):
        errs.append(f"{rid}: ngoặc furigana không khớp")
    if r.get("domain") and r["domain"] not in READING_DOMAINS:
        errs.append(f"{rid}: miền '{r['domain']}' không có trong danh sách")
    for g in r.get("groups") or []:
        if not g.startswith(f"{r.get('lang')}-"):
            errs.append(f"{rid}: nhóm '{g}' khác ngôn ngữ của bài")
    tags = r.get("grammar") or []
    if not tags:
        errs.append(f"{rid}: thiếu nhãn ngữ pháp")
    for t in tags:
        if " | " not in t:
            errs.append(f"{rid}: nhãn ngữ pháp sai dạng 'Nguồn | Nội dung': {t}")
    return errs


def build_readings():
    readings = [r for f in sorted(CONTENT.glob("readings*.json")) for r in json.loads(f.read_text(encoding="utf-8"))]
    errs = [e for r in readings for e in validate_reading(r)]
    ids = [r["id"] for r in readings]
    if len(set(ids)) != len(ids):
        errs.append("trùng id bài đọc")
    if errs:
        raise SystemExit("Lỗi bài đọc:\n  " + "\n  ".join(errs))
    for r in readings:
        r["source"] = EXTRA
    return readings


def write(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"  -> {path.relative_to(ROOT)} ({len(data)} mục)")


def main():
    english = json.loads((OUT / "english.json").read_text(encoding="utf-8"))
    english_by_word = {}
    for w in english + json.loads((OUT / "ielts.json").read_text(encoding="utf-8")):
        english_by_word.setdefault(w["word"].lower(), w)

    phrases = dedupe(
        phrasal_from_doc() + extra_phrases() + irregular_verbs() + academic_structures()
        + verb_patterns(english_by_word) + jp_particles() + ja_phrases()
    )
    ids = [p["id"] for p in phrases]
    assert len(set(ids)) == len(ids), "trùng mã cụm từ"
    write(OUT / "phrases.json", phrases)

    readings = build_readings()
    write(OUT / "readings.json", readings)

    summary_path = OUT / "summary.json"
    summary = json.loads(summary_path.read_text(encoding="utf-8"))
    groups = {}
    for p in phrases:
        groups[p["group"]] = groups.get(p["group"], 0) + 1
    summary["phrases"] = groups
    summary["readings"] = {"en": sum(r["lang"] == "en" for r in readings), "ja": sum(r["lang"] == "ja" for r in readings)}
    summary_path.write_text(json.dumps(summary, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(json.dumps({"phrases": groups, "readings": summary["readings"]}, ensure_ascii=False))


if __name__ == "__main__":
    main()
