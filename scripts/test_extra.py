"""Test bộ chuyển cụm từ & bài đọc.  Chạy:  python scripts/test_extra.py"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from convert_extra import ja_phrases, phrase_id, parse_patterns, split_jp_example, validate_reading  # noqa: E402

failed = 0
total = 0


def check(ok, msg):
    global failed, total
    total += 1
    if not ok:
        failed += 1
        print("SAI ", msg)


# Mã ổn định, khác nhau theo nhóm
check(phrase_id("phrasal", "give up") == phrase_id("phrasal", "give up"), "mã ổn định")
check(phrase_id("phrasal", "give up") != phrase_id("biz", "give up"), "khác nhóm → khác mã")
check(phrase_id("phrasal", "give up").startswith("p-"), "tiền tố p-")

# Phụ lục B: danh sách động từ theo mẫu
text = ("B.1. Động từ + V-ing admit, avoid, can’t help, keep (on). Cụm + V-ing: be worth, look forward to. "
        "B.2. Động từ + to V afford, agree. B.3. Động từ + O + to V advise, allow.")
pats = parse_patterns(text)
check(("avoid", "+ V-ing") in pats, f"avoid + V-ing: {pats}")
check(("keep (on)", "+ V-ing") in pats, "giữ nguyên keep (on)")
check(("look forward to", "+ V-ing") in pats, "cụm + V-ing")
check(("agree", "+ to V") in pats, "agree + to V")
check(("advise", "+ O + to V") in pats, "advise + O + to V")
pats4 = parse_patterns("B.4. Động từ + O + V1 (nguyên mẫu không to) make, have (sai khiến); see, observe (+ V1 hoặc V-ing).")
check(("observe", "+ O + V1") in pats4 and ("make", "+ O + V1") in pats4, f"bỏ ghi chú trong ngoặc: {pats4}")

# Ví dụ trong bảng cụm trợ từ JP
jp, vi = split_jp_example("環境問題 に関する 資料 (かんきょう) → tài liệu liên quan đến vấn đề môi trường")
check(jp == "環境問題に関する資料", f"bỏ khoảng trắng & cách đọc: {jp!r}")
check(vi == "tài liệu liên quan đến vấn đề môi trường", f"nghĩa sau →: {vi!r}")
jp2, vi2 = split_jp_example("日本の文化 について レポートを書いた。")
check(jp2 == "日本の文化についてレポートを書いた。" and vi2 == "", "không có → thì nghĩa rỗng")

# Kiểm tra bài đọc
good = {
    "id": "x", "lang": "en", "level": "Cơ bản", "title": "T", "text": "Hello.", "trans": {"vi": "Xin chào.", "ja": "こんにちは。"},
    "questions": [{"q": "?", "options": ["a", "b", "c", "d"], "answer": 1, "explain": "e"}], "keywords": [],
    "grammar": ["Chương 6 | Hiện tại đơn"],
}
check(validate_reading(good) == [], "bài hợp lệ không có lỗi")
bad = dict(good, questions=[{"q": "?", "options": ["a", "b"], "answer": 5, "explain": ""}], trans={"vi": ""})
errs = validate_reading(bad)
check(len(errs) >= 3, f"phát hiện lỗi đáp án, số lựa chọn, bản dịch: {errs}")

tagged = dict(good, grammar=["Chương 7 | Quá khứ đơn", "N2 | ～にもかかわらず"])
check(validate_reading(tagged) == [], "nhãn ngữ pháp đúng dạng 'Nguồn | Nội dung'")
bad_tag = dict(good, grammar=["Quá khứ đơn"])
check(any("ngữ pháp" in e for e in validate_reading(bad_tag)), "nhãn ngữ pháp thiếu ' | ' → báo lỗi")
no_tag = {k: v for k, v in good.items() if k != "grammar"}
check(any("ngữ pháp" in e for e in validate_reading(no_tag)), "bài thiếu nhãn ngữ pháp → báo lỗi")

check(validate_reading(dict(good, domain="biz", groups=["en-phrasal"])) == [], "miền & nhóm hợp lệ")
check(any("miền" in e for e in validate_reading(dict(good, domain="space"))), "miền lạ → báo lỗi")
check(any("nhóm" in e for e in validate_reading(dict(good, groups=["ja-keigo"]))), "nhóm khác ngôn ngữ bài → báo lỗi")

jp = ja_phrases()
groups = {p["group"] for p in jp}
check({"jp-conversation", "jp-onomatopoeia", "jp-yoji", "jp-conjunction"} <= groups, f"đủ 4 nhóm cụm tiếng Nhật: {groups}")
check(all(p["reading"] and p["romaji"] and p["lang"] == "ja" for p in jp), "cụm tiếng Nhật có cách đọc và romaji")
yoroshiku = next((p for p in jp if p["phrase"] == "よろしくお願いします"), None)
check(yoroshiku is not None and yoroshiku["romaji"] == "yoroshikuonegaishimasu", f"romaji sinh từ cách đọc: {yoroshiku and yoroshiku['romaji']}")

print(f"{total - failed}/{total} đạt")
sys.exit(1 if failed else 0)
