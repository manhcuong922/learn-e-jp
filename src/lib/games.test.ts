import { describe, expect, test } from 'vitest';
import { buildMatching, buildTrueFalse, jaChunks, makeCloze, makeScramble, isScrambleCorrect, type GameTerm } from './games';

const term = (id: string, t: string, meaning: string): GameTerm => ({ id, term: t, meaning, lang: 'en', reading: '', romaji: '' });
const pool = Array.from({ length: 12 }, (_, i) => term(`t${i}`, `word${i}`, `nghĩa ${i}`));

describe('Ghép cặp', () => {
  test('6 cặp, không trùng từ hay nghĩa, hai cột chứa cùng các mã', () => {
    const r = buildMatching([...pool, term('dup', 'word1', 'nghĩa 1')], 6);
    expect(r.left).toHaveLength(6);
    expect(new Set(r.left.map((x) => x.term)).size).toBe(6);
    expect(new Set(r.right.map((x) => x.meaning)).size).toBe(6);
    expect([...r.left.map((x) => x.id)].sort()).toEqual([...r.right.map((x) => x.id)].sort());
  });
});

describe('Đúng / Sai nhanh', () => {
  test('câu "sai" luôn hiện nghĩa khác nghĩa thật; có cả đúng lẫn sai', () => {
    const rounds = buildTrueFalse(pool, 40);
    expect(rounds).toHaveLength(40);
    for (const r of rounds) {
      if (r.isTrue) expect(r.shown).toBe(r.item.meaning);
      else expect(r.shown).not.toBe(r.item.meaning);
    }
    expect(rounds.some((r) => r.isTrue)).toBe(true);
    expect(rounds.some((r) => !r.isTrue)).toBe(true);
  });
});

describe('Điền vào câu', () => {
  test('tiếng Anh nhận dạng chia của từ', () => {
    expect(makeCloze('I deleted the data.', 'delete', 'en')).toEqual({ before: 'I ', answer: 'deleted', after: ' the data.' });
    expect(makeCloze('She studies hard.', 'study', 'en')?.answer).toBe('studies');
    expect(makeCloze('We set off early.', 'set off', 'en')?.answer).toBe('set off');
  });

  test('tiếng Nhật khớp chữ hoặc gốc động từ', () => {
    expect(makeCloze('学校へ行きます。', '学校', 'ja')).toEqual({ before: '', answer: '学校', after: 'へ行きます。' });
    expect(makeCloze('パンを食べました。', '食べる', 'ja')?.answer).toBe('食べ');
  });

  test('không tìm thấy từ trong câu → null', () => {
    expect(makeCloze('Hello world.', 'apple', 'en')).toBeNull();
    expect(makeCloze('', 'apple', 'en')).toBeNull();
  });
});

describe('Sắp xếp câu', () => {
  test('tiếng Anh: tách theo từ, ghép đúng thứ tự là đúng', () => {
    const s = makeScramble('I like green tea.', 'en')!;
    expect(s.pieces).toHaveLength(4);
    expect(isScrambleCorrect(s, ['I', 'like', 'green', 'tea.'])).toBe(true);
    expect(isScrambleCorrect(s, ['like', 'I', 'green', 'tea.'])).toBe(false);
  });

  test('tiếng Nhật: tách theo cụm chữ Hán/katakana + hiragana', () => {
    expect(jaChunks('私は学生です。')).toEqual(['私は', '学生です。']);
    expect(jaChunks('毎朝七時に起きます。')).toEqual(['毎朝', '七時に', '起きます。']);
  });

  test('câu quá ngắn hoặc quá dài → null', () => {
    expect(makeScramble('Hi there.', 'en')).toBeNull();
    expect(makeScramble(Array.from({ length: 20 }, (_, i) => `w${i}`).join(' '), 'en')).toBeNull();
  });
});
