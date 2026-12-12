/** Luyện tập đa dạng: ghép cặp, đúng/sai nhanh, điền vào câu, sắp xếp câu (gõ từ dùng practice.ts). */
import { shuffle } from './data';
import { englishMeaning, kanjiMeaning, phraseMeaning, vocabMeaning } from './pair';
import type { Card, EnglishWord, Kanji, Pair, Phrase, Vocab } from './types';

export interface GameTerm {
  id: string;
  term: string;
  meaning: string;
  lang: 'en' | 'ja';
  reading: string;
  romaji: string;
  card?: Card;
  /** Câu ví dụ (ngôn ngữ đang học) và bản dịch */
  example?: string;
  exampleTrans?: string;
}

const NO_GAME_GROUPS = new Set(['pattern', 'academic']);

/** Đưa một thẻ về dạng từ – nghĩa – ví dụ; null nếu không hợp cho trò chơi (ngữ pháp, mẫu cấu trúc). */
export function toGameTerm(card: Card, pair: Pair): GameTerm | null {
  const toEn = pair === 'en-jp';
  const base = { id: card.id, card };
  switch (card.type) {
    case 'vocab': {
      const v = card.item as Vocab;
      return { ...base, term: v.word, meaning: vocabMeaning(v, pair), lang: 'ja', reading: v.reading, romaji: v.romaji, example: v.exJp, exampleTrans: toEn ? v.exEn : v.exVi };
    }
    case 'kanji': {
      const k = card.item as Kanji;
      return { ...base, term: k.kanji, meaning: kanjiMeaning(k, pair), lang: 'ja', reading: [k.on, k.kun].filter(Boolean).join(' / '), romaji: k.kunRomaji || k.onRomaji };
    }
    case 'english':
    case 'ielts': {
      const w = card.item as EnglishWord;
      return { ...base, term: w.word, meaning: englishMeaning(w, pair), lang: 'en', reading: '', romaji: '', example: w.exEn, exampleTrans: toEn ? w.exJp : w.exVi };
    }
    case 'phrase': {
      const p = card.item as Phrase;
      if (NO_GAME_GROUPS.has(p.group)) return null;
      const isJa = p.lang === 'ja';
      return {
        ...base,
        term: p.phrase,
        meaning: phraseMeaning(p, pair),
        lang: p.lang,
        reading: p.reading ?? '',
        romaji: p.romaji ?? '',
        example: isJa ? p.exJp : p.exEn,
        exampleTrans: isJa ? (toEn ? '' : p.exVi) : toEn ? p.exJp : p.exVi,
      };
    }
    default:
      return null;
  }
}

export function toGameTerms(cards: Card[], pair: Pair): GameTerm[] {
  return cards.map((c) => toGameTerm(c, pair)).filter((t): t is GameTerm => !!t && !!t.term && !!t.meaning);
}

/* ---------- Ghép cặp ---------- */

export interface MatchingRound {
  left: GameTerm[];
  right: GameTerm[];
}

export function buildMatching(items: GameTerm[], n = 6): MatchingRound {
  const terms = new Set<string>();
  const meanings = new Set<string>();
  const picked: GameTerm[] = [];
  for (const it of shuffle(items)) {
    if (terms.has(it.term) || meanings.has(it.meaning)) continue;
    terms.add(it.term);
    meanings.add(it.meaning);
    picked.push(it);
    if (picked.length === n) break;
  }
  return { left: shuffle(picked), right: shuffle(picked) };
}

/* ---------- Đúng / Sai nhanh ---------- */

export interface TrueFalseRound {
  item: GameTerm;
  shown: string;
  isTrue: boolean;
}

export function buildTrueFalse(items: GameTerm[], count = 40): TrueFalseRound[] {
  if (!items.length) return [];
  const order = shuffle(items);
  return Array.from({ length: count }, (_, i) => {
    const item = order[i % order.length];
    const wantFalse = Math.random() < 0.5;
    const other = wantFalse ? shuffle(items).find((x) => x.meaning !== item.meaning) : undefined;
    return other ? { item, shown: other.meaning, isTrue: false } : { item, shown: item.meaning, isTrue: true };
  });
}

/* ---------- Điền vào câu ---------- */

export interface Cloze {
  before: string;
  answer: string;
  after: string;
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Dạng chia có thể của một từ tiếng Anh (study → studies, studied, studying…). */
function enForms(w: string): string[] {
  const out = new Set([w, `${w}s`, `${w}es`, `${w}ed`, `${w}d`, `${w}ing`]);
  if (w.endsWith('e')) out.add(`${w.slice(0, -1)}ing`);
  if (/[^aeiou]y$/.test(w)) {
    out.add(`${w.slice(0, -1)}ies`);
    out.add(`${w.slice(0, -1)}ied`);
  }
  if (/[^aeiou][aeiou][b-df-hj-np-tv-z]$/.test(w)) {
    out.add(`${w}${w.at(-1)}ed`);
    out.add(`${w}${w.at(-1)}ing`);
  }
  return [...out].sort((a, b) => b.length - a.length);
}

/** Cụm để tìm trong câu: bỏ ngoặc tuỳ chọn, lấy phương án đầu, bỏ "to " đầu động từ. */
function cleanTerm(term: string): string {
  return term
    .replace(/\([^)]*\)/g, '')
    .split(/\s+\/\s+/)[0]
    .replace(/(\S+)\/\S+/g, '$1')
    .replace(/^to\s+/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function makeCloze(sentence: string, term: string, lang: 'en' | 'ja'): Cloze | null {
  if (!sentence || !term) return null;
  if (lang === 'ja') {
    term = term.replace(/^.*\+\s*/, ''); // "N + について" → "について"
    const candidates = [term];
    if (term.length >= 2 && /[ぁ-ゟ]$/.test(term)) candidates.push(term.slice(0, -1));
    for (const c of candidates) {
      const i = sentence.indexOf(c);
      if (i >= 0) return { before: sentence.slice(0, i), answer: c, after: sentence.slice(i + c.length) };
    }
    return null;
  }
  const words = cleanTerm(term).split(' ');
  if (!words[0]) return null;
  const first = enForms(words[0].toLowerCase()).map(escapeRe).join('|');
  const rest = words.slice(1).map(escapeRe).join('\\s+');
  const re = new RegExp(`\\b(?:${first})${rest ? `\\s+${rest}` : ''}\\b`, 'i');
  const m = re.exec(sentence);
  if (!m) return null;
  return { before: sentence.slice(0, m.index), answer: m[0], after: sentence.slice(m.index + m[0].length) };
}

/* ---------- Sắp xếp câu ---------- */

export interface Scramble {
  original: string[];
  pieces: { id: number; text: string }[];
}

const isHira = (c: string) => /[ぁ-ゟ]/.test(c);
const isNumeral = (c: string) => /[〇一二三四五六七八九十百千万0-9０-９]/.test(c);
const CLOSING = /[、。！？!?」』）)]/;

/** Tách câu tiếng Nhật thành cụm "chữ Hán/katakana + hiragana" (gần với 文節). */
export function jaChunks(sentence: string): string[] {
  const out: string[] = [];
  let cur = '';
  for (const ch of sentence.trim()) {
    const last = cur.at(-1) ?? '';
    const startsContent = !isHira(ch) && !CLOSING.test(ch);
    const afterKana = isHira(last) || last === '、';
    const numeralAfterWord = isNumeral(ch) && last !== '' && !isNumeral(last) && !isHira(last) && !CLOSING.test(last);
    if (cur && startsContent && (afterKana || numeralAfterWord)) {
      out.push(cur);
      cur = '';
    }
    cur += ch;
  }
  if (cur) out.push(cur);
  return out;
}

const SCRAMBLE_LIMITS = { en: [4, 12], ja: [3, 8] } as const;

export function makeScramble(sentence: string, lang: 'en' | 'ja'): Scramble | null {
  const original = lang === 'en' ? sentence.trim().split(/\s+/).filter(Boolean) : jaChunks(sentence);
  const [min, max] = SCRAMBLE_LIMITS[lang];
  if (original.length < min || original.length > max) return null;
  const pieces = original.map((text, id) => ({ id, text }));
  let shuffled = shuffle(pieces);
  for (let tries = 0; tries < 10 && shuffled.every((p, i) => p.text === original[i]); tries++) shuffled = shuffle(pieces);
  return { original, pieces: shuffled };
}

export function isScrambleCorrect(s: Scramble, answer: string[]): boolean {
  return answer.length === s.original.length && answer.every((t, i) => t === s.original[i]);
}
