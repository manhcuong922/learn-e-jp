import { describe, expect, test } from 'vitest';
import { collectionsFor, domainOf, findCollection } from './collections';
import type { Card, EnglishWord, Phrase, Vocab } from './types';

describe('domainOf', () => {
  test.each([
    ['Công việc & kinh doanh', 'biz'],
    ['Economy', 'biz'],
    ['Công nghệ & Internet', 'tech'],
    ['Sức khỏe & y tế', 'med'],
    ['Môi trường & khoa học', 'env'],
    ['Xã hội, chính trị & pháp luật', 'law'],
    ['Giáo dục & học tập', 'edu'],
    ['Giao thông & du lịch', 'travel'],
    ['Văn hóa, truyền thông & giải trí', 'culture'],
    ['Academic verbs', 'research'],
  ])('%s → %s', (topic, d) => {
    expect(domainOf(topic)).toBe(d);
  });

  test('chủ đề không thuộc chuyên ngành → null', () => {
    expect(domainOf('Chào hỏi & giao tiếp')).toBeNull();
  });
});

describe('collections', () => {
  test('mỗi cặp ngôn ngữ chỉ thấy bộ của ngôn ngữ mình học', () => {
    expect(collectionsFor('jp-vi').every((c) => c.lang === 'ja')).toBe(true);
    expect(collectionsFor('en-vi').every((c) => c.lang === 'en')).toBe(true);
    const both = collectionsFor('en-jp').map((c) => c.lang);
    expect(both).toContain('ja');
    expect(both).toContain('en');
  });

  test('bộ chuyên ngành kinh doanh gồm từ theo chủ đề + cụm từ chuyên ngành', () => {
    const biz = findCollection('en-biz')!;
    const word: Card = { id: 'e-1', type: 'english', item: { id: 'e-1', topic: 'Công việc & kinh doanh' } as EnglishWord };
    const ielts: Card = { id: 'i-1', type: 'ielts', item: { id: 'i-1', topic: 'Economy' } as EnglishWord };
    const pBiz: Card = { id: 'p-1', type: 'phrase', item: { id: 'p-1', lang: 'en', group: 'biz' } as Phrase };
    const pTech: Card = { id: 'p-2', type: 'phrase', item: { id: 'p-2', lang: 'en', group: 'tech' } as Phrase };
    expect([word, ielts, pBiz, pTech].filter(biz.match).map((c) => c.id)).toEqual(['e-1', 'i-1', 'p-1']);
  });

  test('bộ cụm từ cố định tiếng Nhật lấy từ vựng có loại từ "Cụm"', () => {
    const set = findCollection('ja-set')!;
    const a: Card = { id: 'v-1', type: 'vocab', item: { id: 'v-1', pos: 'Cụm', topic: 'x' } as Vocab };
    const b: Card = { id: 'v-2', type: 'vocab', item: { id: 'v-2', pos: 'N', topic: 'x' } as Vocab };
    expect([a, b].filter(set.match).map((c) => c.id)).toEqual(['v-1']);
  });
});
