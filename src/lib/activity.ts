/** Nhật ký học theo ngày: số thẻ ôn, số thẻ mới học, số lượt quiz. */
export interface ActivityDay {
  reviews: number;
  learned: number;
  quizzes: number;
}

export type ActivityMap = Record<string, ActivityDay>;

const EMPTY_DAY: ActivityDay = { reviews: 0, learned: 0, quizzes: 0 };
const FIELDS: (keyof ActivityDay)[] = ['reviews', 'learned', 'quizzes'];

const pad = (n: number) => String(n).padStart(2, '0');

/** 'YYYY-MM-DD' theo giờ địa phương. */
export function dateKey(d: Date = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(key: string, n: number): string {
  const d = parseKey(key);
  d.setDate(d.getDate() + n);
  return dateKey(d);
}

/** Số ngày từ `from` tới `to` (to − from). */
export function daysBetween(from: string, to: string): number {
  return Math.round((parseKey(to).getTime() - parseKey(from).getTime()) / 86_400_000);
}

/** n ngày gần nhất, cũ nhất trước, kết thúc ở `today`. */
export function lastDays(today: string, n: number): string[] {
  return Array.from({ length: n }, (_, i) => addDays(today, i - n + 1));
}

export const isActive = (d?: ActivityDay) => !!d && d.reviews + d.learned + d.quizzes > 0;

/** Chuỗi ngày học liên tiếp; hôm nay chưa học thì tính tới hôm qua. */
export function streak(activity: ActivityMap, today: string): number {
  let day = isActive(activity[today]) ? today : addDays(today, -1);
  let count = 0;
  while (isActive(activity[day])) {
    count++;
    day = addDays(day, -1);
  }
  return count;
}

/** Cộng thêm số liệu cho một ngày, trả về object mới. */
export function bump(activity: ActivityMap, day: string, add: Partial<ActivityDay>): ActivityMap {
  const cur = activity[day] ?? EMPTY_DAY;
  const next = { ...cur };
  for (const f of FIELDS) next[f] = cur[f] + (add[f] ?? 0);
  return { ...activity, [day]: next };
}

/** Gộp nhật ký hai nguồn (máy này và tài khoản): lấy giá trị lớn hơn từng trường. */
export function mergeActivity(a: ActivityMap, b: ActivityMap): ActivityMap {
  const out: ActivityMap = { ...a };
  for (const [day, val] of Object.entries(b)) {
    const cur = out[day];
    if (!cur) {
      out[day] = val;
      continue;
    }
    const merged = { ...cur };
    for (const f of FIELDS) merged[f] = Math.max(cur[f] ?? 0, val[f] ?? 0);
    out[day] = merged;
  }
  return out;
}

export const todayOf = (activity: ActivityMap, today: string): ActivityDay => activity[today] ?? EMPTY_DAY;
