import { describe, expect, test } from 'vitest';
import { addDays, bump, dateKey, lastDays, mergeActivity, streak, type ActivityMap } from './activity';

const day = (reviews: number, learned = 0, quizzes = 0) => ({ reviews, learned, quizzes });

describe('dateKey / addDays', () => {
  test('định dạng ngày theo giờ địa phương', () => {
    expect(dateKey(new Date(2026, 11, 11, 23, 59))).toBe('2026-12-11');
  });

  test('cộng ngày qua tháng và năm', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  test('lastDays trả về n ngày, cũ nhất trước, kết thúc hôm nay', () => {
    expect(lastDays('2026-12-11', 3)).toEqual(['2026-12-09', '2026-12-10', '2026-12-11']);
  });
});

describe('streak', () => {
  const studied: ActivityMap = {
    '2026-12-09': day(5),
    '2026-12-10': day(3),
    '2026-12-11': day(1),
  };

  test('học 3 ngày liên tiếp tới hôm nay → 3', () => {
    expect(streak(studied, '2026-12-11')).toBe(3);
  });

  test('hôm nay chưa học vẫn giữ chuỗi tới hôm qua', () => {
    expect(streak(studied, '2026-12-12')).toBe(3);
  });

  test('bỏ 1 ngày thì chuỗi về 0', () => {
    expect(streak(studied, '2026-12-13')).toBe(0);
  });

  test('ngày chỉ làm quiz cũng tính là có học', () => {
    expect(streak({ '2026-12-11': day(0, 0, 1) }, '2026-12-11')).toBe(1);
  });
});

describe('bump / mergeActivity', () => {
  test('bump cộng dồn và không sửa object cũ', () => {
    const before: ActivityMap = { '2026-12-11': day(2, 1) };
    const after = bump(before, '2026-12-11', { reviews: 1, learned: 1 });
    expect(after['2026-12-11']).toEqual(day(3, 2));
    expect(before['2026-12-11']).toEqual(day(2, 1));
  });

  test('gộp lấy giá trị lớn hơn của từng trường', () => {
    const a: ActivityMap = { '2026-12-10': day(5, 1, 0), '2026-12-11': day(1, 4, 0) };
    const b: ActivityMap = { '2026-12-11': day(3, 2, 1), '2026-12-12': day(2) };
    expect(mergeActivity(a, b)).toEqual({
      '2026-12-10': day(5, 1, 0),
      '2026-12-11': day(3, 4, 1),
      '2026-12-12': day(2),
    });
  });
});
