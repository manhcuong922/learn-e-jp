import { useCallback, useEffect, useMemo, useState } from 'react';
import { cardGroup, cardTopic, loadAllCards, loadCards, useAsync } from '../lib/data';
import { useProgress } from '../lib/progress';
import { formatInterval, GRADE_LABELS, isDue, type Grade } from '../lib/srs';
import { TYPE_LABELS, type Card, type ItemType } from '../lib/types';
import { ErrorBox, Loading } from '../components/ui';
import { CardBack, CardFront } from '../components/ItemViews';
import DeckPicker from '../components/DeckPicker';
import { useParamState } from './VocabPage';

export default function StudyPage() {
  const [params, update] = useParamState();
  const type = (params.get('type') ?? 'all') as ItemType | 'all';
  const group = params.get('group') ?? '';
  const topic = params.get('topic') ?? '';
  const [newCount, setNewCount] = useState(20);
  const [session, setSession] = useState<Card[] | null>(null);
  const { map } = useProgress();
  const deckState = useAsync(() => (type === 'all' ? loadAllCards() : loadCards(type)), [type]);

  const deck = useMemo(
    () => (deckState.data ?? []).filter((c) => (!group || cardGroup(c) === group) && (!topic || cardTopic(c) === topic)),
    [deckState.data, group, topic],
  );

  const { due, fresh } = useMemo(() => {
    const now = Date.now();
    const due = deck.filter((c) => map[c.id] && isDue(map[c.id], now)).sort((a, b) => map[a.id].dueAt - map[b.id].dueAt);
    const fresh = deck.filter((c) => (map[c.id]?.status ?? 'new') === 'new');
    return { due, fresh };
  }, [deck, map]);

  if (session) return <Session cards={session} onExit={() => setSession(null)} />;

  return (
    <div>
      <div className="page-head">
        <h1>Ôn tập bằng flashcard</h1>
      </div>
      <p className="muted">
        Lật thẻ rồi tự chấm <b>Quên / Khó / Nhớ / Dễ</b>. Hệ thống tự hẹn lịch ôn lại (ôn lặp ngắt quãng). Phím tắt: <kbd>Space</kbd> lật
        thẻ, <kbd>1</kbd>–<kbd>4</kbd> chấm điểm.
      </p>

      <DeckPicker type={type} group={group} topic={topic} cards={deckState.data ?? []} allowAll onChange={update} />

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
          {type !== 'all' && (
            <div className="study-box">
              <div className="study-num">{fresh.length}</div>
              <div className="muted">thẻ chưa học</div>
              <div className="row">
                <select value={newCount} onChange={(e) => setNewCount(Number(e.target.value))} aria-label="Số thẻ mới">
                  {[10, 20, 30, 50].map((n) => (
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
          {type === 'all' && !due.length && <p className="muted">Chọn một loại nội dung để học thẻ mới.</p>}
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
