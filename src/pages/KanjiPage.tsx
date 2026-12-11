import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { loadKanji, normalize, useAsync } from '../lib/data';
import { useProgress } from '../lib/progress';
import { usePair } from '../lib/pair';
import { LEVELS, type Kanji, type Level } from '../lib/types';
import { ErrorBox, Loading, Modal, Segmented } from '../components/ui';
import { KanjiDetail } from '../components/ItemViews';
import { StatusFilter, useParamState } from '../components/filters';

const PAGE = 240;

export default function KanjiPage() {
  const [params, update] = useParamState();
  const level = (params.get('level') ?? 'N5') as Level | 'all';
  const q = params.get('q') ?? '';
  const status = params.get('status') ?? '';
  const [limit, setLimit] = useState(PAGE);
  const [selected, setSelected] = useState<Kanji | null>(null);
  const { map } = useProgress();
  const { pair } = usePair();
  const toEn = pair === 'en-jp';
  const { data, error, loading } = useAsync(loadKanji, []);

  const filtered = useMemo(() => {
    const nq = normalize(q.trim());
    return (data ?? []).filter(
      (k) =>
        (level === 'all' || k.level === level) &&
        (!status || (map[k.id]?.status ?? 'new') === status) &&
        (!nq || k.kanji === q.trim() || normalize(`${k.hanViet} ${k.vi} ${k.en} ${k.on} ${k.kun} ${k.onRomaji} ${k.kunRomaji}`).includes(nq)),
    );
  }, [data, level, status, q, map]);

  const set = (patch: Record<string, string>) => {
    update(patch);
    setLimit(PAGE);
  };

  return (
    <div>
      <div className="page-head">
        <h1>Kanji</h1>
        <Link className="btn btn-primary" to={`/study?type=kanji&group=${level === 'all' ? '' : level}`}>
          Học bằng flashcard
        </Link>
      </div>
      <p className="muted">"Cấp" là cấp mà chữ xuất hiện đầu tiên trong kho từ vựng, không phải phân cấp chính thức của JLPT.</p>

      <div className="filters">
        <Segmented
          label="Cấp độ"
          value={level}
          onChange={(v) => set({ level: v })}
          options={[...LEVELS.map((l) => ({ value: l as Level | 'all', label: l })), { value: 'all', label: 'Tất cả' }]}
        />
        <StatusFilter value={status} onChange={(v) => set({ status: v })} />
        <input type="search" placeholder="Tìm: chữ, Hán Việt, nghĩa, âm On/Kun, romaji…" value={q} onChange={(e) => set({ q: e.target.value })} />
      </div>

      {error && <ErrorBox message={error} />}
      {loading && !data ? (
        <Loading />
      ) : (
        <>
          <p className="muted count">{filtered.length} chữ</p>
          <div className="kanji-grid">
            {filtered.slice(0, limit).map((k) => (
              <button key={k.id} className={`kanji-cell s-${map[k.id]?.status ?? 'new'}`} onClick={() => setSelected(k)}>
                <span className="jp">{k.kanji}</span>
                <small>{toEn ? k.en.split(';')[0] : k.hanViet}</small>
              </button>
            ))}
          </div>
          {filtered.length > limit && (
            <button className="btn btn-ghost more" onClick={() => setLimit((n) => n + PAGE)}>
              Xem thêm ({filtered.length - limit} chữ)
            </button>
          )}
        </>
      )}

      <Modal open={!!selected} onClose={() => setSelected(null)}>
        {selected && <KanjiDetail k={selected} />}
      </Modal>
    </div>
  );
}
