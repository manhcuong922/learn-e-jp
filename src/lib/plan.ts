import { addDays, dateKey, daysBetween } from './activity';
import { cardGroup } from './data';
import type { Card, ItemType, Pair, Progress } from './types';

/** Một bộ thẻ trong mục tiêu; group rỗng = cả loại. */
export interface DeckRef {
  type: ItemType;
  group: string;
}

export interface Goal {
  id: string;
  title: string;
  desc: string;
  decks: DeckRef[];
}

export interface Plan {
  goalId: string;
  dailyNew: number;
  /** 'YYYY-MM-DD', tuỳ chọn */
  deadline?: string;
  createdAt: number;
}

export const DAILY_NEW_OPTIONS = [5, 10, 15, 20, 30, 50];
export const DEFAULT_DAILY_NEW = 15;

const jlpt = (level: string, desc: string): Goal => ({
  id: `jlpt-${level.toLowerCase()}`,
  title: `JLPT ${level}`,
  desc,
  decks: [
    { type: 'vocab', group: level },
    { type: 'kanji', group: level },
    { type: 'grammar', group: level },
  ],
});

const english = (id: string, level: string, desc: string): Goal => ({
  id,
  title: `Tiếng Anh ${level.toLowerCase()}`,
  desc,
  decks: [{ type: 'english', group: level }],
});

export const GOALS: Goal[] = [
  jlpt('N5', 'Từ vựng, kanji và ngữ pháp N5 — nhập môn'),
  jlpt('N4', 'Giao tiếp hằng ngày cơ bản'),
  jlpt('N3', 'Trung cấp — đọc hiểu tình huống thường ngày'),
  jlpt('N2', 'Trung cao cấp (kho N2 hiện chưa đầy đủ)'),
  english('en-basic', 'Cơ bản', 'Từ thông dụng: chào hỏi, gia đình, số, thời gian…'),
  english('en-elementary', 'Sơ cấp', 'Từ vựng đời sống, công việc, đi lại'),
  english('en-intermediate', 'Trung cấp', 'Từ vựng chủ đề xã hội, cảm xúc, khoa học'),
  english('en-advanced', 'Nâng cao', 'Từ trừu tượng, kinh tế, chính trị'),
  { id: 'ielts', title: 'IELTS 7.0', desc: '350 từ học thuật theo chủ đề IELTS', decks: [{ type: 'ielts', group: '' }] },
  { id: 'en-phrasal', title: 'Cụm động từ', desc: 'Phrasal verbs thông dụng (give up, carry out…)', decks: [{ type: 'phrase', group: 'phrasal' }] },
  {
    id: 'en-domain',
    title: 'Cụm từ chuyên ngành',
    desc: 'Kinh doanh, CNTT, y tế, môi trường, luật, học thuật',
    decks: ['biz', 'tech', 'med', 'env', 'law', 'research'].map((g) => ({ type: 'phrase' as const, group: g })),
  },
  { id: 'jp-particles', title: 'Cụm trợ từ phức', desc: 'について, に関して, にとって… (Chương 21)', decks: [{ type: 'phrase', group: 'jp-particle' }] },
  {
    id: 'en-expressions',
    title: 'Collocation, thành ngữ & từ nối',
    desc: 'make a decision, a piece of cake, in addition…',
    decks: ['collocation', 'idiom', 'linking'].map((g) => ({ type: 'phrase' as const, group: g })),
  },
  {
    id: 'jp-expressions',
    title: 'Mẫu câu giao tiếp & cách nói tự nhiên',
    desc: 'Câu giao tiếp, từ tượng thanh, liên từ, thành ngữ 4 chữ',
    decks: ['jp-conversation', 'jp-onomatopoeia', 'jp-conjunction', 'jp-yoji'].map((g) => ({ type: 'phrase' as const, group: g })),
  },
];

const JLPT_IDS = ['jlpt-n5', 'jlpt-n4', 'jlpt-n3', 'jlpt-n2', 'jp-particles', 'jp-expressions'];
const EN_IDS = ['en-basic', 'en-elementary', 'en-intermediate', 'en-advanced', 'ielts', 'en-phrasal', 'en-expressions', 'en-domain'];

export const GOALS_BY_PAIR: Record<Pair, string[]> = {
  'jp-vi': JLPT_IDS,
  'en-vi': EN_IDS,
  'en-jp': [...JLPT_IDS, ...EN_IDS],
};

export const findGoal = (id: string) => GOALS.find((g) => g.id === id);

/** Xen kẽ nhiều danh sách theo tỉ lệ độ dài (học đều các bộ cùng lúc). */
export function interleave<T>(lists: T[][]): T[] {
  const tagged = lists.flatMap((list) => list.map((value, i) => ({ value, pos: (i + 0.5) / list.length })));
  return tagged.sort((a, b) => a.pos - b.pos).map((t) => t.value);
}

/** Thẻ của mục tiêu, theo thứ tự giáo trình, các bộ xen kẽ. */
export function goalCards(goal: Goal, cards: Card[]): Card[] {
  return interleave(
    goal.decks.map((d) => cards.filter((c) => c.type === d.type && (!d.group || cardGroup(c) === d.group))),
  );
}

export interface PlanSummary {
  total: number;
  learned: number;
  mastered: number;
  remaining: number;
}

export function summarize(cards: Card[], map: Record<string, Progress>): PlanSummary {
  let learned = 0;
  let mastered = 0;
  for (const c of cards) {
    const status = map[c.id]?.status ?? 'new';
    if (status !== 'new') learned++;
    if (status === 'mastered') mastered++;
  }
  return { total: cards.length, learned, mastered, remaining: cards.length - learned };
}

/** Ngày dự kiến học xong thẻ mới (tính cả hôm nay là ngày học đầu). */
export function etaDate(remaining: number, dailyNew: number, today: string): string | null {
  if (remaining <= 0 || dailyNew <= 0) return null;
  return addDays(today, Math.ceil(remaining / dailyNew) - 1);
}

/** Số thẻ mới/ngày cần để kịp hạn; null khi không đặt hạn. */
export function requiredPerDay(remaining: number, deadline: string | undefined, today: string): number | null {
  if (!deadline) return null;
  const days = daysBetween(today, deadline) + 1;
  return days <= 0 ? remaining : Math.ceil(remaining / days);
}

export const newQuotaToday = (dailyNew: number, learnedToday: number) => Math.max(0, dailyNew - learnedToday);

/** Số thẻ đến hạn ôn mỗi ngày trong `days` ngày tới; ngày 0 gồm cả thẻ quá hạn. */
export function forecast(progress: Progress[], now: number, days = 7): number[] {
  const today = dateKey(new Date(now));
  const out = new Array<number>(days).fill(0);
  for (const p of progress) {
    if (p.status === 'new') continue;
    const idx = Math.max(0, daysBetween(today, dateKey(new Date(p.dueAt))));
    if (idx < days) out[idx]++;
  }
  return out;
}
