import { describe, expect, test } from 'vitest';
import { analyzeEn, analyzeJa, buildEnDict, buildJaDict, lemmaCandidates, parseRuby, plainOf } from './reading';
import type { Card, EnglishWord, Phrase, Vocab } from './types';

const en = (id: string, word: string, vi = 'nghĩa'): Card => ({ id, type: 'english', item: { id, word, vi, jp: '', level: 'Cơ bản' } as EnglishWord });
const phrase = (id: string, text: string, group = 'phrasal', note = ''): Card => ({
  id,
  type: 'phrase',
  item: { id, lang: 'en', group, phrase: text, vi: 'cụm', jp: '', en: '', note } as Phrase,
});
const jv = (id: string, word: string, pos = 'N', reading = ''): Card => ({
  id,
  type: 'vocab',
  item: { id, word, reading: reading || word, pos, vi: 'nghĩa', en: '', level: 'N5' } as Vocab,
});

describe('lemmaCandidates', () => {
  test.each([
    ['emissions', 'emission'],
    ['studies', 'study'],
    ['carried', 'carry'],
    ['stopped', 'stop'],
    ['used', 'use'],
    ['running', 'run'],
    ['making', 'make'],
    ['quickly', 'quick'],
  ])('%s → có %s', (w, base) => {
    expect(lemmaCandidates(w)).toContain(base);
  });
});

describe('analyzeEn', () => {
  const cards = [
    en('e-1', 'market'),
    en('e-2', 'emission'),
    en('e-3', 'go'),
    phrase('p-1', 'set off'),
    phrase('p-2', 'drop out (of)'),
    phrase('p-3', 'go', 'irregular', 'go – went – gone'),
  ];
  const dict = buildEnDict(cards, 'en-vi');

  test('từ chức năng tính là biết, từ nội dung chưa học là chưa biết', () => {
    const r = analyzeEn('The market is big.', dict, () => false);
    // the, is: biết (chức năng); market: chưa học; big: không có trong kho → chưa biết
    expect(r.total).toBe(4);
    expect(r.known).toBe(2);
    expect(r.unknownEntries.map((e) => e.id)).toEqual(['e-1']);
  });

  test('nhận cụm nhiều chữ và dạng chia: "set off", "dropped out of"', () => {
    const r = analyzeEn('We set off early. He dropped out of school.', dict, () => false);
    const ids = r.tokens.filter((t) => t.entry).map((t) => t.entry!.id);
    expect(ids).toContain('p-1');
    expect(ids).toContain('p-2');
  });

  test('số nhiều và quá khứ bất quy tắc quy về từ gốc', () => {
    const r = analyzeEn('Emissions went up.', dict, (id) => id === 'e-2' || id === 'e-3');
    expect(r.tokens.find((t) => t.text === 'Emissions')?.entry?.id).toBe('e-2');
    expect(r.tokens.find((t) => t.text === 'went')?.entry?.id).toBe('e-3');
    expect(r.known).toBe(r.total - 0);
  });

  test('tên riêng viết hoa giữa câu không tính là chưa biết; số tính là biết', () => {
    const r = analyzeEn('I live in Hanoi with 3 friends.', dict, () => false);
    expect(r.unknownWords).toEqual(['live', 'friends']);
  });

  test('chữ có dấu (café) không bị cắt; số bằng chữ, cannot, ago là từ chức năng', () => {
    const r = analyzeEn('Twenty years ago we cannot find a café.', dict, () => false);
    expect(r.tokens.some((t) => t.text === 'café')).toBe(true);
    expect(r.unknownWords).toEqual(['years', 'find', 'café']);
  });

  test('so sánh hơn/nhất và danh từ người quy về gốc', () => {
    expect(lemmaCandidates('cheaper')).toContain('cheap');
    expect(lemmaCandidates('hardest')).toContain('hard');
    expect(lemmaCandidates('larger')).toContain('large');
    expect(lemmaCandidates('workers')).toContain('work');
  });

  test('độ phủ = biết / tổng (bỏ dấu câu)', () => {
    const r = analyzeEn('the market', dict, (id) => id === 'e-1');
    expect(r.coverage).toBe(1);
  });
});

describe('ruby (furigana)', () => {
  test('tách {漢字|かんじ} thành đoạn có cách đọc', () => {
    expect(parseRuby('{私|わたし}は{学生|がくせい}です')).toEqual([
      { base: '私', ruby: 'わたし' },
      { base: 'は' },
      { base: '学生', ruby: 'がくせい' },
      { base: 'です' },
    ]);
    expect(plainOf('{私|わたし}は{学生|がくせい}です')).toBe('私は学生です');
  });
});

describe('analyzeJa', () => {
  const dict = buildJaDict([jv('v-1', '学生'), jv('v-2', '食べる', 'V2', 'たべる'), jv('v-3', '日本語'), jv('v-4', 'コーヒー')]);

  test('khớp dài nhất, gốc động từ, hiragana là từ chức năng', () => {
    const r = analyzeJa('{私|わたし}は{日本語|にほんご}の{学生|がくせい}です。{食|た}べました。', dict, (id) => id === 'v-3');
    const words = r.tokens.filter((t) => t.kind === 'word').map((t) => [t.text, t.entry?.id ?? null, t.known]);
    expect(words).toEqual([
      ['私', null, false],
      ['は', null, true],
      ['日本語', 'v-3', true],
      ['の', null, true],
      ['学生', 'v-1', false],
      ['です', null, true],
      ['食べ', 'v-2', false],
      ['ました', null, true],
    ]);
  });

  test('số + lượng từ (七時, 三千円, 約六割) tính là biết', () => {
    const r = analyzeJa('{七時|しちじ}に{三千円|さんぜんえん}、{約|やく}{六割|ろくわり}', dict, () => false);
    expect(r.tokens.filter((t) => t.kind === 'word').every((t) => t.known)).toBe(true);
  });

  test('chuỗi kanji chưa biết dừng trước gốc động từ một chữ (開いて)', () => {
    const d = buildJaDict([jv('v-9', '開く', 'V1', 'あく')]);
    const r = analyzeJa('{時間|じかん}{開|あ}いて', d, () => false);
    expect(r.tokens.map((t) => t.text)).toEqual(['時間', '開', 'いて']);
    expect(r.tokens[1].entry?.id).toBe('v-9');
  });

  test('token không cắt ngang chữ có furigana; giữ đoạn ruby trong token', () => {
    const r = analyzeJa('{毎朝|まいあさ}コーヒー', dict, () => true);
    const first = r.tokens[0];
    expect(first.text).toBe('毎朝');
    expect(first.segments).toEqual([{ base: '毎朝', ruby: 'まいあさ' }]);
    expect(r.tokens[1].entry?.id).toBe('v-4');
  });
});
