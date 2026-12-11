import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { loadVocab, loadVocabLevel, normalize, uniqueInOrder, useAsync } from '../lib/data';
import { useProgress } from '../lib/progress';
import { usePair, vocabMeaning } from '../lib/pair';
import { LEVELS, type Level, type Vocab } from '../lib/types';
import { ErrorBox, Loading, Modal, Romaji, Segmented, StatusDot } from '../components/ui';
import { VocabDetail } from '../components/ItemViews';
import { StatusFilter, TopicSelect, useParamState } from '../components/filters';

const PAGE = 60;

export default function VocabPage() {
  const [params, update] = useParamState();
  const level = (params.get('level') ?? 'N5') as Level | 'all';
  const topic = params.get('topic') ?? '';
  const q = params.get('q') ?? '';
  const status = params.get('status') ?? '';
  const [limit, setLimit] = useState(PAGE);
  const [selected, setSelected] = useState<Vocab | null>(null);
  const { map } = useProgress();
  const { pair } = usePair();
  const toEn = pair === 'en-jp';

  const { data, error, loading } = useAsync(() => (level === 'all' ? loadVocab() : loadVocabLevel(level)), [level]);
  const topics = useMemo(() => uniqueInOrder((data ?? []).map((v) => v.topic)), [data]);

  const filtered = useMemo(() => {
    const nq = normalize(q.trim()).replace(/\s+/g, '');
    return (data ?? []).filter(
      (v) =>
        (!topic || v.topic === topic) &&
        (!status || (map[v.id]?.status ?? 'new') === status) &&
        (!nq || normalize(`${v.word}${v.reading}${v.romaji}${v.hanViet}${v.vi}${v.en}`).replace(/\s+/g, '').includes(nq)),
    );
  }, [data, topic, status, q, map]);

  const set = (patch: Record<string, string>) => {
    update(patch);
    setLimit(PAGE);
  };

  return (
    <div>
      <div className="page-head">
        <h1>Từ vựng tiếng Nhật {toEn ? '→ English' : '→ Việt'}</h1>
        <Link className="btn btn-primary" to={`/study?type=vocab&group=${level === 'all' ? '' : level}&topic=${encodeURIComponent(topic)}`}>
          Học bằng flashcard
        </Link>
      </div>

      <div className="filters">
        <Segmented
          label="Cấp độ"
          value={level}
          onChange={(v) => set({ level: v, topic: '' })}
          options={[...LEVELS.map((l) => ({ value: l as Level | 'all', label: l })), { value: 'all', label: 'Tất cả' }]}
        />
        <TopicSelect topics={topics} value={topic} onChange={(v) => set({ topic: v })} />
        <StatusFilter value={status} onChange={(v) => set({ status: v })} />
        <input
          type="search"
          placeholder={toEn ? 'Tìm: kanji, kana, romaji, English…' : 'Tìm: kanji, kana, romaji, Hán Việt, nghĩa…'}
          value={q}
          onChange={(e) => set({ q: e.target.value })}
        />
      </div>

      {error && <ErrorBox message={error} />}
      {loading && !data ? (
        <Loading />
      ) : (
        <>
          <p className="muted count">{filtered.length.toLocaleString('vi-VN')} từ</p>
          <div className="word-list">
            {filtered.slice(0, limit).map((v) => (
              <button key={v.id} className="word-row" onClick={() => setSelected(v)}>
                <StatusDot status={map[v.id]?.status ?? 'new'} />
                <span className="wr-word jp">{v.word}</span>
                <span className="wr-reading">
                  {v.reading !== v.word && <span className="jp muted">{v.reading} </span>}
                  <Romaji text={v.romaji} />
                </span>
                <span className="wr-hv">{toEn ? v.ipa : v.hanViet}</span>
                <span className="wr-vi">{vocabMeaning(v, pair)}</span>
                {level === 'all' && <span className="tag">{v.level}</span>}
              </button>
            ))}
          </div>
          {filtered.length > limit && (
            <button className="btn btn-ghost more" onClick={() => setLimit((n) => n + PAGE)}>
              Xem thêm ({filtered.length - limit} từ)
            </button>
          )}
        </>
      )}

      <Modal open={!!selected} onClose={() => setSelected(null)}>
        {selected && <VocabDetail v={selected} />}
      </Modal>
    </div>
  );
}
