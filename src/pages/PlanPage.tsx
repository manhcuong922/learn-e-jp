import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { loadCardsOf, useAsync } from '../lib/data';
import { useProgress } from '../lib/progress';
import { usePair } from '../lib/pair';
import { dateKey, parseKey, streak, todayOf } from '../lib/activity';
import {
  DAILY_NEW_OPTIONS,
  DEFAULT_DAILY_NEW,
  etaDate,
  findGoal,
  forecast,
  GOALS,
  GOALS_BY_PAIR,
  goalCards,
  newQuotaToday,
  requiredPerDay,
  summarize,
  type Goal,
  type Plan,
} from '../lib/plan';
import { isDue } from '../lib/srs';
import type { Card } from '../lib/types';
import { ErrorBox, Loading, ProgressBar } from '../components/ui';
import { ActivityHeatmap, ForecastBars } from '../components/charts';

const fmtDate = (key: string) => parseKey(key).toLocaleDateString('vi-VN', { day: 'numeric', month: 'numeric', year: 'numeric' });
const pct = (n: number, total: number) => (total ? Math.round((n / total) * 100) : 0);

export default function PlanPage() {
  const { pair, info } = usePair();
  const { map, plans, setPlan, activity } = useProgress();
  const cards = useAsync(() => loadCardsOf(info.types), [pair]);
  const [editing, setEditing] = useState(false);
  const plan = plans[pair] ?? null;
  const goal = plan ? findGoal(plan.goalId) : undefined;
  const today = dateKey();
  const pairProgress = useMemo(() => Object.values(map).filter((p) => info.types.includes(p.type)), [map, info]);

  const save = (p: Plan | null) => {
    setPlan(pair, p);
    setEditing(false);
  };

  return (
    <div>
      <div className="page-head">
        <h1>Kế hoạch học · {info.label}</h1>
        {plan && !editing && (
          <button className="btn btn-ghost" onClick={() => setEditing(true)}>
            Đổi kế hoạch
          </button>
        )}
      </div>

      <TodayPanel today={today} dailyNew={plan?.dailyNew} dueNow={pairProgress.filter((p) => isDue(p)).length} />

      {cards.error && <ErrorBox message={cards.error} />}
      {!cards.data ? (
        <Loading />
      ) : plan && goal && !editing ? (
        <PlanOverview plan={plan} goal={goal} cards={cards.data} today={today} />
      ) : (
        <PlanForm
          cards={cards.data}
          initial={plan}
          goalIds={GOALS_BY_PAIR[pair]}
          onSave={save}
          onCancel={plan ? () => setEditing(false) : undefined}
          onDelete={plan ? () => save(null) : undefined}
        />
      )}

      <section className="panel">
        <h2>Dự báo lịch ôn 7 ngày tới</h2>
        <p className="muted small">Số thẻ đến hạn mỗi ngày (thẻ quá hạn tính vào hôm nay). Ôn đều mỗi ngày để thẻ không bị dồn.</p>
        <ForecastBars values={forecast(pairProgress, Date.now())} today={today} />
      </section>

      <section className="panel">
        <h2>Hoạt động 12 tuần</h2>
        <ActivityHeatmap activity={activity} today={today} />
      </section>
    </div>
  );
}

/** Tóm tắt hôm nay: chuỗi ngày, thẻ mới đã học / hạn mức, lượt ôn, thẻ đến hạn. */
function TodayPanel({ today, dailyNew, dueNow }: { today: string; dailyNew?: number; dueNow: number }) {
  const { activity } = useProgress();
  const day = todayOf(activity, today);
  const days = streak(activity, today);
  const remainingNew = dailyNew ? newQuotaToday(dailyNew, day.learned) : 0;
  return (
    <section className="today-grid">
      <div className="stat">
        <b>{days} 🔥</b>
        <span className="muted">ngày học liên tiếp</span>
      </div>
      <div className="stat">
        <b>
          {day.learned}
          {dailyNew ? <small> / {dailyNew}</small> : null}
        </b>
        <span className="muted">thẻ mới hôm nay</span>
      </div>
      <div className="stat">
        <b>{day.reviews}</b>
        <span className="muted">lượt ôn hôm nay</span>
      </div>
      <div className="stat">
        <b>{dueNow}</b>
        <span className="muted">thẻ đang đến hạn</span>
      </div>
      <div className="stat stat-action">
        <Link className="btn btn-primary" to="/study?mode=today">
          {dueNow + remainingNew > 0 ? 'Học hôm nay' : 'Ôn thêm'}
        </Link>
      </div>
    </section>
  );
}

function PlanOverview({ plan, goal, cards, today }: { plan: Plan; goal: Goal; cards: Card[]; today: string }) {
  const { map } = useProgress();
  const s = useMemo(() => summarize(goalCards(goal, cards), map), [goal, cards, map]);
  const eta = etaDate(s.remaining, plan.dailyNew, today);
  const need = requiredPerDay(s.remaining, plan.deadline, today);
  const behind = need !== null && need > plan.dailyNew;

  return (
    <section className="panel plan-overview">
      <div className="plan-title">
        <div>
          <div className="muted small">Mục tiêu</div>
          <h2>{goal.title}</h2>
          <div className="muted small">{goal.desc}</div>
        </div>
        <div className="plan-pct">{pct(s.learned, s.total)}%</div>
      </div>
      <ProgressBar learning={s.learned - s.mastered} mastered={s.mastered} total={s.total} />
      <div className="plan-legend small">
        <span>
          <i className="dot dot-mastered" /> Đã thuộc {s.mastered}
        </span>
        <span>
          <i className="dot dot-learning" /> Đang học {s.learned - s.mastered}
        </span>
        <span>
          <i className="dot" /> Chưa học {s.remaining}
        </span>
        <span className="muted">Tổng {s.total} thẻ</span>
      </div>

      <div className="plan-facts">
        <div>
          <span className="muted small">Thẻ mới mỗi ngày</span>
          <b>{plan.dailyNew}</b>
        </div>
        <div>
          <span className="muted small">Dự kiến học xong</span>
          <b>{eta ? fmtDate(eta) : 'Đã học hết 🎉'}</b>
        </div>
        {plan.deadline && (
          <div>
            <span className="muted small">Hạn hoàn thành</span>
            <b>{fmtDate(plan.deadline)}</b>
          </div>
        )}
        {need !== null && (
          <div>
            <span className="muted small">Cần mỗi ngày để kịp hạn</span>
            <b className={behind ? 'text-warn' : 'text-good'}>{need} thẻ</b>
          </div>
        )}
      </div>
      {behind && (
        <div className="notice">
          ⚠ Với {plan.dailyNew} thẻ/ngày bạn sẽ trễ hạn. Hãy tăng lên ít nhất {need} thẻ/ngày hoặc lùi hạn hoàn thành.
        </div>
      )}
    </section>
  );
}

interface FormProps {
  cards: Card[];
  initial: Plan | null;
  goalIds: string[];
  onSave: (p: Plan) => void;
  onCancel?: () => void;
  onDelete?: () => void;
}

function PlanForm({ cards, initial, goalIds, onSave, onCancel, onDelete }: FormProps) {
  const { map } = useProgress();
  const [goalId, setGoalId] = useState(initial?.goalId && goalIds.includes(initial.goalId) ? initial.goalId : goalIds[0]);
  const [dailyNew, setDailyNew] = useState(initial?.dailyNew ?? DEFAULT_DAILY_NEW);
  const [deadline, setDeadline] = useState(initial?.deadline ?? '');
  const goals = GOALS.filter((g) => goalIds.includes(g.id));
  const summaries = useMemo(() => new Map(goals.map((g) => [g.id, summarize(goalCards(g, cards), map)])), [goals, cards, map]);
  const chosen = summaries.get(goalId);
  const today = dateKey();
  const eta = chosen ? etaDate(chosen.remaining, dailyNew, today) : null;

  return (
    <section className="panel">
      <h2>{initial ? 'Đổi kế hoạch' : 'Tạo kế hoạch học'}</h2>
      <p className="muted small">Chọn mục tiêu, số thẻ mới mỗi ngày và (nếu muốn) hạn hoàn thành. Mỗi ngày bấm “Học hôm nay” để ôn thẻ cũ và học thẻ mới.</p>
      <div className="goal-grid">
        {goals.map((g) => {
          const s = summaries.get(g.id)!;
          return (
            <button key={g.id} className={`goal-card ${g.id === goalId ? 'active' : ''}`} onClick={() => setGoalId(g.id)}>
              <b>{g.title}</b>
              <span className="muted small">{g.desc}</span>
              <ProgressBar learning={s.learned - s.mastered} mastered={s.mastered} total={s.total} />
              <span className="small">
                {s.learned}/{s.total} thẻ · {pct(s.learned, s.total)}%
              </span>
            </button>
          );
        })}
      </div>

      <div className="plan-form-row">
        <label>
          <span>Thẻ mới mỗi ngày</span>
          <select value={dailyNew} onChange={(e) => setDailyNew(Number(e.target.value))}>
            {DAILY_NEW_OPTIONS.map((n) => (
              <option key={n} value={n}>
                {n} thẻ
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Hạn hoàn thành (tuỳ chọn)</span>
          <input type="date" value={deadline} min={today} onChange={(e) => setDeadline(e.target.value)} />
        </label>
        <div className="muted small plan-eta">{eta ? `Với ${dailyNew} thẻ/ngày: xong khoảng ${fmtDate(eta)}` : 'Mục tiêu này đã học hết'}</div>
      </div>

      <div className="row">
        <button
          className="btn btn-primary"
          onClick={() => onSave({ goalId, dailyNew, createdAt: Date.now(), ...(deadline ? { deadline } : {}) })}
        >
          {initial ? 'Lưu kế hoạch' : 'Bắt đầu kế hoạch'}
        </button>
        {onCancel && (
          <button className="btn btn-ghost" onClick={onCancel}>
            Huỷ
          </button>
        )}
        {onDelete && (
          <button className="btn btn-ghost danger" onClick={onDelete}>
            Xoá kế hoạch
          </button>
        )}
      </div>
    </section>
  );
}
