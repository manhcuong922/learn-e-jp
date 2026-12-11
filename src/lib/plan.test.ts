import { describe, expect, test } from 'vitest';
import { etaDate, forecast, goalCards, GOALS, GOALS_BY_PAIR, interleave, newQuotaToday, requiredPerDay, summarize } from './plan';
import { newProgress } from './srs';
import type { Card, Progress, Vocab } from './types';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

describe('interleave', () => {
  test('xen kẽ 2 bộ 4 và 2 thẻ theo tỉ lệ', () => {
    expect(interleave([['a1', 'a2', 'a3', 'a4'], ['b1', 'b2']])).toEqual(['a1', 'b1', 'a2', 'a3', 'b2', 'a4']);
  });

  test('bỏ qua bộ rỗng', () => {
    expect(interleave([[], ['x']])).toEqual(['x']);
  });
});

describe('etaDate / requiredPerDay / newQuotaToday', () => {
  test('còn 100 thẻ, 20 thẻ/ngày, bắt đầu 11/12 → xong 15/12', () => {
    expect(etaDate(100, 20, '2026-12-11')).toBe('2026-12-15');
  });

  test('không còn thẻ → không có ngày dự kiến', () => {
    expect(etaDate(0, 20, '2026-12-11')).toBeNull();
  });

  test('hạn 20/12 (10 ngày tính cả hôm nay) → cần 10 thẻ/ngày', () => {
    expect(requiredPerDay(100, '2026-12-20', '2026-12-11')).toBe(10);
  });

  test('quá hạn → phải học hết phần còn lại', () => {
    expect(requiredPerDay(30, '2026-12-01', '2026-12-11')).toBe(30);
  });

  test('không đặt hạn → null', () => {
    expect(requiredPerDay(30, undefined, '2026-12-11')).toBeNull();
  });

  test('hạn mức thẻ mới hôm nay = 20 − đã học 5 = 15, không âm', () => {
    expect(newQuotaToday(20, 5)).toBe(15);
    expect(newQuotaToday(20, 25)).toBe(0);
  });
});

describe('goalCards / summarize', () => {
  const vocab = (id: string, level: string): Card => ({ id, type: 'vocab', item: { id, level } as Vocab });
  const kanji = (id: string, level: string): Card => ({ id, type: 'kanji', item: { id, level } as unknown as Vocab });
  const cards = [vocab('v1', 'N5'), vocab('v2', 'N4'), vocab('v3', 'N5'), kanji('k1', 'N5'), kanji('k2', 'N4')];

  test('mục tiêu JLPT N5 chỉ lấy thẻ cấp N5 của các bộ, xen kẽ', () => {
    const goal = GOALS.find((g) => g.id === 'jlpt-n5')!;
    expect(goalCards(goal, cards).map((c) => c.id)).toEqual(['v1', 'k1', 'v3']);
  });

  test('mỗi cặp ngôn ngữ có danh sách mục tiêu hợp lệ', () => {
    for (const ids of Object.values(GOALS_BY_PAIR)) {
      expect(ids.length).toBeGreaterThan(0);
      ids.forEach((id) => expect(GOALS.some((g) => g.id === id)).toBe(true));
    }
  });

  test('summarize đếm đã học / đã thuộc / còn lại', () => {
    const map: Record<string, Progress> = {
      v1: { ...newProgress('v1', 'vocab'), status: 'learning' },
      k1: { ...newProgress('k1', 'kanji'), status: 'mastered' },
    };
    expect(summarize([cards[0], cards[2], cards[3]], map)).toEqual({ total: 3, learned: 2, mastered: 1, remaining: 1 });
  });
});

describe('forecast', () => {
  test('đếm thẻ đến hạn theo ngày, quá hạn tính vào hôm nay, bỏ thẻ mới', () => {
    const now = new Date(2026, 11, 11, 9).getTime();
    const p = (dueAt: number, status: Progress['status'] = 'learning'): Progress => ({
      ...newProgress('x', 'vocab'),
      status,
      dueAt,
    });
    const list = [p(now - DAY), p(now + 5 * HOUR), p(now + DAY), p(now + 3 * DAY), p(now + DAY, 'new')];
    expect(forecast(list, now, 7)).toEqual([2, 1, 0, 1, 0, 0, 0]);
  });
});
