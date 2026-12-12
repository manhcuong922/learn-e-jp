import { useEffect, useMemo, useRef, useState } from 'react';
import { shuffle } from '../../lib/data';
import { checkDictation, type PracticeItem } from '../../lib/practice';
import { useProgress } from '../../lib/progress';
import { Romaji, SpeakButton } from '../ui';
import { GameDone, GameShell } from './GameShell';

const ROUNDS = 10;

interface Props {
  items: PracticeItem[];
  onFinish: (score: number, total: number) => void;
  onExit: () => void;
}

/** Gõ từ: xem nghĩa → tự gõ lại từ (nhớ chủ động). Sai → thẻ vào lịch ôn. */
export default function TypingGame({ items, onFinish, onExit }: Props) {
  const { grade } = useProgress();
  const [seed, setSeed] = useState(0);
  const list = useMemo(() => shuffle(items).slice(0, ROUNDS), [items, seed]);
  const [idx, setIdx] = useState(0);
  const [typed, setTyped] = useState('');
  const [result, setResult] = useState<boolean | null>(null);
  const [hint, setHint] = useState(false);
  const [score, setScore] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const reported = useRef(false);
  const item = list[idx];
  const finished = idx >= list.length;

  useEffect(() => inputRef.current?.focus(), [idx]);

  // Đã có kết quả: lần nhấn Enter kế tiếp mới chuyển câu (lần Enter để kiểm tra không bị tính)
  useEffect(() => {
    if (result === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.repeat) return;
      e.preventDefault();
      setIdx((i) => i + 1);
      setTyped('');
      setResult(null);
      setHint(false);
    };
    const t = setTimeout(() => window.addEventListener('keydown', onKey), 0);
    return () => {
      clearTimeout(t);
      window.removeEventListener('keydown', onKey);
    };
  }, [result]);
  useEffect(() => {
    if (finished && !reported.current) {
      reported.current = true;
      onFinish(score, list.length);
    }
  }, [finished, score, list.length, onFinish]);

  if (finished) {
    return (
      <GameDone
        score={score}
        total={list.length}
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

  const check = () => {
    if (result !== null || !typed.trim()) return;
    const ok = checkDictation(typed, item);
    setResult(ok);
    if (ok) setScore((s) => s + 1);
    else grade(item.card.id, item.card.type, 0);
  };
  const next = () => {
    setIdx((i) => i + 1);
    setTyped('');
    setResult(null);
    setHint(false);
  };
  const hintText = item.lang === 'ja' && item.romaji ? item.romaji : item.written;

  return (
    <GameShell title="Gõ từ" progress={idx / list.length} status={`Câu ${idx + 1}/${list.length} · Đúng ${score}`} onExit={onExit}>
      <div className="listen-box">
        <div className="muted small">Gõ {item.lang === 'ja' ? 'từ tiếng Nhật (chữ Nhật, kana hoặc romaji)' : 'từ tiếng Anh'} có nghĩa:</div>
        <div className="typing-meaning">{item.meaning}</div>
        {hint && (
          <div className="muted">
            Gợi ý: <b>{hintText.slice(0, 1)}</b>
            {'＿'.repeat(Math.max(0, Math.min(12, hintText.length - 1)))} ({hintText.length} ký tự)
          </div>
        )}
      </div>
      <div className="dictation">
        <input
          ref={inputRef}
          className={`dictation-input ${result === true ? 'ok' : result === false ? 'bad' : ''}`}
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && result === null && check()}
          disabled={result !== null}
          placeholder="Gõ câu trả lời rồi nhấn Enter"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          lang={item.lang}
        />
        {result === null && (
          <>
            <button className="btn btn-ghost" onClick={() => setHint(true)} disabled={hint}>
              Gợi ý
            </button>
            <button className="btn btn-primary" onClick={check} disabled={!typed.trim()}>
              Kiểm tra
            </button>
          </>
        )}
      </div>
      {result !== null && (
        <>
          <div className={`verdict ${result ? 'ok' : 'bad'}`}>{result ? '✔ Chính xác!' : '✘ Chưa đúng — đáp án:'}</div>
          <div className="listen-answer">
            <div className={`big-word ${item.lang === 'ja' ? 'jp' : ''}`}>
              {item.written} <SpeakButton text={item.audio} lang={item.lang === 'ja' ? 'ja-JP' : 'en-GB'} />
            </div>
            {item.reading && item.reading !== item.written && <div className="jp muted">{item.reading}</div>}
            <Romaji text={item.romaji} />
          </div>
          <button className="btn btn-primary flip-btn" onClick={next}>
            {idx + 1 < list.length ? 'Câu tiếp →' : 'Xem kết quả'}
          </button>
        </>
      )}
    </GameShell>
  );
}
