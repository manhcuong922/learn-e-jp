"""Suy ra kho từ vựng tiếng Anh từ cột tiếng Anh của kho từ vựng tiếng Nhật.

Mỗi mục JP có nghĩa tiếng Anh dạng "nghĩa 1; nghĩa 2", nhưng IPA đôi khi là của nghĩa 2.
Từ chính được chọn là nghĩa có cách viết khớp với IPA nhất.
"""
import re
from difflib import SequenceMatcher

LEVEL_NAMES = {"N5": "Cơ bản", "N4": "Sơ cấp", "N3": "Trung cấp", "N2": "Nâng cao"}
MAX_HEAD_LEN = 40
MAX_MERGED_MEANINGS = 3

POS_MAP = {
    "N": "n", "V1": "v", "V2": "v", "V3": "v", "Aい": "adj", "Aな": "adj",
    "Phó từ": "adv", "Adv": "adv", "Cụm": "phrase", "Liên từ": "conj",
    "Đại từ": "pron", "Thán từ": "interj",
}

IPA_TO_LATIN = [
    ("tʃ", "ch"), ("dʒ", "j"), ("θ", "th"), ("ð", "th"), ("ʃ", "sh"), ("ʒ", "s"),
    ("ŋ", "ng"), ("ɡ", "g"), ("j", "y"), ("ə", "e"), ("æ", "a"), ("ɒ", "o"), ("ɔ", "o"),
    ("ʊ", "u"), ("ʌ", "u"), ("ɪ", "i"), ("ɜ", "e"), ("ɑ", "a"), ("ɛ", "e"), ("ɐ", "a"),
]
SPELLING_TO_SOUND = [("ck", "k"), ("ph", "f"), ("dg", "j"), ("qu", "kw"), ("x", "ks"), ("c", "k")]
VOWEL_RE = re.compile(r"[aeiouy]")


def _skeleton_ipa(ipa):
    s = re.sub(r"[/ˈˌː.\s]", "", ipa.lower())
    for a, b in IPA_TO_LATIN:
        s = s.replace(a, b)
    return VOWEL_RE.sub("", s)


def _skeleton_spelling(word):
    s = re.sub(r"[^a-z]", "", word.lower())
    for a, b in SPELLING_TO_SOUND:
        s = s.replace(a, b)
    return VOWEL_RE.sub("", s)


def _clean_sense(sense):
    s = re.sub(r"\(.*?\)", "", sense).strip()
    s = re.sub(r"^to\s+", "", s)
    return re.sub(r"\s+", " ", s)


def pick_headword(en, ipa):
    senses = [c for c in (_clean_sense(x) for x in en.split(";")) if c]
    if not senses:
        return ""
    if len(senses) == 1 or not ipa:
        return senses[0]
    target = _skeleton_ipa(ipa)
    # max() giữ phần tử đầu tiên khi bằng điểm → ưu tiên nghĩa 1
    return max(senses, key=lambda s: SequenceMatcher(None, _skeleton_spelling(s), target).ratio())


def build_english(vocab_items, ielts_words):
    """vocab_items: danh sách từ JP (đã có romaji). ielts_words: tập từ IELTS (chữ thường) để bỏ trùng."""
    by_head = {}
    order = []
    for v in vocab_items:
        head = pick_headword(v["en"], v["ipa"])
        key = head.lower()
        if not head or len(head) > MAX_HEAD_LEN or key in ielts_words:
            continue
        if key in by_head:
            item = by_head[key]
            meanings = item["vi"].split("; ")
            if v["vi"] and v["vi"] not in meanings and len(meanings) < MAX_MERGED_MEANINGS:
                item["vi"] = "; ".join(meanings + [v["vi"]])
            continue
        others = [x for x in (_clean_sense(s) for s in v["en"].split(";")) if x and x.lower() != key]
        by_head[key] = {
            "level": LEVEL_NAMES.get(v["level"], v["level"]),
            "topic": v["topic"],
            "word": head,
            "senses": "; ".join(others),
            "pos": POS_MAP.get(v["pos"], ""),
            "ipa": v["ipa"],
            "vi": v["vi"],
            "jp": v["word"],
            "jpReading": v["reading"],
            "jpRomaji": v["romaji"],
            "collocation": v["collocation"],
            "exEn": v["exEn"],
            "exVi": v["exVi"],
            "exJp": v["exJp"],
            "band": "",
        }
        order.append(key)
    return [{"id": f"e-{i + 1:04d}", **by_head[k]} for i, k in enumerate(order)]
