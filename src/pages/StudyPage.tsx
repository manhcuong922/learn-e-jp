import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { cardGroup, cardTopic, useAsync } from '../lib/data';
import { useProgress } from '../lib/progress';
import { loadPairCards, usePair } from '../lib/pair';
import { findCollection } from '../lib/collections';
import { dateKey, todayOf } from '../lib/activity';
import { findGoal, goalCards, newQuotaToday } from '../lib/plan';
import { formatInterval, GRADE_LABELS, isDue, type Grade } from '../lib/srs';
import { TYPE_LABELS, type Card, type ItemType, type Progress } from '../lib/types';
import { ErrorBox, Loading } from '../components/ui';
import { CardBack, CardFront } from '../components/ItemViews';
import DeckPicker from '../components/DeckPicker';
import { useParamState } from '../components/filters';

const NEW_COUNT_OPTIONS = [10, 20, 30, 50];

function dueCards(cards: Card[], map: Record<string, Progress>, now: number): Card[] {
  return cards.filter((c) => map[c.id] && isDue(map[c.id], now)).sort((a, b) => map[a.id].dueAt - map[b.id].dueAt);
}

export default function StudyPage() {
  const [params] = useParamState();
  return params.get('mode') === 'today' ? <TodayStudy /> : <DeckStudy />;
}

/** Học hôm nay theo kế hoạch: thẻ đến hạn + thẻ mới còn trong hạn mức ngày. */
function TodayStudy() {
  const { pair, info } = usePair();
  const { map, plans, activity } = useProgress();
  const navigate = useNavigate();
  const [session, setSession] = useState<Card[] | null>(null);
  const plan = plans[pair];
  const goal = plan ? findGoal(plan.goalId) : undefined;
  const cards = useAsync(() => loadPairCards(pair), [pair]);

  const { due, fresh } = useMemo(() => {
    const all = cards.data ?? [];
    const quota = plan ? newQuotaToday(plan.dailyNew, todayOf(activity, dateKey()).learned) : 0;
    const fresh = goal ? goalCards(goal, all).filter((c) => (map[c.id]?.status ?? 'new') === 'new').slice(0, quota) : [];
    return { due: dueCards(all, map, Date.now()), fresh };
  }, [cards.data, map, plan, goal, activity]);

  if (session) return <Session cards={session} onExit={() => navigate('/plan')} />;

  return (
    <div>
      <div className="page-head">
        <h1>Học hôm nay</h1>
      </div>
      {!plan || !goal ? (
        <div className="notice">
          Bạn chưa có kế hoạch cho cặp {info.label}. <Link to="/plan">Tạo kế hoạch học</Link> để hệ thống chia thẻ mới mỗi ngày.
        </div>
      ) : cards.loading && !cards.data ? (
        <Loading text="Đang chuẩn bị thẻ…" />
      ) : (
        <div className="study-options">
          <div className="study-box">
            <div className="study-num">{due.length}</div>
            <div className="muted">thẻ cần ôn lại</div>
          </div>
          <div className="study-box">
            <div className="study-num">{fresh.length}</div>
            <div className="muted">
              thẻ mới ({goal.title}, {plan.dailyNew}/ngày)
            </div>
          </div>
          <div className="study-box">
            {due.length + fresh.length ? (
              <>
                <div className="muted">Ôn thẻ cũ trước, rồi học thẻ mới</div>
                <button className="btn btn-primary" onClick={() => setSession([...due, ...fresh])}>
                  Bắt đầu ({due.length + fresh.length} thẻ)
                </button>
              </>
            ) : (
              <>
                <div className="study-num">🎉</div>
                <div className="muted">Hôm nay đã xong! Quay lại vào ngày mai.</div>
              </>
            )}
          </div>
        </div>
      )}
      {cards.error && <ErrorBox message={cards.error} />}
    </div>
  );
}

/** Học theo bộ thẻ tự chọn. */
function DeckStudy() {
  const [params, update] = useParamState();
  const { pair, info } = usePair();
  const collection = findCollection(params.get('collection') ?? '');
  const raw = (params.get('type') ?? 'all') as ItemType | 'all';
  const type = raw !== 'all' && info.types.includes(raw) ? raw : 'all';
  const group = params.get('group') ?? '';
  const topic = params.get('topic') ?? '';
  const [newCount, setNewCount] = useState(20);
  const [session, setSession] = useState<Card[] | null>(null);
  const { map } = useProgress();
  const deckState = useAsync(
    () => (collection ? loadPairCards(pair, collection.types) : type === 'all' ? loadPairCards(pair) : loadPairCards(pair, [type])),
    [type, pair, collection?.id],
  );

  const deck = useMemo(
    () =>
      collection
        ? (deckState.data ?? []).filter(collection.match)
        : (deckState.data ?? []).filter((c) => (!group || cardGroup(c) === group) && (!topic || cardTopic(c) === topic)),
    [deckState.data, group, topic, collection],
  );

  const { due, fresh } = useMemo(
    () => ({ due: dueCards(deck, map, Date.now()), fresh: deck.filter((c) => (map[c.id]?.status ?? 'new') === 'new') }),
    [deck, map],
  );

  if (session) return <Session cards={session} onExit={() => setSession(null)} />;

  return (
    <div>
      <div className="page-head">
        <h1>Ôn tập bằng flashcard</h1>
        <Link className="btn btn-primary" to="/study?mode=today">
          Học hôm nay theo kế hoạch
        </Link>
      </div>
      <p className="muted">
        Lật thẻ rồi tự chấm <b>Quên / Khó / Nhớ / Dễ</b>. Hệ thống tự hẹn lịch ôn lại (ôn lặp ngắt quãng). Phím tắt: <kbd>Space</kbd> lật
        thẻ, <kbd>1</kbd>–<kbd>4</kbd> chấm điểm.
      </p>

      {collection ? (
        <div className="notice">
          Đang học nhóm <b>{collection.title}</b> ({deck.length} mục).{' '}
          <button className="btn btn-ghost btn-sm" onClick={() => update({ collection: '' })}>
            Bỏ chọn nhóm
          </button>
        </div>
      ) : (
        <DeckPicker type={type} group={group} topic={topic} cards={deckState.data ?? []} types={info.types} allowAll onChange={update} />
      )}

      {deckState.error && <ErrorBox message={deckState.error} />}
      {deckState.loading && !deckState.data ? (
        <Loading text="Đang tải bộ thẻ…" />
      ) : (
        <div className="study-options">
          <div className="study-box">
            <div className="study-num">{due.length}</div>
            <div className="muted">thẻ đến hạn ôn</div>
            <button className="btn btn-primary" disabled={!due.length} onClick={() => setSession(due)}>
              Ôn thẻ đến hạn
            </button>
          </div>
          {(type !== 'all' || collection) && (
            <div className="study-box">
              <div className="study-num">{fresh.length}</div>
              <div className="muted">thẻ chưa học</div>
              <div className="row">
                <select value={newCount} onChange={(e) => setNewCount(Number(e.target.value))} aria-label="Số thẻ mới">
                  {NEW_COUNT_OPTIONS.map((n) => (
                    <option key={n} value={n}>
                      {n} thẻ
                    </option>
                  ))}
                </select>
                <button className="btn btn-primary" disabled={!fresh.length} onClick={() => setSession(fresh.slice(0, newCount))}>
                  Học thẻ mới
                </button>
              </div>
            </div>
          )}
          {type === 'all' && !collection && !due.length && <p className="muted">Chọn một loại nội dung hoặc một nhóm từ để học thẻ mới.</p>}
        </div>
      )}
    </div>
  );
}

function Session({ cards, onExit }: { cards: Card[]; onExit: () => void }) {
  const { get, grade } = useProgress();
  const [queue, setQueue] = useState(cards);
  const [flipped, setFlipped] = useState(false);
  const [counts, setCounts] = useState([0, 0, 0, 0]);
  const card = queue[0];
  const remaining = new Set(queue.map((c) => c.id)).size;

  const answer = useCallback(
    (g: Grade) => {
      if (!card) return;
      grade(card.id, card.type, g);
      setCounts((c) => c.map((n, i) => (i === g ? n + 1 : n)));
      setQueue((q) => (g === 0 ? [...q.slice(1), q[0]] : q.slice(1)));
      setFlipped(false);
    },
    [card, grade],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, select, textarea')) return;
      if (!flipped && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault();
        setFlipped(true);
      } else if (flipped && ['1', '2', '3', '4'].includes(e.key)) {
        answer((Number(e.key) - 1) as Grade);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [flipped, answer]);

  if (!card) {
    return (
      <div className="session-done">
        <h1>Hoàn thành 🎉</h1>
        <p>Bạn đã ôn {cards.length} thẻ.</p>
        <div className="grade-summary">
          {GRADE_LABELS.map((l, i) => (
            <div key={l} className={`g g${i}`}>
              <b>{counts[i]}</b> {l}
            </div>
          ))}
        </div>
        <button className="btn btn-primary" onClick={onExit}>
          Quay lại
        </button>
      </div>
    );
  }

  const p = get(card.id, card.type);
  return (
    <div className="session">
      <div className="session-top">
        <button className="btn btn-ghost btn-sm" onClick={onExit}>
          ← Dừng
        </button>
        <span className="muted">
          {TYPE_LABELS[card.type]} · còn {remaining}/{cards.length}
        </span>
      </div>
      <div className="session-progress">
        <span style={{ width: `${((cards.length - remaining) / cards.length) * 100}%` }} />
      </div>

      <div className={`flashcard ${flipped ? 'flipped' : ''}`} onClick={() => !flipped && setFlipped(true)}>
        <CardFront card={card} />
        {flipped ? <CardBack card={card} /> : <div className="tap-hint muted">Bấm để lật thẻ</div>}
      </div>

      {flipped ? (
        <div className="grade-buttons">
          {GRADE_LABELS.map((l, i) => (
            <button key={l} className={`grade g${i}`} onClick={() => answer(i as Grade)}>
              <b>{l}</b>
              <small>{formatInterval(p, i as Grade)}</small>
            </button>
          ))}
        </div>
      ) : (
        <button className="btn btn-primary flip-btn" onClick={() => setFlipped(true)}>
          Lật thẻ
        </button>
      )}
    </div>
  );
}
