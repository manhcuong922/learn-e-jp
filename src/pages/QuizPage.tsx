import { useEffect, useMemo, useRef, useState } from 'react';
import { cardGroup, cardTopic, loadCards, shuffle, useAsync } from '../lib/data';
import { useProgress } from '../lib/progress';
import type { Card, GrammarJp, Ielts, ItemType, Kanji, Vocab } from '../lib/types';
import { ErrorBox, Loading, SpeakButton } from '../components/ui';
import DeckPicker from '../components/DeckPicker';
import { useParamState } from './VocabPage';

const QUESTIONS = 10;

interface Question {
  card: Card;
  prompt: string;
  promptJp: boolean;
  hint: string;
  options: string[];
  optionsJp: boolean;
  answer: number;
}

/** Trả về [câu hỏi, đáp án, gợi ý, câu hỏi là tiếng Nhật?, đáp án là tiếng Nhật?] */
function describe(card: Card, reverse: boolean): [string, (c: Card) => string, string, boolean, boolean] {
  switch (card.type) {
    case 'vocab': {
      const v = card.item as Vocab;
      return reverse
        ? [v.vi, (c) => (c.item as Vocab).word, 'Từ tiếng Nhật nào có nghĩa này?', false, true]
        : [v.word, (c) => (c.item as Vocab).vi, v.reading !== v.word ? v.reading : 'Nghĩa của từ này là gì?', true, false];
    }
    case 'kanji': {
      const k = card.item as Kanji;
      return [k.kanji, (c) => `${(c.item as Kanji).hanViet} – ${(c.item as Kanji).vi}`, 'Âm Hán Việt và nghĩa của chữ này?', true, false];
    }
    case 'grammar': {
      const g = card.item as GrammarJp;
      return [g.exJp, (c) => (c.item as GrammarJp).pattern, `Câu ví dụ dùng mẫu nào? (${g.exVi})`, true, true];
    }
    case 'ielts': {
      const w = card.item as Ielts;
      return reverse
        ? [w.vi, (c) => (c.item as Ielts).word, 'Từ tiếng Anh nào có nghĩa này?', false, false]
        : [w.word, (c) => (c.item as Ielts).vi, w.ipa, false, false];
    }
  }
}

function buildQuestions(deck: Card[], pool: Card[]): Question[] {
  const usable = deck.filter((c) => c.type !== 'grammar' || (c.item as GrammarJp).exJp);
  return shuffle(usable)
    .slice(0, QUESTIONS)
    .map((card) => {
      const reverse = (card.type === 'vocab' || card.type === 'ielts') && Math.random() < 0.5;
      const [prompt, textOf, hint, promptJp, optionsJp] = describe(card, reverse);
      const correct = textOf(card);
      const source = deck.length >= 8 ? deck : pool;
      const distractors: string[] = [];
      for (const c of shuffle(source)) {
        const t = textOf(c);
        if (t && t !== correct && !distractors.includes(t)) distractors.push(t);
        if (distractors.length === 3) break;
      }
      const options = shuffle([correct, ...distractors]);
      return { card, prompt, promptJp, hint, options, optionsJp, answer: options.indexOf(correct) };
    });
}

export default function QuizPage() {
  const [params, update] = useParamState();
  const type = (params.get('type') ?? 'vocab') as ItemType;
  const group = params.get('group') ?? '';
  const topic = params.get('topic') ?? '';
  const [questions, setQuestions] = useState<Question[] | null>(null);
  const pool = useAsync(() => loadCards(type), [type]);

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
        onChange={update}
      />
      {pool.error && <ErrorBox message={pool.error} />}
      {pool.loading && !pool.data ? (
        <Loading />
      ) : (
        <button className="btn btn-primary" disabled={deck.length < 4} onClick={() => setQuestions(buildQuestions(deck, pool.data ?? []))}>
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

  const speakLang = q.promptJp ? 'ja-JP' : type === 'ielts' ? 'en-GB' : null;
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
