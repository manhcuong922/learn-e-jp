import { useEffect, useRef, useState } from 'react';
import { CLOSE_SCORE, PASS_SCORE, pronunciationScore, type PracticeItem } from '../lib/practice';
import { listen, RATE_SLOW, recognitionErrorMessage, speak, type Listening, type SpeechLang } from '../lib/speech';
import { Romaji } from './ui';

const MAX_ATTEMPTS = 3;

interface Props {
  items: PracticeItem[];
  voice: SpeechLang;
  onFinish: (passed: number, total: number) => void;
  onExit: () => void;
}

interface Attempt {
  heard: string;
  score: number;
}

const verdictOf = (score: number) =>
  score >= PASS_SCORE ? { cls: 'ok', text: 'Tốt lắm! Phát âm rõ ràng.' } : score >= CLOSE_SCORE ? { cls: 'close', text: 'Gần đúng — nghe mẫu rồi thử lại.' } : { cls: 'bad', text: 'Chưa khớp — nghe chậm và nói lại.' };

export default function PronounceRun({ items, voice, onFinish, onExit }: Props) {
  const [idx, setIdx] = useState(0);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState('');
  const [best, setBest] = useState<number[]>([]);
  const session = useRef<Listening | null>(null);
  const reported = useRef(false);
  const item = items[idx];
  const finished = idx >= items.length;
  const bestNow = attempts.reduce((m, a) => Math.max(m, a.score), 0);
  const done = bestNow >= PASS_SCORE || attempts.length >= MAX_ATTEMPTS;
  const passed = best.filter((s) => s >= PASS_SCORE).length;

  useEffect(() => () => session.current?.stop(), []);

  useEffect(() => {
    if (finished && !reported.current) {
      reported.current = true;
      onFinish(passed, items.length);
    }
  }, [finished, passed, items.length, onFinish]);

  const record = async () => {
    if (recording || done || !item) return;
    setError('');
    setRecording(true);
    const s = listen(item.lang === 'ja' ? 'ja-JP' : 'en-US');
    session.current = s;
    try {
      const heard = await s.result;
      if (!heard.length) {
        setError(recognitionErrorMessage('no-speech'));
        return;
      }
      setAttempts((a) => [...a, { heard: heard[0], score: pronunciationScore(heard, item) }]);
    } catch (e) {
      setError(recognitionErrorMessage(e instanceof Error ? e.message : String(e)));
    } finally {
      setRecording(false);
      session.current = null;
    }
  };

  const next = () => {
    setBest((b) => [...b, bestNow]);
    setAttempts([]);
    setError('');
    setIdx((n) => n + 1);
  };

  if (finished) {
    const avg = best.length ? Math.round(best.reduce((a, b) => a + b, 0) / best.length) : 0;
    return (
      <div className="session-done">
        <h1>
          {passed}/{items.length} đạt · điểm TB {avg}
        </h1>
        <p className="muted">{avg >= PASS_SCORE ? 'Phát âm rất tốt!' : 'Nghe mẫu nhiều lần, nói chậm và rõ từng âm.'}</p>
        <button className="btn btn-primary" onClick={onExit}>
          Luyện lượt khác
        </button>
      </div>
    );
  }

  const last = attempts[attempts.length - 1];
  const verdict = last ? verdictOf(last.score) : null;

  return (
    <div className="session">
      <div className="session-top">
        <button className="btn btn-ghost btn-sm" onClick={onExit}>
          ← Dừng
        </button>
        <span className="muted">
          {idx + 1}/{items.length} · Đạt {passed}
        </span>
      </div>
      <div className="session-progress">
        <span style={{ width: `${(idx / items.length) * 100}%` }} />
      </div>

      <div className="pronounce-card">
        <div className={`pron-text ${item.lang === 'ja' ? 'jp' : ''} ${item.written.length > 14 ? 'long' : ''}`}>{item.written}</div>
        {item.reading && item.reading !== item.written && <div className="jp muted">{item.reading}</div>}
        <Romaji text={item.romaji} />
        <div className="muted">{item.meaning}</div>
        <div className="row center-row">
          <button className="btn btn-ghost btn-sm" onClick={() => speak(item.audio, voice)}>
            🔊 Nghe mẫu
          </button>
          <button className="btn btn-ghost btn-sm" onClick={() => speak(item.audio, voice, RATE_SLOW)}>
            🐢 Nghe chậm
          </button>
        </div>
      </div>

      <div className="mic-area">
        <button
          className={`mic-btn ${recording ? 'recording' : ''}`}
          onClick={recording ? () => session.current?.stop() : record}
          disabled={done && !recording}
          aria-label={recording ? 'Dừng ghi âm' : 'Bấm để nói'}
        >
          🎤
        </button>
        <div className="muted small">
          {recording ? 'Đang nghe… hãy nói ngay' : done ? '' : `Bấm micro rồi đọc to (lần ${attempts.length + 1}/${MAX_ATTEMPTS})`}
        </div>
      </div>

      {error && <div className="notice">{error}</div>}
      {last && verdict && (
        <div className={`pron-result ${verdict.cls}`}>
          <div className="pron-score">{last.score}</div>
          <div>
            <div className="small muted">Máy nghe được</div>
            <div className={item.lang === 'ja' ? 'jp' : ''}>“{last.heard}”</div>
            <div className="small">{verdict.text}</div>
          </div>
        </div>
      )}
      {(done || attempts.length > 0) && (
        <button className="btn btn-primary flip-btn" onClick={next}>
          {idx + 1 < items.length ? 'Từ tiếp →' : 'Xem kết quả'}
        </button>
      )}
    </div>
  );
}
