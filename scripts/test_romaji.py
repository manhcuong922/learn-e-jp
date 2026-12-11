"""Test bộ chuyển kana → romaji.  Chạy:  python scripts/test_romaji.py"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from romaji import to_romaji  # noqa: E402

CASES = [
    ("おはようございます", "ohayougozaimasu"),
    ("こんにちは", "konnichiwa"),
    ("こんばんは", "konbanwa"),
    ("がっこう", "gakkou"),
    ("きって", "kitte"),
    ("まっちゃ", "matcha"),
    ("しゃしん", "shashin"),
    ("ちょっと", "chotto"),
    ("じゅぎょう", "jugyou"),
    ("きんえん", "kin'en"),
    ("こんや", "kon'ya"),
    ("コーヒー", "koohii"),
    ("パーティー", "paatii"),
    ("ファイル", "fairu"),
    ("ディズニー", "dizunii"),
    ("ウィンドウ", "windou"),
    ("チェック", "chekku"),
    ("よん/し", "yon/shi"),
    ("〜にち/か", "〜nichi/ka"),
    ("ねが.う", "nega.u"),
    ("メイ,ミョウ", "mei,myou"),
    ("", ""),
]


def main():
    failed = 0
    for kana, expected in CASES:
        got = to_romaji(kana)
        if got != expected:
            failed += 1
            print(f"SAI  {kana!r}: mong đợi {expected!r}, nhận {got!r}")
    print(f"{len(CASES) - failed}/{len(CASES)} đạt")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
