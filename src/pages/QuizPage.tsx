import { useEffect, useMemo, useRef, useState } from 'react';
import { cardGroup, cardTopic, useAsync } from '../lib/data';
import { useProgress } from '../lib/progress';
import { loadPairCards, usePair } from '../lib/pair';
import { buildQuestions, QUESTIONS_PER_QUIZ as QUESTIONS, type Question } from '../lib/quiz';
import type { ItemType } from '../lib/types';
import { ErrorBox, Loading, SpeakButton } from '../components/ui';
import DeckPicker from '../components/DeckPicker';
import { useParamState } from '../components/filters';

export default function QuizPage() {
  const [params, update] = useParamState();
  const { pair, info } = usePair();
  const raw = params.get('type') as ItemType | null;
  const type = raw && info.types.includes(raw) ? raw : info.types[0];
  const group = params.get('group') ?? '';
  const topic = params.get('topic') ?? '';
  const [questions, setQuestions] = useState<Question[] | null>(null);
  const pool = useAsync(() => loadPairCards(pair, [type]), [type, pair]);

  const deck = useMemo(
    () => (pool.data ?? []).filter((c) => (!group || cardGroup(c) === group) && (!topic || cardTopic(c) === topic)),
    [pool.data, group, topic],
  );

  if (questions) {
    return <QuizRun questions={questions} type={type} group={group || 'Tất cả'} onExit={() => setQuestions(null)} />;
  }

  return (
    <div>
      <div className="page-head">
        <h1>Quiz trắc nghiệm</h1>
      </div>
      <p className="muted">{QUESTIONS} câu mỗi lượt. Câu trả lời sai sẽ được đưa vào danh sách ôn tập.</p>
      <DeckPicker
        type={type}
        group={group}
        topic={topic}
        cards={pool.data ?? []}
        types={info.types}
        onChange={update}
      />
      {pool.error && <ErrorBox message={pool.error} />}
      {pool.loading && !pool.data ? (
        <Loading />
      ) : (
        <button className="btn btn-primary" disabled={deck.length < 4} onClick={() => setQuestions(buildQuestions(deck, pool.data ?? [], pair))}>
          Bắt đầu ({deck.length} mục)
        </button>
      )}
    </div>
  );
}

function QuizRun({ questions, type, group, onExit }: { questions: Question[]; type: ItemType; group: string; onExit: () => void }) {
  const { grade, addQuizResult } = useProgress();
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const saved = useRef(false);
  const q = questions[idx];
  const finished = idx >= questions.length;

  useEffect(() => {
    if (finished && !saved.current) {
      saved.current = true;
      addQuizResult({ kind: type, group, score, total: questions.length, createdAt: Date.now() });
    }
  }, [finished, addQuizResult, type, group, score, questions.length]);

  const pick = (i: number) => {
    if (picked !== null) return;
    setPicked(i);
    if (i === q.answer) setScore((s) => s + 1);
    else grade(q.card.id, q.card.type, 0);
  };

  const next = () => {
    setPicked(null);
    setIdx((n) => n + 1);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (finished) return;
      if (picked === null && ['1', '2', '3', '4'].includes(e.key)) pick(Number(e.key) - 1);
      else if (picked !== null && e.key === 'Enter') next();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (finished) {
    return (
      <div className="session-done">
        <h1>
          {score}/{questions.length} câu đúng
        </h1>
        <p className="muted">{score === questions.length ? 'Xuất sắc!' : score >= questions.length * 0.7 ? 'Tốt lắm!' : 'Cố gắng thêm nhé!'}</p>
        <button className="btn btn-primary" onClick={onExit}>
          Làm lượt khác
        </button>
      </div>
    );
  }

  const speakLang = q.promptJp ? 'ja-JP' : (type === 'ielts' || type === 'english') && !q.reverse ? 'en-GB' : null;
  return (
    <div className="session">
      <div className="session-top">
        <button className="btn btn-ghost btn-sm" onClick={onExit}>
          ← Dừng
        </button>
        <span className="muted">
          Câu {idx + 1}/{questions.length} · Đúng {score}
        </span>
      </div>
      <div className="session-progress">
        <span style={{ width: `${(idx / questions.length) * 100}%` }} />
      </div>

      <div className="quiz-prompt">
        <div className={`quiz-q ${q.promptJp ? 'jp' : ''} ${q.prompt.length > 14 ? 'long' : ''}`}>
          {q.prompt} {speakLang && <SpeakButton text={q.prompt.replace(/\(.*?\)/g, '')} lang={speakLang} />}
        </div>
        <div className="muted">{q.hint}</div>
      </div>

      <div className="quiz-options">
        {q.options.map((o, i) => {
          const state = picked === null ? '' : i === q.answer ? 'correct' : i === picked ? 'wrong' : 'dim';
          return (
            <button key={i} className={`quiz-option ${state} ${q.optionsJp ? 'jp' : ''}`} onClick={() => pick(i)}>
              <span className="opt-key">{i + 1}</span>
              {o}
            </button>
          );
        })}
      </div>

      {picked !== null && (
        <button className="btn btn-primary flip-btn" onClick={next}>
          {idx + 1 < questions.length ? 'Câu tiếp →' : 'Xem kết quả'}
        </button>
      )}
    </div>
  );
}
