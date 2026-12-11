import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { loadVocab, loadVocabLevel, normalize, uniqueInOrder, useAsync } from '../lib/data';
import { useProgress } from '../lib/progress';
import { LEVELS, STATUS_LABELS, type Level, type Status, type Vocab } from '../lib/types';
import { ErrorBox, Loading, Modal, Segmented, StatusDot } from '../components/ui';
import { VocabDetail } from '../components/ItemViews';

const PAGE = 60;

export function useParamState() {
  const [params, setParams] = useSearchParams();
  const update = (patch: Record<string, string>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    setParams(next, { replace: true });
  };
  return [params, update] as const;
}

export function StatusFilter({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} aria-label="Lọc trạng thái">
      <option value="">Mọi trạng thái</option>
      {(Object.keys(STATUS_LABELS) as Status[]).map((s) => (
        <option key={s} value={s}>
          {STATUS_LABELS[s]}
        </option>
      ))}
    </select>
  );
}

export default function VocabPage() {
  const [params, update] = useParamState();
  const level = (params.get('level') ?? 'N5') as Level | 'all';
  const topic = params.get('topic') ?? '';
  const q = params.get('q') ?? '';
  const status = params.get('status') ?? '';
  const [limit, setLimit] = useState(PAGE);
  const [selected, setSelected] = useState<Vocab | null>(null);
  const { map } = useProgress();

  const { data, error, loading } = useAsync(() => (level === 'all' ? loadVocab() : loadVocabLevel(level)), [level]);
  const topics = useMemo(() => uniqueInOrder((data ?? []).map((v) => v.topic)), [data]);

  const filtered = useMemo(() => {
    const nq = normalize(q.trim());
    return (data ?? []).filter(
      (v) =>
        (!topic || v.topic === topic) &&
        (!status || (map[v.id]?.status ?? 'new') === status) &&
        (!nq || normalize(`${v.word} ${v.reading} ${v.hanViet} ${v.vi} ${v.en}`).includes(nq)),
    );
  }, [data, topic, status, q, map]);

  const set = (patch: Record<string, string>) => {
    update(patch);
    setLimit(PAGE);
  };

  return (
    <div>
      <div className="page-head">
        <h1>Từ vựng tiếng Nhật</h1>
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
        <select value={topic} onChange={(e) => set({ topic: e.target.value })} aria-label="Chủ đề">
          <option value="">Tất cả chủ đề ({topics.length})</option>
          {topics.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <StatusFilter value={status} onChange={(v) => set({ status: v })} />
        <input
          type="search"
          placeholder="Tìm: kanji, cách đọc, Hán Việt, nghĩa…"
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
                <span className="wr-reading jp muted">{v.reading !== v.word ? v.reading : ''}</span>
                <span className="wr-hv">{v.hanViet}</span>
                <span className="wr-vi">{v.vi}</span>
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
