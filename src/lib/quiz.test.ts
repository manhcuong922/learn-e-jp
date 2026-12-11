import { describe, expect, test } from 'vitest';
import { buildQuestions, describeCard } from './quiz';
import type { Card, EnglishWord, Kanji, Phrase, Vocab } from './types';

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

describe('describeCard với khối cụm từ', () => {
  const ph = (id: string, group: string, phrase: string, extra: Partial<Phrase> = {}): Card => ({
    id,
    type: 'phrase',
    item: { id, lang: 'en', group, phrase, vi: 'bỏ cuộc', jp: 'あきらめる', en: '', note: '', ...extra } as Phrase,
  });

  test('cụm động từ: hỏi nghĩa theo cặp', () => {
    const c = ph('p-1', 'phrasal', 'give up');
    expect(describeCard(c, false, 'en-vi').answerOf(c)).toBe('bỏ cuộc');
    expect(describeCard(c, false, 'en-jp').answerOf(c)).toBe('あきらめる');
    expect(describeCard(c, true, 'en-vi').answerOf(c)).toBe('give up');
  });

  test('mẫu động từ: hỏi động từ, đáp án là cấu trúc', () => {
    const c = ph('p-2', 'pattern', 'avoid + V-ing', { vi: 'Sau avoid dùng V-ing' });
    const q = describeCard(c, false, 'en-vi');
    expect(q.prompt).toBe('avoid');
    expect(q.answerOf(c)).toBe('+ V-ing');
  });

  test('cụm trợ từ tiếng Nhật: câu hỏi là chữ Nhật', () => {
    const c: Card = { id: 'p-3', type: 'phrase', item: { id: 'p-3', lang: 'ja', group: 'jp-particle', phrase: 'N + について', vi: 'Về', en: 'about', jp: '' } as Phrase };
    const q = describeCard(c, false, 'jp-vi');
    expect(q.promptJp).toBe(true);
    expect(q.answerOf(c)).toBe('Về');
    expect(describeCard(c, false, 'en-jp').answerOf(c)).toBe('about');
  });
});
