import { addDays, lastDays, parseKey, type ActivityMap } from '../lib/activity';

const HEATMAP_DAYS = 84;
/** Ngưỡng số thẻ/ngày cho 4 mức đậm nhạt (một tông màu, nhạt → đậm) */
const LEVELS = [1, 10, 30, 60];

function levelOf(n: number): number {
  let lvl = 0;
  for (const t of LEVELS) if (n >= t) lvl++;
  return lvl;
}

const fmtDay = (key: string) => parseKey(key).toLocaleDateString('vi-VN', { weekday: 'short', day: 'numeric', month: 'numeric' });

/** Lịch hoạt động 12 tuần: mỗi ô một ngày, cột = tuần (thứ Hai ở trên). */
export function ActivityHeatmap({ activity, today }: { activity: ActivityMap; today: string }) {
  // Lùi về thứ Hai để các cột thẳng hàng theo tuần
  const end = today;
  const startRaw = addDays(end, -(HEATMAP_DAYS - 1));
  const offset = (parseKey(startRaw).getDay() + 6) % 7;
  const days = lastDays(end, HEATMAP_DAYS + offset);
  const total = days.reduce((s, d) => s + (activity[d]?.reviews ?? 0), 0);

  return (
    <figure className="heatmap-wrap">
      <div className="heatmap" role="img" aria-label={`Lịch hoạt động 12 tuần: tổng ${total} lượt ôn`}>
        {days.map((d) => {
          const a = activity[d];
          const n = (a?.reviews ?? 0) + (a?.quizzes ?? 0);
          return (
            <span
              key={d}
              className={`hm-cell hm-${levelOf(n)} ${d === today ? 'hm-today' : ''}`}
              title={`${fmtDay(d)}: ${a?.reviews ?? 0} lượt ôn · ${a?.learned ?? 0} thẻ mới · ${a?.quizzes ?? 0} quiz`}
            />
          );
        })}
      </div>
      <figcaption className="hm-legend muted">
        Ít
        {[0, 1, 2, 3, 4].map((l) => (
          <span key={l} className={`hm-cell hm-${l}`} />
        ))}
        Nhiều
      </figcaption>
    </figure>
  );
}

/** Số thẻ đến hạn ôn trong 7 ngày tới (một chuỗi, ghi số trên cột). */
export function ForecastBars({ values, today }: { values: number[]; today: string }) {
  const max = Math.max(1, ...values);
  return (
    <div className="forecast" role="img" aria-label={`Dự báo ôn 7 ngày: ${values.join(', ')} thẻ`}>
      {values.map((v, i) => {
        const day = addDays(today, i);
        const label = i === 0 ? 'Hôm nay' : parseKey(day).toLocaleDateString('vi-VN', { weekday: 'short' });
        return (
          <div key={day} className="fc-col" title={`${fmtDay(day)}: ${v} thẻ cần ôn`}>
            <span className="fc-val">{v}</span>
            <span className="fc-track">
              <span className="fc-bar" style={{ height: `${(v / max) * 100}%` }} />
            </span>
            <span className="fc-label muted">{label}</span>
          </div>
        );
      })}
    </div>
  );
}
