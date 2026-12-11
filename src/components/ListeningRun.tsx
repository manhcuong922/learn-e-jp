import { useCallback, useEffect, useRef, useState } from 'react';
import { checkDictation, type ListenMode, type ListenQuestion, type PracticeItem } from '../lib/practice';
import { RATE_NORMAL, RATE_SLOW, speak, type SpeechLang } from '../lib/speech';
import { Romaji } from './ui';

interface Props {
  mode: ListenMode;
  /** Chế độ chọn đáp án */
  questions: ListenQuestion[];
  /** Chế độ chép chính tả */
  items: PracticeItem[];
  voice: SpeechLang;
  onFinish: (score: number, total: number) => void;
  onExit: () => void;
}

function Answer({ item }: { item: PracticeItem }) {
  return (
    <div className="listen-answer">
      <div className={`big-word ${item.lang === 'ja' ? 'jp' : ''}`}>{item.written}</div>
      {item.reading && item.reading !== item.written && <div className="jp muted">{item.reading}</div>}
      <Romaji text={item.romaji} />
      <div className="meaning">{item.meaning}</div>
    </div>
  );
}

export default function ListeningRun({ mode, questions, items, voice, onFinish, onExit }: Props) {
  const total = mode === 'dictation' ? items.length : questions.length;
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [typed, setTyped] = useState('');
  const [checked, setChecked] = useState<boolean | null>(null);
  const [score, setScore] = useState(0);
  const finished = idx >= total;
  const item = mode === 'dictation' ? items[idx] : questions[idx]?.item;
  const answered = mode === 'dictation' ? checked !== null : picked !== null;
  const inputRef = useRef<HTMLInputElement>(null);
  const reported = useRef(false);

  const play = useCallback((rate = RATE_NORMAL) => item && speak(item.audio, voice, rate), [item, voice]);

  useEffect(() => {
    if (finished) return;
    play();
    inputRef.current?.focus();
  }, [idx, finished, play]);

  useEffect(() => {
    if (finished && !reported.current) {
      reported.current = true;
      onFinish(score, total);
    }
  }, [finished, score, total, onFinish]);

  const pick = (i: number) => {
    if (picked !== null || mode === 'dictation') return;
    setPicked(i);
    if (i === questions[idx].answer) setScore((s) => s + 1);
  };

  const check = () => {
    if (checked !== null || !item) return;
    const ok = checkDictation(typed, item);
    setChecked(ok);
    if (ok) setScore((s) => s + 1);
  };

  const next = () => {
    setPicked(null);
    setTyped('');
    setChecked(null);
    setIdx((n) => n + 1);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement).closest('input');
      if (finished) return;
      if (e.key === 'Enter') {
        if (answered) next();
        else if (mode === 'dictation') check();
        return;
      }
      if (typing) return;
      if (e.key === ' ') {
        e.preventDefault();
        play();
      } else if (mode !== 'dictation' && !answered && ['1', '2', '3', '4'].includes(e.key)) pick(Number(e.key) - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (finished) {
    return (
      <div className="session-done">
        <h1>
          {score}/{total} câu đúng
        </h1>
        <p className="muted">{score === total ? 'Tai nghe rất tốt!' : score >= total * 0.7 ? 'Tốt lắm!' : 'Nghe lại nhiều lần và luyện thêm nhé!'}</p>
        <button className="btn btn-primary" onClick={onExit}>
          Luyện lượt khác
        </button>
      </div>
    );
  }

  return (
    <div className="session">
      <div className="session-top">
        <button className="btn btn-ghost btn-sm" onClick={onExit}>
          ← Dừng
        </button>
        <span className="muted">
          Câu {idx + 1}/{total} · Đúng {score}
        </span>
      </div>
      <div className="session-progress">
        <span style={{ width: `${(idx / total) * 100}%` }} />
      </div>

      <div className="listen-box">
        <button className="play-btn" onClick={() => play()} aria-label="Nghe lại">
          🔊
        </button>
        <div className="row">
          <button className="btn btn-ghost btn-sm" onClick={() => play()}>
            Nghe lại <kbd>Space</kbd>
          </button>
          <button className="btn btn-ghost btn-sm" onClick={() => play(RATE_SLOW)}>
            🐢 Nghe chậm
          </button>
        </div>
        <div className="muted small">
          {mode === 'meaning' ? 'Nghĩa của từ/câu vừa nghe là gì?' : mode === 'word' ? 'Bạn vừa nghe thấy gì?' : 'Gõ lại từ vừa nghe'}
          {mode === 'dictation' && item?.lang === 'ja' && ' (chữ Nhật, kana hoặc romaji)'}
        </div>
      </div>

      {mode === 'dictation' ? (
        <div className="dictation">
          <input
            ref={inputRef}
            className={`dictation-input ${checked === true ? 'ok' : checked === false ? 'bad' : ''}`}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            disabled={checked !== null}
            placeholder="Gõ câu trả lời rồi nhấn Enter"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            lang={item?.lang === 'ja' ? 'ja' : 'en'}
          />
          {checked === null && (
            <button className="btn btn-primary" onClick={check} disabled={!typed.trim()}>
              Kiểm tra
            </button>
          )}
        </div>
      ) : (
        <div className="quiz-options">
          {questions[idx].options.map((o, i) => {
            const state = picked === null ? '' : i === questions[idx].answer ? 'correct' : i === picked ? 'wrong' : 'dim';
            const jp = item?.lang === 'ja' && mode === 'word';
            return (
              <button key={o} className={`quiz-option ${state} ${jp ? 'jp' : ''}`} onClick={() => pick(i)}>
                <span className="opt-key">{i + 1}</span>
                {o}
              </button>
            );
          })}
        </div>
      )}

      {answered && item && (
        <>
          {mode === 'dictation' && <div className={`verdict ${checked ? 'ok' : 'bad'}`}>{checked ? '✔ Chính xác!' : '✘ Chưa đúng — đáp án:'}</div>}
          <Answer item={item} />
          <button className="btn btn-primary flip-btn" onClick={next}>
            {idx + 1 < total ? 'Câu tiếp →' : 'Xem kết quả'}
          </button>
        </>
      )}
    </div>
  );
}
