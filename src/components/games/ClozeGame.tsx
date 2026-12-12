import { useEffect, useMemo, useRef, useState } from 'react';
import { shuffle } from '../../lib/data';
import { makeCloze, type Cloze, type GameTerm } from '../../lib/games';
import { useProgress } from '../../lib/progress';
import { GameDone, GameShell } from './GameShell';

const ROUNDS = 10;

interface Round {
  item: GameTerm;
  cloze: Cloze;
  options: string[];
  answer: number;
}

function buildRounds(items: GameTerm[]): Round[] {
  const usable = items.filter((t) => t.example).map((t) => ({ t, c: makeCloze(t.example!, t.term, t.lang) }));
  const ok = usable.filter((x): x is { t: GameTerm; c: Cloze } => !!x.c);
  return shuffle(ok)
    .slice(0, ROUNDS)
    .map(({ t, c }) => {
      const distractors: string[] = [];
      for (const o of shuffle(items)) {
        if (o.term !== t.term && !distractors.includes(o.term)) distractors.push(o.term);
        if (distractors.length === 3) break;
      }
      const options = shuffle([t.term, ...distractors]);
      return { item: t, cloze: c, options, answer: options.indexOf(t.term) };
    });
}

export const clozeCount = (items: GameTerm[]) => items.filter((t) => t.example && makeCloze(t.example, t.term, t.lang)).length;

interface Props {
  items: GameTerm[];
  onFinish: (score: number, total: number) => void;
  onExit: () => void;
}

/** Điền vào câu: câu ví dụ che từ cần học, chọn từ phù hợp (dạng gốc). Sai → thẻ vào lịch ôn. */
export default function ClozeGame({ items, onFinish, onExit }: Props) {
  const { grade } = useProgress();
  const [seed, setSeed] = useState(0);
  const rounds = useMemo(() => buildRounds(items), [items, seed]);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const reported = useRef(false);
  const finished = idx >= rounds.length;
  const r = rounds[idx];

  useEffect(() => {
    if (finished && !reported.current) {
      reported.current = true;
      onFinish(score, rounds.length);
    }
  }, [finished, score, rounds.length, onFinish]);

  if (finished) {
    return (
      <GameDone
        score={score}
        total={rounds.length}
        onRetry={() => {
          setSeed((s) => s + 1);
          setIdx(0);
          setScore(0);
          reported.current = false;
        }}
        onExit={onExit}
      />
    );
  }

  const pick = (i: number) => {
    if (picked !== null) return;
    setPicked(i);
    if (i === r.answer) setScore((s) => s + 1);
    else if (r.item.card) grade(r.item.card.id, r.item.card.type, 0);
  };
  const isJa = r.item.lang === 'ja';

  return (
    <GameShell title="Điền vào câu" progress={idx / rounds.length} status={`Câu ${idx + 1}/${rounds.length} · Đúng ${score}`} onExit={onExit}>
      <div className="listen-box">
        <div className="muted small">Chọn từ (dạng gốc) điền vào chỗ trống:</div>
        <div className={`cloze-sentence ${isJa ? 'jp' : ''}`}>
          {r.cloze.before}
          <span className={`cloze-blank ${picked !== null ? (picked === r.answer ? 'ok' : 'bad') : ''}`}>{picked !== null ? r.cloze.answer : '＿＿＿'}</span>
          {r.cloze.after}
        </div>
        {r.item.exampleTrans && <div className="muted small">{r.item.exampleTrans}</div>}
      </div>
      <div className="quiz-options">
        {r.options.map((o, i) => {
          const state = picked === null ? '' : i === r.answer ? 'correct' : i === picked ? 'wrong' : 'dim';
          return (
            <button key={o} className={`quiz-option ${state} ${isJa ? 'jp' : ''}`} onClick={() => pick(i)}>
              <span className="opt-key">{i + 1}</span>
              {o}
            </button>
          );
        })}
      </div>
      {picked !== null && (
        <>
          <div className="muted center small">
            {r.item.term} = {r.item.meaning}
          </div>
          <button className="btn btn-primary flip-btn" onClick={() => (setPicked(null), setIdx((i) => i + 1))}>
            {idx + 1 < rounds.length ? 'Câu tiếp →' : 'Xem kết quả'}
          </button>
        </>
      )}
    </GameShell>
  );
}
