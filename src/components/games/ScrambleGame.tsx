import { useEffect, useMemo, useRef, useState } from 'react';
import { shuffle } from '../../lib/data';
import { isScrambleCorrect, makeScramble, type GameTerm, type Scramble } from '../../lib/games';
import { speak } from '../../lib/speech';
import { GameDone, GameShell } from './GameShell';

const ROUNDS = 8;

interface Round {
  item: GameTerm;
  s: Scramble;
}

function buildRounds(items: GameTerm[]): Round[] {
  const out: Round[] = [];
  for (const t of shuffle(items)) {
    if (!t.example) continue;
    const s = makeScramble(t.example, t.lang);
    if (s) out.push({ item: t, s });
    if (out.length === ROUNDS) break;
  }
  return out;
}

export const scrambleCount = (items: GameTerm[]) => items.filter((t) => t.example && makeScramble(t.example, t.lang)).length;

interface Props {
  items: GameTerm[];
  onFinish: (score: number, total: number) => void;
  onExit: () => void;
}

/** Sắp xếp câu: bấm các mảnh theo đúng thứ tự để tạo lại câu ví dụ. */
export default function ScrambleGame({ items, onFinish, onExit }: Props) {
  const [seed, setSeed] = useState(0);
  const rounds = useMemo(() => buildRounds(items), [items, seed]);
  const [idx, setIdx] = useState(0);
  const [chosen, setChosen] = useState<number[]>([]);
  const [result, setResult] = useState<boolean | null>(null);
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

  const isJa = r.item.lang === 'ja';
  const textOf = (id: number) => r.s.pieces.find((p) => p.id === id)!.text;
  const sep = isJa ? '' : ' ';
  const check = () => {
    const ok = isScrambleCorrect(r.s, chosen.map(textOf));
    setResult(ok);
    if (ok) setScore((s) => s + 1);
    speak(r.s.original.join(sep), isJa ? 'ja-JP' : 'en-GB');
  };
  const next = () => {
    setIdx((i) => i + 1);
    setChosen([]);
    setResult(null);
  };

  return (
    <GameShell title="Sắp xếp câu" progress={idx / rounds.length} status={`Câu ${idx + 1}/${rounds.length} · Đúng ${score}`} onExit={onExit}>
      <div className="listen-box">
        <div className="muted small">Bấm các mảnh theo đúng thứ tự để tạo thành câu{r.item.exampleTrans ? ':' : '.'}</div>
        {r.item.exampleTrans && <div className="typing-meaning small-meaning">{r.item.exampleTrans}</div>}
        <div className={`scramble-answer ${isJa ? 'jp' : ''} ${result === true ? 'ok' : result === false ? 'bad' : ''}`}>
          {chosen.length === 0 && <span className="muted small">Câu của bạn sẽ hiện ở đây</span>}
          {chosen.map((id, i) => (
            <button key={`${id}-${i}`} className="piece placed" disabled={result !== null} onClick={() => setChosen((c) => c.filter((_, k) => k !== i))}>
              {textOf(id)}
            </button>
          ))}
        </div>
      </div>
      <div className={`scramble-pieces ${isJa ? 'jp' : ''}`}>
        {r.s.pieces.map((p) => (
          <button key={p.id} className="piece" disabled={chosen.includes(p.id) || result !== null} onClick={() => setChosen((c) => [...c, p.id])}>
            {p.text}
          </button>
        ))}
      </div>
      {result === null ? (
        <div className="row">
          <button className="btn btn-ghost" onClick={() => setChosen([])} disabled={!chosen.length}>
            Xóa
          </button>
          <button className="btn btn-primary" onClick={check} disabled={chosen.length !== r.s.pieces.length}>
            Kiểm tra
          </button>
        </div>
      ) : (
        <>
          <div className={`verdict ${result ? 'ok' : 'bad'}`}>{result ? '✔ Chính xác!' : '✘ Chưa đúng — câu đúng:'}</div>
          <div className={`listen-answer ${isJa ? 'jp' : ''}`}>{r.s.original.join(sep)}</div>
          <button className="btn btn-primary flip-btn" onClick={next}>
            {idx + 1 < rounds.length ? 'Câu tiếp →' : 'Xem kết quả'}
          </button>
        </>
      )}
    </GameShell>
  );
}
