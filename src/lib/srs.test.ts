import { describe, expect, test } from 'vitest';
import { newProgress, review, setStatus } from './srs';

const MINUTE = 60_000;
const DAY = 86_400_000;
const NOW = 1_800_000_000_000;

describe('review (SM-2 rút gọn)', () => {
  const fresh = newProgress('v-0001', 'vocab');

  test('thẻ mới chấm Quên → ôn lại sau 10 phút, trạng thái Đang học', () => {
    const p = review(fresh, 0, NOW);
    expect(p.dueAt).toBe(NOW + 10 * MINUTE);
    expect(p.status).toBe('learning');
    expect(p.reviewCount).toBe(1);
  });

  test('thẻ mới chấm Nhớ → 2 ngày, Dễ → 4 ngày', () => {
    expect(review(fresh, 2, NOW).interval).toBe(2);
    expect(review(fresh, 3, NOW).interval).toBe(4);
  });

  test('chấm Nhớ liên tục tới khoảng ≥ 21 ngày → Đã thuộc', () => {
    let p = fresh;
    for (let i = 0; i < 6 && p.status !== 'mastered'; i++) p = review(p, 2, NOW);
    expect(p.interval).toBeGreaterThanOrEqual(21);
    expect(p.status).toBe('mastered');
  });

  test('không sửa object đầu vào', () => {
    review(fresh, 3, NOW);
    expect(fresh.reviewCount).toBe(0);
  });
});

describe('setStatus', () => {
  test('đánh dấu Đã thuộc → hẹn ôn sau 21 ngày', () => {
    const p = setStatus(newProgress('k-1', 'kanji'), 'mastered', NOW);
    expect(p.status).toBe('mastered');
    expect(p.dueAt).toBe(NOW + 21 * DAY);
  });

  test('đặt lại Chưa học → xóa lịch ôn', () => {
    const learned = review(newProgress('k-1', 'kanji'), 2, NOW);
    expect(setStatus(learned, 'new', NOW)).toMatchObject({ status: 'new', interval: 0, dueAt: 0, reviewCount: 0 });
  });
});
