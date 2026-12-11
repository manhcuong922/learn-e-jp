import type { ItemType, Progress, Status } from './types';

/** 0 = Quên, 1 = Khó, 2 = Nhớ, 3 = Dễ */
export type Grade = 0 | 1 | 2 | 3;
export const GRADE_LABELS = ['Quên', 'Khó', 'Nhớ', 'Dễ'] as const;

const MINUTE = 60_000;
const DAY = 86_400_000;
const MASTERED_DAYS = 21;

export function newProgress(id: string, type: ItemType): Progress {
  return { id, type, status: 'new', ease: 2.5, interval: 0, dueAt: 0, reviewCount: 0, lastReviewedAt: 0 };
}

/** Thuật toán ôn lặp SM-2 rút gọn. */
export function review(p: Progress, grade: Grade, now = Date.now()): Progress {
  let { ease, interval } = p;
  switch (grade) {
    case 0:
      ease = Math.max(1.3, ease - 0.2);
      interval = 0;
      break;
    case 1:
      ease = Math.max(1.3, ease - 0.15);
      interval = interval < 1 ? 1 : Math.max(1, Math.round(interval * 1.2));
      break;
    case 2:
      interval = interval < 1 ? 2 : interval < 3 ? 3 : Math.round(interval * ease);
      break;
    case 3:
      ease += 0.15;
      interval = interval < 1 ? 4 : Math.round(interval * ease * 1.3);
      break;
  }
  return {
    ...p,
    ease: Math.round(ease * 100) / 100,
    interval,
    dueAt: interval === 0 ? now + 10 * MINUTE : now + interval * DAY,
    reviewCount: p.reviewCount + 1,
    lastReviewedAt: now,
    status: interval >= MASTERED_DAYS ? 'mastered' : 'learning',
  };
}

/** Đặt trạng thái thủ công (nút Chưa học / Đang học / Đã thuộc). */
export function setStatus(p: Progress, status: Status, now = Date.now()): Progress {
  if (status === 'new') return { ...newProgress(p.id, p.type), lastReviewedAt: now };
  if (status === 'mastered') {
    const interval = Math.max(p.interval, MASTERED_DAYS);
    return { ...p, status, interval, dueAt: now + interval * DAY, lastReviewedAt: now };
  }
  return { ...p, status, interval: Math.min(p.interval, MASTERED_DAYS - 1), dueAt: now, lastReviewedAt: now };
}

export const isDue = (p: Progress, now = Date.now()) => p.status !== 'new' && p.dueAt <= now;

export function formatInterval(p: Progress, grade: Grade): string {
  const next = review(p, grade, 0);
  if (next.interval === 0) return '10 phút';
  if (next.interval < 30) return `${next.interval} ngày`;
  if (next.interval < 365) return `${Math.round(next.interval / 30)} tháng`;
  return `${(next.interval / 365).toFixed(1)} năm`;
}
