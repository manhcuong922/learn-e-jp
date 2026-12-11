import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { loadIelts, normalize, uniqueInOrder, useAsync } from '../lib/data';
import { useProgress } from '../lib/progress';
import type { Ielts } from '../lib/types';
import { ErrorBox, Loading, Modal, StatusDot } from '../components/ui';
import { IeltsDetail } from '../components/ItemViews';
import { StatusFilter, useParamState } from './VocabPage';

export default function IeltsPage() {
  const [params, update] = useParamState();
  const topic = params.get('topic') ?? '';
  const q = params.get('q') ?? '';
  const status = params.get('status') ?? '';
  const [selected, setSelected] = useState<Ielts | null>(null);
  const { map } = useProgress();
  const { data, error, loading } = useAsync(loadIelts, []);
  const topics = useMemo(() => uniqueInOrder((data ?? []).map((w) => w.topic)), [data]);

  const filtered = useMemo(() => {
    const nq = normalize(q.trim());
    return (data ?? []).filter(
      (w) =>
        (!topic || w.topic === topic) &&
        (!status || (map[w.id]?.status ?? 'new') === status) &&
        (!nq || normalize(`${w.word} ${w.vi} ${w.jp} ${w.collocation}`).includes(nq)),
    );
  }, [data, topic, status, q, map]);

  return (
    <div>
      <div className="page-head">
        <h1>Từ vựng IELTS (Anh – Việt – Nhật)</h1>
        <Link className="btn btn-primary" to={`/study?type=ielts&group=${encodeURIComponent(topic)}`}>
          Học bằng flashcard
        </Link>
      </div>

      <div className="filters">
        <div className="chips">
          <button className={!topic ? 'chip active' : 'chip'} onClick={() => update({ topic: '' })}>
            Tất cả
          </button>
          {topics.map((t) => (
            <button key={t} className={t === topic ? 'chip active' : 'chip'} onClick={() => update({ topic: t })}>
              {t}
            </button>
          ))}
        </div>
        <StatusFilter value={status} onChange={(v) => update({ status: v })} />
        <input type="search" placeholder="Tìm từ, nghĩa, collocation…" value={q} onChange={(e) => update({ q: e.target.value })} />
      </div>

      {error && <ErrorBox message={error} />}
      {loading && !data ? (
        <Loading />
      ) : (
        <>
          <p className="muted count">{filtered.length} từ</p>
          <div className="word-list">
            {filtered.map((w) => (
              <button key={w.id} className="word-row" onClick={() => setSelected(w)}>
                <StatusDot status={map[w.id]?.status ?? 'new'} />
                <span className="wr-word">{w.word}</span>
                <span className="wr-reading muted">{w.ipa}</span>
                <span className="wr-hv jp">{w.jp}</span>
                <span className="wr-vi">{w.vi}</span>
              </button>
            ))}
          </div>
        </>
      )}

      <Modal open={!!selected} onClose={() => setSelected(null)}>
        {selected && <IeltsDetail w={selected} />}
      </Modal>
    </div>
  );
}
