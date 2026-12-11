import { describe, expect, test } from 'vitest';
import {
  buildListening,
  checkDictation,
  practiceLangsFor,
  pronunciationScore,
  similarity,
  toPracticeItem,
  type PracticeItem,
} from './practice';
import type { Card, EnglishWord, GrammarJp, Phrase, Vocab } from './types';

const gakkou: Card = {
  id: 'v-1',
  type: 'vocab',
  item: {
    id: 'v-1', word: '学校', reading: 'がっこう', romaji: 'gakkou', vi: 'Trường học', en: 'school',
    exJp: '学校へ行きます。', exVi: 'Tôi đi đến trường.', exEn: 'I go to school.',
  } as Vocab,
};
const goodMorning: Card = {
  id: 'e-1',
  type: 'english',
  item: {
    id: 'e-1', word: 'good morning', vi: 'Chào buổi sáng', jp: 'おはようございます',
    exEn: 'Good morning, teacher.', exVi: 'Em chào thầy ạ.', exJp: '先生、おはようございます。',
  } as EnglishWord,
};
const grammar: Card = {
  id: 'g-1',
  type: 'grammar',
  item: { id: 'g-1', exJp: 'Sở hữu | 私の本 (わたしの ほん)', exVi: 'sách của tôi', exEn: 'my book' } as GrammarJp,
};

const word = (c: Card, pair: 'jp-vi' | 'en-vi' | 'en-jp' = 'jp-vi') => toPracticeItem(c, 'word', pair) as PracticeItem;

describe('similarity', () => {
  test('giống hệt = 1, khác hẳn gần 0', () => {
    expect(similarity('abc', 'abc')).toBe(1);
    expect(similarity('', '')).toBe(1);
    expect(similarity('abc', 'xyz')).toBe(0);
  });

  test('kitten / sitting ≈ 0.57 (3 phép sửa / 7 ký tự)', () => {
    expect(similarity('kitten', 'sitting')).toBeCloseTo(4 / 7, 2);
  });
});

describe('toPracticeItem', () => {
  test('từ tiếng Nhật: đọc bằng kana, nghĩa theo cặp', () => {
    const it = word(gakkou);
    expect(it.audio).toBe('がっこう');
    expect(it.written).toBe('学校');
    expect(it.meaning).toBe('Trường học');
    expect(word(gakkou, 'en-jp').meaning).toBe('school');
  });

  test('câu ví dụ ngữ pháp: bỏ nhãn trước "|" và cách đọc trong ngoặc', () => {
    const it = toPracticeItem(grammar, 'sentence', 'jp-vi')!;
    expect(it.audio).toBe('私の本');
    expect(it.reading).toBe('わたしの ほん');
    expect(it.meaning).toBe('sách của tôi');
  });

  test('từ tiếng Anh ở chế độ Anh – Nhật: nghĩa là tiếng Nhật', () => {
    expect(word(goodMorning, 'en-jp').meaning).toBe('おはようございます');
    expect(word(goodMorning, 'en-vi').meaning).toBe('Chào buổi sáng');
  });

  test('ngữ pháp không có dạng "từ" → null', () => {
    expect(toPracticeItem(grammar, 'word', 'jp-vi')).toBeNull();
  });

  test('ngôn ngữ luyện theo cặp', () => {
    expect(practiceLangsFor('jp-vi')).toEqual(['ja']);
    expect(practiceLangsFor('en-vi')).toEqual(['en']);
    expect(practiceLangsFor('en-jp')).toEqual(['ja', 'en']);
  });
});

describe('checkDictation', () => {
  const it = word(gakkou);

  test.each(['学校', 'がっこう', 'ガッコウ', 'gakkou', 'Gakkou', ' gakkou '])('chấp nhận "%s"', (input) => {
    expect(checkDictation(input, it)).toBe(true);
  });

  test('sai một âm → không đạt', () => {
    expect(checkDictation('gakko', it)).toBe(false);
    expect(checkDictation('', it)).toBe(false);
  });

  test('tiếng Anh bỏ qua hoa/thường và dấu câu', () => {
    expect(checkDictation('Good morning!', word(goodMorning, 'en-vi'))).toBe(true);
    expect(checkDictation('good mornin', word(goodMorning, 'en-vi'))).toBe(false);
  });
});

describe('pronunciationScore', () => {
  const it = word(gakkou);

  test('máy nghe đúng chữ hoặc cách đọc → 100', () => {
    expect(pronunciationScore(['学校'], it)).toBe(100);
    expect(pronunciationScore(['がっこう'], it)).toBe(100);
  });

  test('thiếu âm dài → gần đúng (60–99)', () => {
    const s = pronunciationScore(['がっこ'], it);
    expect(s).toBeLessThan(100);
    expect(s).toBeGreaterThanOrEqual(60);
  });

  test('lấy điểm cao nhất trong các phương án máy nghe', () => {
    expect(pronunciationScore(['かっこう', '学校'], it)).toBe(100);
  });

  test('nói sai hẳn → dưới 60; không nghe được gì → 0', () => {
    expect(pronunciationScore(['Hello'], word(goodMorning, 'en-vi'))).toBeLessThan(60);
    expect(pronunciationScore([], it)).toBe(0);
  });
});

describe('buildListening', () => {
  const pool = Array.from({ length: 12 }, (_, i) =>
    word({
      id: `v-${i}`,
      type: 'vocab',
      item: { id: `v-${i}`, word: `語${i}`, reading: `ご${i}`, romaji: `go${i}`, vi: `nghĩa ${i}`, en: `m${i}` } as Vocab,
    }),
  );

  test.each(['meaning', 'word'] as const)('chế độ %s: tối đa 10 câu, 4 đáp án khác nhau, đáp án đúng khớp', (mode) => {
    const qs = buildListening(pool, pool, mode);
    expect(qs).toHaveLength(10);
    for (const q of qs) {
      expect(new Set(q.options).size).toBe(4);
      expect(q.options[q.answer]).toBe(mode === 'meaning' ? q.item.meaning : q.item.written);
    }
  });
});

describe('luyện nghe với khối cụm từ', () => {
  const ph = (group: string, phrase: string, extra: Partial<Phrase> = {}): Card => ({
    id: 'p',
    type: 'phrase',
    item: { id: 'p', lang: 'en', group, phrase, vi: 'nghĩa', jp: '意味', en: '', note: '', exEn: 'We set off early.', exVi: 'Chúng tôi đi sớm.', exJp: '', ...extra } as Phrase,
  });

  test('cụm động từ: đọc cụm, bỏ phần ngoặc / lựa chọn', () => {
    expect(toPracticeItem(ph('phrasal', 'drop out (of)'), 'word', 'en-vi')?.audio).toBe('drop out of');
    expect(toPracticeItem(ph('phrasal', 'get along/on with'), 'word', 'en-vi')?.audio).toBe('get along with');
  });

  test('động từ bất quy tắc: đọc cả 3 dạng', () => {
    expect(toPracticeItem(ph('irregular', 'go', { note: 'go – went – gone' }), 'word', 'en-vi')?.audio).toBe('go, went, gone');
  });

  test('mẫu cấu trúc không luyện nghe dạng "từ"', () => {
    expect(toPracticeItem(ph('pattern', 'avoid + V-ing'), 'word', 'en-vi')).toBeNull();
  });

  test('câu ví dụ của cụm: nghĩa Việt; Anh – Nhật không có câu dịch tiếng Nhật thì bỏ', () => {
    expect(toPracticeItem(ph('phrasal', 'set off'), 'sentence', 'en-vi')?.meaning).toBe('Chúng tôi đi sớm.');
    expect(toPracticeItem(ph('phrasal', 'set off'), 'sentence', 'en-jp')).toBeNull();
  });
});
