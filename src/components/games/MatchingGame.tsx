import { useEffect, useMemo, useRef, useState } from 'react';
import { buildMatching, type GameTerm } from '../../lib/games';
import { GameDone, GameShell } from './GameShell';

const ROUNDS = 3;
const PAIRS = 6;

interface Props {
  items: GameTerm[];
  onFinish: (score: number, total: number) => void;
  onExit: () => void;
}

/** Ghép cặp: chọn một từ rồi chọn nghĩa đúng; 3 lượt × 6 cặp, tính giờ và số lần sai. */
export default function MatchingGame({ items, onFinish, onExit }: Props) {
  const [seed, setSeed] = useState(0);
  const rounds = useMemo(() => Array.from({ length: ROUNDS }, () => buildMatching(items, PAIRS)), [items, seed]);
  const [round, setRound] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [done, setDone] = useState<Set<string>>(new Set());
  const [wrong, setWrong] = useState<string | null>(null);
  const [mistakes, setMistakes] = useState(0);
  /** Từ đã chọn sai ít nhất một lần (không tính là ghép đúng ngay lần đầu) */
  const [missed, setMissed] = useState<Set<string>>(new Set());
  const [start, setStart] = useState(() => Date.now());
  const [now, setNow] = useState(Date.now());
  const reported = useRef(false);
  const current = rounds[round];
  const total = rounds.reduce((s, r) => s + r.left.length, 0);
  const finished = round >= ROUNDS;

  useEffect(() => {
    if (finished) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [finished]);

  useEffect(() => {
    if (finished && !reported.current) {
      reported.current = true;
      onFinish(total - missed.size, total);
    }
  }, [finished, total, missed, onFinish]);

  if (finished) {
    const secs = Math.round((now - start) / 1000);
    return (
      <GameDone
        score={total - missed.size}
        total={total}
        note={`${total - missed.size}/${total} cặp đúng ngay lần đầu · ${secs} giây · sai ${mistakes} lần.`}
        onRetry={() => {
          setSeed((s) => s + 1);
          setRound(0);
          setDone(new Set());
          setMistakes(0);
          setMissed(new Set());
          setStart(Date.now());
          reported.current = false;
        }}
        onExit={onExit}
      />
    );
  }

  const chooseMeaning = (id: string) => {
    if (!picked || done.has(id)) return;
    if (id === picked) {
      const next = new Set(done).add(id);
      setDone(next);
      setPicked(null);
      if (next.size === current.left.length) {
        setTimeout(() => {
          setRound((r) => r + 1);
          setDone(new Set());
        }, 350);
      }
    } else {
      setMistakes((m) => m + 1);
      setMissed((s) => new Set(s).add(picked));
      setWrong(id);
      setTimeout(() => setWrong(null), 400);
    }
  };

  return (
    <GameShell
      title="Ghép cặp"
      progress={(round * PAIRS + done.size) / total}
      status={`Lượt ${round + 1}/${ROUNDS} · Sai ${mistakes} · ${Math.round((now - start) / 1000)}s`}
      onExit={onExit}
    >
      <p className="muted small center">Chọn một từ ở cột trái, rồi chọn nghĩa đúng ở cột phải.</p>
      <div className="match-grid">
        <div className="match-col">
          {current.left.map((t) => (
            <button
              key={t.id}
              className={`match-item ${t.lang === 'ja' ? 'jp' : ''} ${done.has(t.id) ? 'matched' : ''} ${picked === t.id ? 'picked' : ''}`}
              disabled={done.has(t.id)}
              onClick={() => setPicked(t.id)}
            >
              {t.term}
              {t.reading && t.reading !== t.term && <small className="muted"> {t.reading}</small>}
            </button>
          ))}
        </div>
        <div className="match-col">
          {current.right.map((t) => (
            <button
              key={t.id}
              className={`match-item meaning ${done.has(t.id) ? 'matched' : ''} ${wrong === t.id ? 'wrong' : ''}`}
              disabled={done.has(t.id)}
              onClick={() => chooseMeaning(t.id)}
            >
              {t.meaning}
            </button>
          ))}
        </div>
      </div>
    </GameShell>
  );
}
