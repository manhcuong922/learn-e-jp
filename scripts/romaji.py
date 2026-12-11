"""Chuyển kana (hiragana/katakana) sang romaji kiểu Hepburn.

Quy ước: âm dài viết đôi (コーヒー → koohii), ん trước nguyên âm hoặc y → n',
っ gấp đôi phụ âm sau (まっちゃ → matcha). Ký tự khác (〜 / . , …) giữ nguyên.
"""

BASE = {
    "あ": "a", "い": "i", "う": "u", "え": "e", "お": "o",
    "か": "ka", "き": "ki", "く": "ku", "け": "ke", "こ": "ko",
    "さ": "sa", "し": "shi", "す": "su", "せ": "se", "そ": "so",
    "た": "ta", "ち": "chi", "つ": "tsu", "て": "te", "と": "to",
    "な": "na", "に": "ni", "ぬ": "nu", "ね": "ne", "の": "no",
    "は": "ha", "ひ": "hi", "ふ": "fu", "へ": "he", "ほ": "ho",
    "ま": "ma", "み": "mi", "む": "mu", "め": "me", "も": "mo",
    "や": "ya", "ゆ": "yu", "よ": "yo",
    "ら": "ra", "り": "ri", "る": "ru", "れ": "re", "ろ": "ro",
    "わ": "wa", "ゐ": "i", "ゑ": "e", "を": "o", "ん": "n",
    "が": "ga", "ぎ": "gi", "ぐ": "gu", "げ": "ge", "ご": "go",
    "ざ": "za", "じ": "ji", "ず": "zu", "ぜ": "ze", "ぞ": "zo",
    "だ": "da", "ぢ": "ji", "づ": "zu", "で": "de", "ど": "do",
    "ば": "ba", "び": "bi", "ぶ": "bu", "べ": "be", "ぼ": "bo",
    "ぱ": "pa", "ぴ": "pi", "ぷ": "pu", "ぺ": "pe", "ぽ": "po",
    "ゔ": "vu",
    "ぁ": "a", "ぃ": "i", "ぅ": "u", "ぇ": "e", "ぉ": "o",
    "ゎ": "wa",
}
SMALL_Y = {"ゃ": "a", "ゅ": "u", "ょ": "o"}
SMALL_VOWEL = {"ぁ": "a", "ぃ": "i", "ぅ": "u", "ぇ": "e", "ぉ": "o"}
VOWELS = "aeiou"
EXCEPTIONS = {"こんにちは": "konnichiwa", "こんばんは": "konbanwa"}


def _to_hiragana(text):
    out = []
    for ch in text:
        code = ord(ch)
        out.append(chr(code - 0x60) if 0x30A1 <= code <= 0x30F6 else ch)
    return "".join(out)


def _syllables(text):
    """Tách thành (âm tiết romaji | ký tự đặc biệt)."""
    i = 0
    out = []
    while i < len(text):
        ch = text[i]
        nxt = text[i + 1] if i + 1 < len(text) else ""
        base = BASE.get(ch)
        if base and ch not in SMALL_VOWEL and nxt in SMALL_Y and base.endswith("i"):
            stem = base[:-1]
            # しゃ→sha, ちゃ→cha, じゃ→ja ; きゃ→kya
            syl = stem + SMALL_Y[nxt] if stem in ("sh", "ch", "j") else stem + "y" + SMALL_Y[nxt]
            out.append(syl)
            i += 2
            continue
        if base and ch not in SMALL_VOWEL and nxt in SMALL_VOWEL:
            # ファ→fa, ティ→ti, ウィ→wi, チェ→che, ヴァ→va
            stem = base[:-1] if base not in VOWELS else ("w" if base == "u" else "")
            out.append(stem + SMALL_VOWEL[nxt])
            i += 2
            continue
        out.append(base if base is not None else ch)
        i += 1
    return out


def to_romaji(text):
    if not text:
        return ""
    hira = _to_hiragana(text)
    if hira in EXCEPTIONS:
        return EXCEPTIONS[hira]
    parts = _syllables(hira)
    result = []
    double_next = False
    for idx, part in enumerate(parts):
        if part == "っ":
            double_next = True
            continue
        if part == "ー":
            last_vowel = next((c for c in reversed("".join(result)) if c in VOWELS), "")
            result.append(last_vowel)
            continue
        if double_next and part and part[0] not in VOWELS and part[0].isalpha():
            result.append("t" if part.startswith("ch") else part[0])
        double_next = False
        if part == "n":
            following = parts[idx + 1] if idx + 1 < len(parts) else ""
            if following and (following[0] in VOWELS or following[0] == "y"):
                part = "n'"
        result.append(part)
    return "".join(result)
