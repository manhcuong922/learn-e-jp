import { useEffect, useState } from 'react';
import type {
  BookIndex,
  Card,
  GrammarJp,
  Ielts,
  ItemType,
  Kanji,
  Level,
  Vocab,
} from './types';
import { LEVELS } from './types';

const cache = new Map<string, Promise<unknown>>();

function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  let p = cache.get(key) as Promise<T> | undefined;
  if (!p) {
    p = load();
    p.catch(() => cache.delete(key));
    cache.set(key, p);
  }
  return p;
}

async function fetchOk(path: string): Promise<Response> {
  const res = await fetch(`/data/${path}`);
  if (!res.ok) throw new Error(`Không tải được dữ liệu: ${path}`);
  return res;
}

export const loadJson = <T>(path: string) => cached(path, () => fetchOk(path).then((r) => r.json() as Promise<T>));
export const loadText = (path: string) => cached(path, () => fetchOk(path).then((r) => r.text()));

export const loadVocabLevel = (level: Level) => loadJson<Vocab[]>(`vocab/${level.toLowerCase()}.json`);
export const loadVocab = async (levels: Level[] = LEVELS) =>
  (await Promise.all(levels.map(loadVocabLevel))).flat();
export const loadKanji = () => loadJson<Kanji[]>('kanji.json');
export const loadGrammar = () => loadJson<GrammarJp[]>('grammar-jp.json');
export const loadIelts = () => loadJson<Ielts[]>('ielts.json');
export const loadBookIndex = (lang: string) => loadJson<BookIndex>(`books/${lang}/index.json`);
export const loadChapter = (lang: string, slug: string) => loadText(`books/${lang}/${slug}.html`);

/** Tải toàn bộ mục của một loại, dạng thẻ học. */
export async function loadCards(type: ItemType): Promise<Card[]> {
  const items =
    type === 'vocab'
      ? await loadVocab()
      : type === 'kanji'
        ? await loadKanji()
        : type === 'grammar'
          ? await loadGrammar()
          : await loadIelts();
  return items.map((item) => ({ id: item.id, type, item }));
}

export async function loadAllCards(): Promise<Card[]> {
  const all = await Promise.all((['vocab', 'kanji', 'grammar', 'ielts'] as ItemType[]).map(loadCards));
  return all.flat();
}

/** Nhóm của thẻ: cấp (N5…) hoặc chủ đề với IELTS. */
export function cardGroup(card: Card): string {
  return card.type === 'ielts' ? (card.item as Ielts).topic : (card.item as Vocab).level;
}

export function cardTopic(card: Card): string {
  return card.type === 'vocab' ? (card.item as Vocab).topic : card.type === 'ielts' ? (card.item as Ielts).topic : '';
}

export interface AsyncState<T> {
  data?: T;
  error?: string;
  loading: boolean;
}

export function useAsync<T>(fn: () => Promise<T>, deps: unknown[]): AsyncState<T> {
  const [state, setState] = useState<AsyncState<T>>({ loading: true });
  useEffect(() => {
    let alive = true;
    setState((s) => ({ data: s.data, loading: true }));
    fn().then(
      (data) => alive && setState({ data, loading: false }),
      (e: unknown) => alive && setState({ error: e instanceof Error ? e.message : String(e), loading: false }),
    );
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return state;
}

/** Chuẩn hóa để tìm kiếm không dấu. */
export function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd');
}

export function uniqueInOrder(values: string[]): string[] {
  return [...new Set(values.filter(Boolean))];
}

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
