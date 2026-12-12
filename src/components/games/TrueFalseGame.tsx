import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { buildTrueFalse, type GameTerm } from '../../lib/games';
import { GameDone, GameShell } from './GameShell';

const SECONDS = 60;

interface Props {
  items: GameTerm[];
  onFinish: (score: number, total: number) => void;
  onExit: () => void;
}

/** Đúng / Sai nhanh: 60 giây, từ và nghĩa có khớp không. Phím ← = Đúng, → = Sai. */
export default function TrueFalseGame({ items, onFinish, onExit }: Props) {
  const [seed, setSeed] = useState(0);
  const rounds = useMemo(() => buildTrueFalse(items, 120), [items, seed]);
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [answered, setAnswered] = useState(0);
  const [flash, setFlash] = useState<'ok' | 'bad' | null>(null);
  const [left, setLeft] = useState(SECONDS);
  const reported = useRef(false);
  const finished = left <= 0 || idx >= rounds.length;
  const r = rounds[idx];

  useEffect(() => {
    if (finished) return;
    const t = setInterval(() => setLeft((s) => s - 1), 1000);
    return () => clearInterval(t);
  }, [finished]);

  useEffect(() => {
    if (finished && !reported.current) {
      reported.current = true;
      onFinish(score, answered);
    }
  }, [finished, score, answered, onFinish]);

  const answer = useCallback(
    (sayTrue: boolean) => {
      if (finished || !r) return;
      const ok = sayTrue === r.isTrue;
      if (ok) setScore((s) => s + 1);
      setAnswered((a) => a + 1);
      setFlash(ok ? 'ok' : 'bad');
      setTimeout(() => setFlash(null), 250);
      setIdx((i) => i + 1);
    },
    [finished, r],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') answer(true);
      else if (e.key === 'ArrowRight') answer(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [answer]);

  if (finished) {
    return (
      <GameDone
        score={score}
        total={answered}
        note={`Trả lời ${answered} câu trong ${SECONDS} giây, đúng ${score}.`}
        onRetry={() => {
          setSeed((s) => s + 1);
          setIdx(0);
          setScore(0);
          setAnswered(0);
          setLeft(SECONDS);
          reported.current = false;
        }}
        onExit={onExit}
      />
    );
  }

  return (
    <GameShell title="Đúng / Sai nhanh" progress={1 - left / SECONDS} status={`⏱ ${left}s · Đúng ${score}/${answered}`} onExit={onExit}>
      <div className={`tf-card ${flash ?? ''}`}>
        <div className={`tf-term ${r.item.lang === 'ja' ? 'jp' : ''}`}>{r.item.term}</div>
        {r.item.reading && r.item.reading !== r.item.term && <div className="jp muted">{r.item.reading}</div>}
        <div className="tf-eq">=</div>
        <div className="tf-meaning">{r.shown}</div>
      </div>
      <div className="tf-buttons">
        <button className="btn tf-yes" onClick={() => answer(true)}>
          ✔ Đúng <kbd>←</kbd>
        </button>
        <button className="btn tf-no" onClick={() => answer(false)}>
          ✘ Sai <kbd>→</kbd>
        </button>
      </div>
    </GameShell>
  );
}
