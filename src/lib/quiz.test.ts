import { describe, expect, test } from 'vitest';
import { buildQuestions, describeCard } from './quiz';
import type { Card, EnglishWord, Kanji, Vocab } from './types';

const vocab = (id: string, word: string, vi: string, en: string): Card => ({
  id,
  type: 'vocab',
  item: { id, word, reading: word, romaji: '', vi, en, hanViet: '', level: 'N5' } as Vocab,
});
const english = (id: string, word: string, vi: string, jp: string): Card => ({
  id,
  type: 'english',
  item: { id, word, vi, jp, ipa: '', level: 'Cơ bản' } as EnglishWord,
});
const kanji: Card = { id: 'k-1', type: 'kanji', item: { id: 'k-1', kanji: '山', hanViet: 'SƠN', vi: 'Núi', en: 'mountain' } as Kanji };

describe('describeCard theo cặp ngôn ngữ', () => {
  const neko = vocab('v-1', '猫', 'Con mèo', 'cat');
  const cat = english('e-1', 'cat', 'Con mèo', '猫');

  test('Nhật – Việt: từ Nhật → đáp án nghĩa Việt', () => {
    const q = describeCard(neko, false, 'jp-vi');
    expect(q.prompt).toBe('猫');
    expect(q.answerOf(neko)).toBe('Con mèo');
  });

  test('Anh – Nhật: từ Nhật → đáp án tiếng Anh', () => {
    expect(describeCard(neko, false, 'en-jp').answerOf(neko)).toBe('cat');
  });

  test('Anh – Việt: từ Anh → nghĩa Việt; đảo chiều thì hỏi nghĩa Việt', () => {
    expect(describeCard(cat, false, 'en-vi').answerOf(cat)).toBe('Con mèo');
    const rev = describeCard(cat, true, 'en-vi');
    expect(rev.prompt).toBe('Con mèo');
    expect(rev.answerOf(cat)).toBe('cat');
  });

  test('Anh – Nhật: từ Anh → đáp án tiếng Nhật (hiện chữ Nhật)', () => {
    const q = describeCard(cat, false, 'en-jp');
    expect(q.answerOf(cat)).toBe('猫');
    expect(q.optionsJp).toBe(true);
  });

  test('Kanji: Nhật – Việt hỏi Hán Việt + nghĩa, Anh – Nhật hỏi nghĩa tiếng Anh', () => {
    expect(describeCard(kanji, false, 'jp-vi').answerOf(kanji)).toBe('SƠN – Núi');
    expect(describeCard(kanji, false, 'en-jp').answerOf(kanji)).toBe('mountain');
  });
});

describe('buildQuestions', () => {
  const deck = Array.from({ length: 12 }, (_, i) => vocab(`v-${i}`, `w${i}`, `nghĩa ${i}`, `meaning ${i}`));

  test('tối đa 10 câu, mỗi câu 4 đáp án khác nhau, có đúng 1 đáp án đúng', () => {
    const qs = buildQuestions(deck, deck, 'jp-vi');
    expect(qs).toHaveLength(10);
    for (const q of qs) {
      expect(new Set(q.options).size).toBe(4);
      expect(q.options[q.answer]).toBe(describeCard(q.card, q.reverse, 'jp-vi').answerOf(q.card));
    }
  });
});
