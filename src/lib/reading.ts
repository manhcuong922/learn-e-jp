/** Đọc hiểu: furigana, tách từ, tra kho từ và ước tính độ phủ từ vựng của một bài đọc. */
import { englishMeaning, phraseMeaning, vocabMeaning } from './pair';
import type { Card, EnglishWord, Pair, Phrase, Vocab } from './types';

export interface DictEntry {
  id: string;
  card: Card;
  /** Chữ hiển thị (từ / cụm) */
  label: string;
  meaning: string;
}

export interface RubySegment {
  base: string;
  ruby?: string;
}

export interface ReadToken {
  text: string;
  kind: 'word' | 'space' | 'punct';
  /** Số từ mà token này chiếm (cụm nhiều chữ > 1) */
  words: number;
  known: boolean;
  entry?: DictEntry;
  /** Tiếng Nhật: các đoạn furigana nằm trong token */
  segments?: RubySegment[];
}

export interface Analysis {
  tokens: ReadToken[];
  total: number;
  known: number;
  coverage: number;
  /** Mục trong kho từ xuất hiện trong bài mà chưa học (không trùng) */
  unknownEntries: DictEntry[];
  /** Từ chưa biết không có trong kho (tiếng Anh, dạng chữ thường) */
  unknownWords: string[];
}

export const COVERAGE_GIST = 0.7;
export const COVERAGE_COMFORT = 0.9;

function finish(tokens: ReadToken[]): Analysis {
  let total = 0;
  let known = 0;
  const entries = new Map<string, DictEntry>();
  const words = new Set<string>();
  for (const t of tokens) {
    if (t.kind !== 'word') continue;
    total += t.words;
    if (t.known) known += t.words;
    else if (t.entry) entries.set(t.entry.id, t.entry);
    else words.add(t.text.toLowerCase());
  }
  return { tokens, total, known, coverage: total ? known / total : 1, unknownEntries: [...entries.values()], unknownWords: [...words] };
}

/* ======================= Tiếng Anh ======================= */

const STOPWORDS = new Set(
  `a an the and or but nor so yet for of to in on at by with from up down out over under into onto about as than then
  i me my mine you your yours he him his she her hers it its we us our ours they them their theirs this that these those
  is am are was were be been being do does did done have has had having will would shall should can could may might must
  not no yes there here what which who whom whose when where why how all any both each every some many much more most
  few less least other another such own same very too also just only even still again ever never always often
  if because while although though unless until since before after during without within between among through
  one two three first second next last up off one's it's i'm you're don't doesn't didn't isn't aren't can't won't
  let let's oh ok mr mrs ms cannot ago well`.split(/\s+/),
);

const NUMBER_WORDS =
  /^(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundreds?|thousands?|millions?|billions?)(-(one|two|three|four|five|six|seven|eight|nine))?$/;

const WORD_RE = /(\p{L}+(?:['’-]\p{L}+)*)|(\d+(?:[.,]\d+)*%?)|(\s+)|([^\s\p{L}\d]+)/gu;
const MAX_PHRASE_WORDS = 4;

/** Các dạng gốc có thể của một từ tiếng Anh (chữ thường). */
export function lemmaCandidates(word: string): string[] {
  const w = word.toLowerCase().replace(/['’]s$/, '');
  const out = [w];
  const add = (s: string) => s.length > 1 && out.push(s);
  const undouble = (s: string) => (/([b-df-hj-np-tv-z])\1$/.test(s) ? s.slice(0, -1) : null);
  if (w.endsWith('ies')) add(`${w.slice(0, -3)}y`);
  if (w.endsWith('ied')) add(`${w.slice(0, -3)}y`);
  if (w.endsWith('es')) add(w.slice(0, -2));
  if (w.endsWith('s') && !w.endsWith('ss')) add(w.slice(0, -1));
  if (w.endsWith('ed')) {
    const stem = w.slice(0, -2);
    add(stem);
    add(w.slice(0, -1));
    const u = undouble(stem);
    if (u) add(u);
  }
  if (w.endsWith('ing')) {
    const stem = w.slice(0, -3);
    add(stem);
    add(`${stem}e`);
    const u = undouble(stem);
    if (u) add(u);
  }
  if (w.endsWith('ly')) add(w.slice(0, -2));
  // so sánh hơn/nhất & danh từ chỉ người: cheaper → cheap, larger → large, bigger → big, happier → happy, workers → work
  for (const base of [w, w.endsWith('s') ? w.slice(0, -1) : w]) {
    for (const suf of ['est', 'er']) {
      if (!base.endsWith(suf) || base.length < suf.length + 3) continue;
      const stem = base.slice(0, -suf.length);
      add(stem);
      add(`${stem}e`);
      if (stem.endsWith('i')) add(`${stem.slice(0, -1)}y`);
      const u = undouble(stem);
      if (u) add(u);
    }
  }
  return [...new Set(out)];
}

const normKey = (s: string) => s.toLowerCase().replace(/[’]/g, "'").replace(/\s+/g, ' ').trim();

/** Biến thể khóa tra của một cụm: "drop out (of)" → ["drop out of", "drop out"]; "get along/on with" → 2 cách. */
export function phraseKeys(text: string): string[] {
  const clean = text.replace(/\b(sth|sb|somebody|something)\b/g, '').replace(/\+.*$/, '');
  const withOpt = clean.replace(/[()]/g, '');
  const withoutOpt = clean.replace(/\([^)]*\)/g, '');
  const out = new Set<string>();
  for (const v of [withOpt, withoutOpt]) {
    for (const part of v.split(/\s+\/\s+/)) {
      const m = part.match(/^(.*?)(\S+)\/(\S+)(.*)$/);
      if (m) {
        out.add(normKey(`${m[1]}${m[2]}${m[4]}`));
        out.add(normKey(`${m[1]}${m[3]}${m[4]}`));
      } else out.add(normKey(part));
    }
  }
  return [...out].filter(Boolean);
}

/** Kho tra tiếng Anh: từ tiếng Anh, IELTS, cụm động từ & cụm chuyên ngành; dạng quá khứ bất quy tắc → từ gốc. */
export function buildEnDict(cards: Card[], pair: Pair): Map<string, DictEntry> {
  const dict = new Map<string, DictEntry>();
  const put = (key: string, e: DictEntry) => key && !dict.has(key) && dict.set(key, e);
  const irregular: Phrase[] = [];
  for (const card of cards) {
    if (card.type === 'english' || card.type === 'ielts') {
      const w = card.item as EnglishWord;
      put(normKey(w.word), { id: card.id, card, label: w.word, meaning: englishMeaning(w, pair) });
    } else if (card.type === 'phrase') {
      const p = card.item as Phrase;
      if (p.lang !== 'en') continue;
      if (p.group === 'irregular') irregular.push(p);
      else if (p.group !== 'pattern' && p.group !== 'academic') {
        const e = { id: card.id, card, label: p.phrase, meaning: phraseMeaning(p, pair) };
        phraseKeys(p.phrase).forEach((k) => put(k, e));
      }
    }
  }
  // went → go: trỏ về mục từ gốc (nếu có) hoặc mục động từ bất quy tắc
  for (const p of irregular) {
    const card = cards.find((c) => c.id === p.id)!;
    const base = dict.get(normKey(p.phrase)) ?? { id: p.id, card, label: p.note || p.phrase, meaning: phraseMeaning(p, pair) };
    put(normKey(p.phrase), base);
    for (const form of p.note.split(/\s*[–-]\s*/).slice(1).flatMap((f) => f.split('/'))) put(normKey(form), base);
  }
  return dict;
}

function lookupEn(words: string[], dict: Map<string, DictEntry>): DictEntry | undefined {
  const [first, ...rest] = words;
  const tail = rest.map((w) => w.toLowerCase()).join(' ');
  for (const lemma of lemmaCandidates(first)) {
    const hit = dict.get(tail ? `${lemma} ${tail}` : lemma);
    if (hit) return hit;
  }
  return undefined;
}

export function analyzeEn(text: string, dict: Map<string, DictEntry>, isKnown: (id: string) => boolean): Analysis {
  const raw: { text: string; kind: 'word' | 'num' | 'space' | 'punct' }[] = [];
  for (const m of text.matchAll(WORD_RE)) {
    raw.push({ text: m[0], kind: m[1] ? 'word' : m[2] ? 'num' : m[3] ? 'space' : 'punct' });
  }
  const tokens: ReadToken[] = [];
  let sentenceStart = true;
  for (let i = 0; i < raw.length; i++) {
    const r = raw[i];
    if (r.kind === 'space') {
      tokens.push({ text: r.text, kind: 'space', words: 0, known: true });
      continue;
    }
    if (r.kind === 'punct') {
      tokens.push({ text: r.text, kind: 'punct', words: 0, known: true });
      if (/[.!?]/.test(r.text)) sentenceStart = true;
      continue;
    }
    if (r.kind === 'num') {
      tokens.push({ text: r.text, kind: 'word', words: 1, known: true });
      sentenceStart = false;
      continue;
    }
    // Cụm nhiều chữ (chỉ nối qua khoảng trắng)
    let matched = false;
    for (let n = MAX_PHRASE_WORDS; n >= 2 && !matched; n--) {
      const idx: number[] = [i];
      for (let j = i + 1; j < raw.length && idx.length < n; j++) {
        if (raw[j].kind === 'space') continue;
        if (raw[j].kind !== 'word') break;
        idx.push(j);
      }
      if (idx.length < n) continue;
      const entry = lookupEn(idx.map((k) => raw[k].text), dict);
      if (entry) {
        const last = idx[idx.length - 1];
        tokens.push({ text: raw.slice(i, last + 1).map((t) => t.text).join(''), kind: 'word', words: n, known: isKnown(entry.id), entry });
        i = last;
        matched = true;
      }
    }
    if (matched) {
      sentenceStart = false;
      continue;
    }
    const lower = r.text.toLowerCase();
    const entry = lookupEn([r.text], dict);
    const isName = !sentenceStart && /^\p{Lu}/u.test(r.text);
    const isFunction = STOPWORDS.has(lower.replace('’', "'")) || NUMBER_WORDS.test(lower);
    tokens.push({
      text: r.text,
      kind: 'word',
      words: 1,
      known: isFunction || (entry ? isKnown(entry.id) : isName),
      entry,
    });
    sentenceStart = false;
  }
  return finish(tokens);
}

/* ======================= Tiếng Nhật ======================= */

const RUBY_RE = /\{([^|{}]+)\|([^{}]+)\}/g;

/** "{私|わたし}は" → [{base:'私', ruby:'わたし'}, {base:'は'}] */
export function parseRuby(text: string): RubySegment[] {
  const out: RubySegment[] = [];
  let last = 0;
  for (const m of text.matchAll(RUBY_RE)) {
    if (m.index! > last) out.push({ base: text.slice(last, m.index) });
    out.push({ base: m[1], ruby: m[2] });
    last = m.index! + m[0].length;
  }
  if (last < text.length) out.push({ base: text.slice(last) });
  return out;
}

export const plainOf = (text: string) => text.replace(RUBY_RE, '$1');

const isHira = (c: string) => /[ぁ-ゟ]/.test(c);
const isKanji = (c: string) => /[一-鿿々]/.test(c);
const isKata = (c: string) => /[゠-ヿ]/.test(c);
const MAX_JA_KEY = 10;
/** Số + lượng từ (七時, 三千円, 約六割): coi như đã biết */
const JA_NUMBER = /^約?[〇一二三四五六七八九十百千万億]+/;

/** Kho tra tiếng Nhật: từ vựng (cả gốc động từ / tính từ đuôi い) và cụm trợ từ. */
export function buildJaDict(cards: Card[], pair: Pair = 'jp-vi'): Map<string, DictEntry> {
  const dict = new Map<string, DictEntry>();
  const put = (key: string, e: DictEntry) => key && !dict.has(key) && dict.set(key, e);
  for (const card of cards) {
    if (card.type === 'vocab') {
      const v = card.item as Vocab;
      const e = { id: card.id, card, label: v.word, meaning: vocabMeaning(v, pair) };
      for (const form of v.word.split(/[/／・]/)) {
        const w = form.replace(/[〜～]/g, '').trim();
        if (w.length < 2 && !isKanji(w)) continue;
        put(w, e);
        const conjugates = /^V|^Aい/.test(v.pos);
        if (conjugates && w.length >= 2 && isHira(w.at(-1)!) && [...w.slice(0, -1)].some(isKanji)) put(w.slice(0, -1), e);
      }
    } else if (card.type === 'phrase') {
      const p = card.item as Phrase;
      if (p.lang !== 'ja') continue;
      const key = p.phrase.replace(/^.*\+\s*/, '').trim();
      put(key, { id: card.id, card, label: p.phrase, meaning: phraseMeaning(p, pair) });
    }
  }
  return dict;
}

export function analyzeJa(rubyText: string, dict: Map<string, DictEntry>, isKnown: (id: string) => boolean): Analysis {
  const segs = parseRuby(rubyText);
  const plain = segs.map((s) => s.base).join('');
  // Không cắt ngang chữ có furigana: vị trí bên trong một đoạn ruby không được làm biên token
  const blocked = new Set<number>();
  const segAt: { start: number; seg: RubySegment }[] = [];
  let pos = 0;
  for (const s of segs) {
    segAt.push({ start: pos, seg: s });
    if (s.ruby) for (let k = pos + 1; k < pos + s.base.length; k++) blocked.add(k);
    pos += s.base.length;
  }
  const segmentsIn = (start: number, end: number): RubySegment[] => {
    const out: RubySegment[] = [];
    for (const { start: s, seg } of segAt) {
      const e = s + seg.base.length;
      if (e <= start || s >= end) continue;
      if (seg.ruby) out.push(seg);
      else out.push({ base: seg.base.slice(Math.max(0, start - s), Math.min(seg.base.length, end - s)) });
    }
    return out;
  };

  const tokens: ReadToken[] = [];
  const push = (start: number, end: number, kind: ReadToken['kind'], known: boolean, entry?: DictEntry) =>
    tokens.push({ text: plain.slice(start, end), kind, words: kind === 'word' ? 1 : 0, known, entry, segments: segmentsIn(start, end) });

  let i = 0;
  while (i < plain.length) {
    let len = Math.min(MAX_JA_KEY, plain.length - i);
    let entry: DictEntry | undefined;
    for (; len >= 1; len--) {
      if (blocked.has(i + len)) continue;
      const hit = dict.get(plain.slice(i, i + len));
      if (hit && (len >= 2 || isKanji(plain[i]))) {
        entry = hit;
        break;
      }
    }
    if (entry) {
      push(i, i + len, 'word', isKnown(entry.id), entry);
      i += len;
      continue;
    }
    const c = plain[i];
    let j = i + 1;
    if (isHira(c)) {
      while (j < plain.length && isHira(plain[j]) && !blocked.has(j)) j++;
      push(i, j, 'word', true);
    } else if (isKanji(c) || isKata(c)) {
      const same = isKanji(c) ? isKanji : isKata;
      while (j < plain.length && (blocked.has(j) || (same(plain[j]) && !dictStartsAt(dict, plain, j)))) j++;
      push(i, j, 'word', JA_NUMBER.test(plain.slice(i, j)));
    } else {
      while (j < plain.length && !isHira(plain[j]) && !isKanji(plain[j]) && !isKata(plain[j])) j++;
      push(i, j, /\d/.test(c) ? 'word' : 'punct', true);
    }
    i = j;
  }
  return finish(tokens);
}

function dictStartsAt(dict: Map<string, DictEntry>, plain: string, i: number): boolean {
  for (let len = Math.min(MAX_JA_KEY, plain.length - i); len >= 1; len--) {
    if ((len >= 2 || isKanji(plain[i])) && dict.has(plain.slice(i, i + len))) return true;
  }
  return false;
}

/* ======================= Cả bài ======================= */

export interface ReadingAnalysis {
  paragraphs: Analysis[];
  total: number;
  known: number;
  coverage: number;
  unknownEntries: DictEntry[];
  unknownWords: string[];
}

export function analyzeReading(
  text: string,
  lang: 'en' | 'ja',
  dicts: { en: Map<string, DictEntry>; ja: Map<string, DictEntry> },
  isKnown: (id: string) => boolean,
): ReadingAnalysis {
  const paragraphs = text.split(/\n\s*\n/).map((p) => (lang === 'en' ? analyzeEn(p, dicts.en, isKnown) : analyzeJa(p, dicts.ja, isKnown)));
  const total = paragraphs.reduce((s, a) => s + a.total, 0);
  const known = paragraphs.reduce((s, a) => s + a.known, 0);
  const entries = new Map<string, DictEntry>();
  const words = new Set<string>();
  for (const a of paragraphs) {
    a.unknownEntries.forEach((e) => entries.set(e.id, e));
    a.unknownWords.forEach((w) => words.add(w));
  }
  return { paragraphs, total, known, coverage: total ? known / total : 1, unknownEntries: [...entries.values()], unknownWords: [...words] };
}
