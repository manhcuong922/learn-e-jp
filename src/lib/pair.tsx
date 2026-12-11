import { createContext, useContext, useState, type ReactNode } from 'react';
import { readLocal, writeLocal } from './storage';
import type { EnglishWord, GrammarJp, ItemType, Kanji, Pair, Vocab } from './types';

export interface PairInfo {
  id: Pair;
  label: string;
  short: string;
  who: string;
  desc: string;
  types: ItemType[];
  books: ('jp' | 'en')[];
}

export const PAIRS: Record<Pair, PairInfo> = {
  'jp-vi': {
    id: 'jp-vi',
    label: 'Nhật – Việt',
    short: 'JP · VI',
    who: 'Người Việt học tiếng Nhật',
    desc: 'Từ vựng N5–N2, kanji, ngữ pháp. Nghĩa tiếng Việt, âm Hán Việt, romaji.',
    types: ['vocab', 'kanji', 'grammar'],
    books: ['jp'],
  },
  'en-vi': {
    id: 'en-vi',
    label: 'Anh – Việt',
    short: 'EN · VI',
    who: 'Người Việt học tiếng Anh',
    desc: '~3.600 từ tiếng Anh từ cơ bản đến IELTS, IPA, ví dụ, ngữ pháp IELTS 7.0.',
    types: ['english', 'ielts'],
    books: ['en'],
  },
  'en-jp': {
    id: 'en-jp',
    label: 'Anh – Nhật',
    short: 'EN · JP',
    who: 'Học song song tiếng Anh và tiếng Nhật',
    desc: 'Từ Nhật kèm nghĩa tiếng Anh, từ Anh kèm nghĩa tiếng Nhật và romaji.',
    types: ['vocab', 'kanji', 'grammar', 'english', 'ielts'],
    books: ['jp', 'en'],
  },
};

export const PAIR_LIST = Object.values(PAIRS);

const PAIR_KEY = 'lejp:pair';
const ROMAJI_KEY = 'lejp:romaji';

interface PairValue {
  pair: Pair;
  info: PairInfo;
  /** Người dùng đã tự chọn cặp chưa (chưa → trang chủ hiện bảng chọn) */
  chosen: boolean;
  setPair: (p: Pair) => void;
  showRomaji: boolean;
  setShowRomaji: (v: boolean) => void;
}

const PairContext = createContext<PairValue | null>(null);

export function PairProvider({ children }: { children: ReactNode }) {
  const [initial] = useState(() => {
    const saved = readLocal<Pair | null>(PAIR_KEY, null);
    return saved && PAIRS[saved] ? saved : null;
  });
  const [pair, setPairState] = useState<Pair>(initial ?? 'jp-vi');
  const [chosen, setChosen] = useState(initial !== null);
  const [showRomaji, setRomajiState] = useState(() => readLocal(ROMAJI_KEY, true));

  const value: PairValue = {
    pair,
    info: PAIRS[pair],
    chosen,
    setPair: (p) => {
      setPairState(p);
      setChosen(true);
      writeLocal(PAIR_KEY, p);
    },
    showRomaji,
    setShowRomaji: (v) => {
      setRomajiState(v);
      writeLocal(ROMAJI_KEY, v);
    },
  };
  return <PairContext.Provider value={value}>{children}</PairContext.Provider>;
}

export function usePair(): PairValue {
  const ctx = useContext(PairContext);
  if (!ctx) throw new Error('usePair phải nằm trong PairProvider');
  return ctx;
}

/* ---------- Nghĩa hiển thị theo cặp ngôn ngữ ---------- */

const toEnglish = (pair: Pair) => pair === 'en-jp';

export const vocabMeaning = (v: Vocab, pair: Pair) => (toEnglish(pair) ? v.en : v.vi);
export const kanjiMeaning = (k: Kanji, pair: Pair) => (toEnglish(pair) ? k.en : `${k.hanViet} – ${k.vi}`);
export const englishMeaning = (w: EnglishWord, pair: Pair) => (pair === 'en-jp' ? w.jp : w.vi);
export const grammarTranslation = (g: GrammarJp, pair: Pair) => (toEnglish(pair) ? g.exEn : g.exVi);
