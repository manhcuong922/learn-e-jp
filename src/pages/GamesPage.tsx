import { useCallback, useMemo, useState } from 'react';
import { useAsync } from '../lib/data';
import { loadPairCards, usePair } from '../lib/pair';
import { useProgress } from '../lib/progress';
import { collectionsFor, findCollection, KIND_LABELS, type CollectionKind } from '../lib/collections';
import { toGameTerms } from '../lib/games';
import { toPracticeItem, type PracticeItem } from '../lib/practice';
import type { Card, ItemType, Pair } from '../lib/types';
import { ErrorBox, Loading } from '../components/ui';
import { useParamState } from '../components/filters';
import MatchingGame from '../components/games/MatchingGame';
import TrueFalseGame from '../components/games/TrueFalseGame';
import TypingGame from '../components/games/TypingGame';
import ClozeGame, { clozeCount } from '../components/games/ClozeGame';
import ScrambleGame, { scrambleCount } from '../components/games/ScrambleGame';

type Mode = 'match' | 'truefalse' | 'typing' | 'cloze' | 'scramble';

const MODES: { id: Mode; icon: string; title: string; desc: string; min: number }[] = [
  { id: 'match', icon: '🧩', title: 'Ghép cặp', desc: 'Nối 6 từ với 6 nghĩa, 3 lượt, tính giờ', min: 6 },
  { id: 'truefalse', icon: '⚡', title: 'Đúng / Sai nhanh', desc: '60 giây — từ và nghĩa có khớp không?', min: 4 },
  { id: 'typing', icon: '⌨️', title: 'Gõ từ', desc: 'Xem nghĩa, tự gõ lại từ (nhớ chủ động)', min: 4 },
  { id: 'cloze', icon: '✏️', title: 'Điền vào câu', desc: 'Câu ví dụ bị che từ — chọn từ phù hợp', min: 4 },
  { id: 'scramble', icon: '🔀', title: 'Sắp xếp câu', desc: 'Xếp lại các mảnh câu — luyện trật tự từ & ngữ pháp', min: 3 },
];

const LEARNED = 'learned';
const KIND_ORDER: CollectionKind[] = ['level', 'phrase', 'domain'];
const DEFAULT_SOURCE: Record<Pair, string> = { 'jp-vi': 'ja-level-n5', 'en-vi': 'en-level-1', 'en-jp': 'ja-level-n5' };

export default function GamesPage() {
  const [params, update] = useParamState();
  const { pair, info } = usePair();
  const { map, addQuizResult } = useProgress();
  const cols = collectionsFor(pair);
  const mode = (MODES.some((m) => m.id === params.get('mode')) ? params.get('mode') : 'match') as Mode;
  const src = params.get('src') ?? DEFAULT_SOURCE[pair];
  const collection = src === LEARNED ? undefined : (findCollection(src) ?? findCollection(DEFAULT_SOURCE[pair]));
  const [playing, setPlaying] = useState(false);

  const types: ItemType[] = collection ? collection.types : info.types;
  const cards = useAsync(() => loadPairCards(pair, types), [pair, collection?.id, src]);
  const deck: Card[] = useMemo(() => {
    const all = cards.data ?? [];
    return collection ? all.filter(collection.match) : all.filter((c) => (map[c.id]?.status ?? 'new') !== 'new');
  }, [cards.data, collection, map]);

  const terms = useMemo(() => toGameTerms(deck, pair), [deck, pair]);
  const typingItems = useMemo(
    () => deck.map((c) => toPracticeItem(c, 'word', pair)).filter((x): x is PracticeItem => !!x),
    [deck, pair],
  );
  const available: Record<Mode, number> = useMemo(
    () => ({
      match: terms.length,
      truefalse: terms.length,
      typing: typingItems.length,
      cloze: clozeCount(terms),
      scramble: scrambleCount(terms),
    }),
    [terms, typingItems],
  );

  const sourceTitle = collection?.title ?? 'Từ đã học';
  const modeInfo = MODES.find((m) => m.id === mode)!;
  const finish = useCallback(
    (score: number, total: number) => {
      if (!total) return;
      addQuizResult({ kind: deck[0]?.type ?? 'vocab', group: `Luyện tập · ${modeInfo.title} · ${sourceTitle}`, score, total, createdAt: Date.now() });
    },
    [addQuizResult, deck, modeInfo.title, sourceTitle],
  );
  const exit = () => setPlaying(false);

  if (playing) {
    if (mode === 'match') return <MatchingGame items={terms} onFinish={finish} onExit={exit} />;
    if (mode === 'truefalse') return <TrueFalseGame items={terms} onFinish={finish} onExit={exit} />;
    if (mode === 'typing') return <TypingGame items={typingItems} onFinish={finish} onExit={exit} />;
    if (mode === 'cloze') return <ClozeGame items={terms} onFinish={finish} onExit={exit} />;
    return <ScrambleGame items={terms} onFinish={finish} onExit={exit} />;
  }

  return (
    <div>
      <div className="page-head">
        <h1>Luyện tập</h1>
      </div>
      <p className="muted">Năm cách học khác nhau cho cùng một bộ từ — đổi cách ôn giúp nhớ lâu hơn chỉ lật thẻ.</p>

      <div className="mode-grid">
        {MODES.map((m) => (
          <button key={m.id} className={`mode-card ${m.id === mode ? 'active' : ''}`} onClick={() => update({ mode: m.id })}>
            <span className="mode-icon">{m.icon}</span>
            <b>{m.title}</b>
            <span className="muted small">{m.desc}</span>
          </button>
        ))}
      </div>

      <div className="panel practice-setup">
        <label>
          <span>Nguồn từ</span>
          <select value={collection?.id ?? LEARNED} onChange={(e) => update({ src: e.target.value })}>
            <option value={LEARNED}>⭐ Từ đã học (ôn lại)</option>
            {KIND_ORDER.map((k) => (
              <optgroup key={k} label={KIND_LABELS[k]}>
                {cols
                  .filter((c) => c.kind === k)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {pair === 'en-jp' ? `${c.lang === 'ja' ? '[JP] ' : '[EN] '}` : ''}
                      {c.title}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
        </label>
        <p className="muted small practice-help">
          {cards.loading && !cards.data
            ? 'Đang tải…'
            : `${sourceTitle}: ${deck.length.toLocaleString('vi-VN')} mục · dùng được cho “${modeInfo.title}”: ${available[mode].toLocaleString('vi-VN')}`}
        </p>
      </div>

      {cards.error && <ErrorBox message={cards.error} />}
      {cards.loading && !cards.data ? (
        <Loading />
      ) : available[mode] < modeInfo.min ? (
        <div className="notice">
          {src === LEARNED
            ? 'Bạn chưa học đủ từ cho trò này — hãy học vài thẻ ở Ôn tập hoặc chọn một bộ ở “Nguồn từ”.'
            : 'Bộ này chưa đủ mục cho trò này — hãy chọn bộ khác hoặc trò khác.'}
        </div>
      ) : (
        <button className="btn btn-primary" onClick={() => setPlaying(true)}>
          {modeInfo.icon} Bắt đầu “{modeInfo.title}”
        </button>
      )}
    </div>
  );
}
