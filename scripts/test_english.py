"""Test chọn từ chính tiếng Anh khớp IPA.  Chạy:  python scripts/test_english.py"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from english_vocab import build_english, pick_headword  # noqa: E402

HEAD_CASES = [
    ("consent; acknowledgement", "/ˈæknɒlɪdʒmənt/", "acknowledgement"),
    ("boss; superior", "/suːˈpɪəriə/", "superior"),
    ("be connected; lead to", "/liːd tuː/", "lead to"),
    ("interesting; funny", "/ˈɪntrəstɪŋ/", "interesting"),
    ("solution; settlement", "/səˈluːʃn/", "solution"),
    ("to differ; to mistake", "/ˈdɪfə/", "differ"),
    ("(your) son", "/sʌn/", "son"),
    ("want (sth)", "/wɒnt/", "want"),
    ("good morning", "/ɡʊd ˈmɔːnɪŋ/", "good morning"),
]


def vocab(i, level, en, ipa, vi, word):
    return {
        "id": f"v-{i:04d}", "level": level, "topic": "T", "word": word, "reading": "よみ",
        "romaji": "yomi", "pos": "N", "vi": vi, "en": en, "ipa": ipa, "collocation": "",
        "exJp": "", "exVi": "", "exEn": "",
    }


def main():
    failed = 0
    for en, ipa, expected in HEAD_CASES:
        got = pick_headword(en, ipa)
        if got != expected:
            failed += 1
            print(f"SAI  {en!r}: mong đợi {expected!r}, nhận {got!r}")

    items = [
        vocab(1, "N5", "son", "/sʌn/", "Con trai (mình)", "息子"),
        vocab(2, "N4", "(your) son", "/sʌn/", "Con trai (người khác)", "息子さん"),
        vocab(3, "N3", "curriculum", "/kəˈrɪkjələm/", "Chương trình học", "カリキュラム"),
        vocab(4, "N3", "long phrase " * 5, "/x/", "Quá dài", "長"),
    ]
    english = build_english(items, ielts_words={"curriculum"})
    checks = [
        (len(english) == 1, f"chỉ còn 1 từ (bỏ trùng, bỏ IELTS, bỏ cụm quá dài), nhận {len(english)}"),
        (english and english[0]["id"] == "e-0001", "id e-0001"),
        (english and english[0]["level"] == "Cơ bản", "N5 → Cơ bản"),
        (english and english[0]["vi"] == "Con trai (mình); Con trai (người khác)", "gộp nghĩa Việt khi trùng"),
        (english and english[0]["jp"] == "息子", "giữ từ Nhật đầu tiên"),
    ]
    for ok, msg in checks:
        if not ok:
            failed += 1
            print("SAI ", msg, english[:1])
    total = len(HEAD_CASES) + len(checks)
    print(f"{total - failed}/{total} đạt")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
