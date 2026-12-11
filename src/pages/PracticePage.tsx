import { useCallback, useEffect, useMemo, useState } from 'react';
import { loadCardsOf, shuffle, useAsync } from '../lib/data';
import { usePair } from '../lib/pair';
import { useProgress } from '../lib/progress';
import {
  buildListening,
  PRACTICE_PER_ROUND,
  practiceLangsFor,
  practiceTypes,
  toPracticeItem,
  type ListenMode,
  type ListenQuestion,
  type PracticeItem,
  type PracticeLang,
  type PracticeUnit,
} from '../lib/practice';
import { hasVoice, onVoicesChanged, recognitionSupported, speechSupported, type SpeechLang } from '../lib/speech';
import { ENGLISH_LEVELS, LEVELS } from '../lib/types';
import { ErrorBox, Loading, Segmented } from '../components/ui';
import { useParamState } from '../components/filters';
import ListeningRun from '../components/ListeningRun';
import PronounceRun from '../components/PronounceRun';

type Tab = 'listen' | 'speak';

const VOICE: Record<PracticeLang, SpeechLang> = { ja: 'ja-JP', en: 'en-GB' };
const LANG_LABEL: Record<PracticeLang, string> = { ja: 'Tiếng Nhật', en: 'Tiếng Anh' };
const LEVELS_OF: Record<PracticeLang, readonly string[]> = { ja: LEVELS, en: [...ENGLISH_LEVELS, 'IELTS'] };
/** Lọc "Cấp độ" = "Cụm từ": chỉ luyện khối cụm từ */
const PHRASES = 'phrases';
const MODE_LABEL: Record<ListenMode, string> = { meaning: 'Nghe – chọn nghĩa', word: 'Nghe – chọn từ', dictation: 'Chép chính tả' };

type Run =
  | { tab: 'listen'; mode: ListenMode; questions: ListenQuestion[]; items: PracticeItem[] }
  | { tab: 'speak'; items: PracticeItem[] };

function useVoiceReady(lang: SpeechLang) {
  const [ready, setReady] = useState(() => hasVoice(lang));
  useEffect(() => {
    setReady(hasVoice(lang));
    return onVoicesChanged(() => setReady(hasVoice(lang)));
  }, [lang]);
  return ready;
}

export default function PracticePage() {
  const [params, update] = useParamState();
  const { pair } = usePair();
  const { addQuizResult } = useProgress();
  const langs = practiceLangsFor(pair);
  const lang = (langs.includes(params.get('lang') as PracticeLang) ? params.get('lang') : langs[0]) as PracticeLang;
  const tab = (params.get('tab') === 'speak' ? 'speak' : 'listen') as Tab;
  const level = params.get('level') ?? '';
  const mode = (params.get('mode') as ListenMode) || 'meaning';
  const unit: PracticeUnit = mode === 'dictation' ? 'word' : params.get('unit') === 'sentence' ? 'sentence' : 'word';
  const [run, setRun] = useState<Run | null>(null);
  const voiceReady = useVoiceReady(VOICE[lang]);
  const cards = useAsync(() => loadCardsOf(practiceTypes(lang)), [lang]);

  const pool = useMemo(
    () =>
      (cards.data ?? [])
        .filter((c) => (level === PHRASES ? c.type === 'phrase' : !level || (c.item as { level?: string }).level === level))
        .map((c) => toPracticeItem(c, unit, pair))
        .filter((x): x is PracticeItem => !!x && x.lang === lang),
    [cards.data, level, unit, pair, lang],
  );

  const start = () => {
    if (tab === 'speak') setRun({ tab, items: shuffle(pool).slice(0, PRACTICE_PER_ROUND) });
    else if (mode === 'dictation') setRun({ tab, mode, questions: [], items: shuffle(pool).slice(0, PRACTICE_PER_ROUND) });
    else setRun({ tab, mode, questions: buildListening(pool, pool, mode), items: [] });
  };

  const finish = useCallback(
    (score: number, total: number) => {
      const what = tab === 'speak' ? 'Phát âm' : `Luyện nghe · ${MODE_LABEL[mode]}`;
      addQuizResult({ kind: lang === 'ja' ? 'vocab' : 'english', group: `${what} · ${level || 'Tất cả'}`, score, total, createdAt: Date.now() });
    },
    [tab, mode, lang, level, addQuizResult],
  );

  if (run?.tab === 'listen') {
    return <ListeningRun mode={run.mode} questions={run.questions} items={run.items} voice={VOICE[lang]} onFinish={finish} onExit={() => setRun(null)} />;
  }
  if (run?.tab === 'speak') {
    return <PronounceRun items={run.items} voice={VOICE[lang]} onFinish={finish} onExit={() => setRun(null)} />;
  }

  const blocked = tab === 'speak' ? !recognitionSupported : !speechSupported;

  return (
    <div>
      <div className="page-head">
        <h1>Luyện nghe & phát âm</h1>
      </div>

      <div className="filters">
        <Segmented
          label="Kỹ năng"
          value={tab}
          onChange={(v) => update({ tab: v })}
          options={[
            { value: 'listen' as Tab, label: '🎧 Luyện nghe' },
            { value: 'speak' as Tab, label: '🎤 Luyện phát âm' },
          ]}
        />
        {langs.length > 1 && (
          <Segmented label="Ngôn ngữ" value={lang} onChange={(v) => update({ lang: v, level: '' })} options={langs.map((l) => ({ value: l, label: LANG_LABEL[l] }))} />
        )}
      </div>

      <div className="practice-setup panel">
        {tab === 'listen' && (
          <label>
            <span>Dạng bài</span>
            <select value={mode} onChange={(e) => update({ mode: e.target.value })}>
              {(Object.keys(MODE_LABEL) as ListenMode[]).map((m) => (
                <option key={m} value={m}>
                  {MODE_LABEL[m]}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          <span>Nội dung</span>
          <select value={unit} onChange={(e) => update({ unit: e.target.value })} disabled={mode === 'dictation' && tab === 'listen'}>
            <option value="word">Từ vựng</option>
            <option value="sentence">Câu ví dụ</option>
          </select>
        </label>
        <label>
          <span>Cấp độ</span>
          <select value={level} onChange={(e) => update({ level: e.target.value })}>
            <option value="">Tất cả</option>
            {LEVELS_OF[lang].map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
            <option value={PHRASES}>Khối cụm từ</option>
          </select>
        </label>
        <p className="muted small practice-help">
          {tab === 'listen'
            ? 'Máy đọc từ/câu (tự phát khi sang câu mới). Phím tắt: Space nghe lại, 1–4 chọn đáp án, Enter câu tiếp.'
            : 'Đọc to từ/câu hiện trên màn hình. Máy chấm 0–100 dựa trên những gì nó nghe được; ≥ 80 là đạt. Cần cho phép dùng micro.'}
        </p>
      </div>

      {tab === 'listen' && !speechSupported && <div className="notice">Trình duyệt này không có chức năng đọc. Hãy dùng Chrome, Edge hoặc Safari bản mới.</div>}
      {tab === 'listen' && speechSupported && !voiceReady && (
        <div className="notice">
          Máy chưa có giọng đọc {LANG_LABEL[lang].toLowerCase()} — âm thanh có thể sai giọng. Trên Windows: Cài đặt → Thời gian & ngôn ngữ → Giọng nói → thêm
          giọng {lang === 'ja' ? 'Nhật' : 'Anh'}, hoặc dùng Chrome/Edge.
        </div>
      )}
      {tab === 'speak' && !recognitionSupported && (
        <div className="notice">Trình duyệt này chưa hỗ trợ nhận giọng nói. Hãy mở web bằng Google Chrome hoặc Microsoft Edge trên máy tính / Android.</div>
      )}

      {cards.error && <ErrorBox message={cards.error} />}
      {cards.loading && !cards.data ? (
        <Loading />
      ) : (
        <button className="btn btn-primary" disabled={blocked || pool.length < 4} onClick={start}>
          Bắt đầu ({Math.min(PRACTICE_PER_ROUND, pool.length)} / {pool.length.toLocaleString('vi-VN')} mục)
        </button>
      )}
    </div>
  );
}
