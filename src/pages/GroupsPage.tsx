import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { loadReadings, normalize, useAsync } from '../lib/data';
import { loadPairCards, usePair } from '../lib/pair';
import { useProgress } from '../lib/progress';
import { collectionsFor, findCollection, KIND_LABELS, readingGroups, type Collection, type CollectionKind } from '../lib/collections';
import { parseRuby } from '../lib/reading';
import { summarize } from '../lib/plan';
import type { Card, Reading } from '../lib/types';
import { ErrorBox, Loading, Modal, ProgressBar, Romaji, StatusDot } from '../components/ui';
import { CardDetail, cardSummary } from '../components/ItemViews';
import { StatusFilter, useParamState } from '../components/filters';

const KIND_ORDER: CollectionKind[] = ['phrase', 'domain', 'level'];
const PAGE = 80;
const pct = (n: number, t: number) => (t ? Math.round((n / t) * 100) : 0);

const KIND_HELP: Record<CollectionKind, string> = {
  phrase: 'Học theo khối: cụm động từ, cấu trúc, thành ngữ — giúp hiểu câu nhanh hơn học từng từ lẻ.',
  domain: 'Từ và cụm từ theo lĩnh vực — học trước khi đọc tài liệu chuyên ngành.',
  level: 'Toàn bộ từ của từng cấp độ.',
};

export default function GroupsPage() {
  const { id } = useParams();
  const { pair } = usePair();
  const cards = useAsync(() => loadPairCards(pair), [pair]);
  const readings = useAsync(loadReadings, []);
  if (cards.error) return <ErrorBox message={cards.error} />;
  if (!cards.data) return <Loading />;
  const collection = id ? findCollection(id) : undefined;
  const rs = readings.data ?? [];
  return collection ? <GroupDetail collection={collection} cards={cards.data} readings={rs} /> : <GroupList cards={cards.data} readings={rs} />;
}

const readingsOf = (readings: Reading[], id: string) => readings.filter((r) => readingGroups(r).includes(id));
const plainTitle = (t: string) => parseRuby(t).map((s) => s.base).join('');

function GroupList({ cards, readings }: { cards: Card[]; readings: Reading[] }) {
  const { pair, info } = usePair();
  const { map } = useProgress();
  const cols = collectionsFor(pair);
  const stats = useMemo(() => new Map(cols.map((c) => [c.id, summarize(cards.filter(c.match), map)])), [cols, cards, map]);

  return (
    <div>
      <div className="page-head">
        <h1>Nhóm từ · {info.label}</h1>
      </div>
      <p className="muted">
        Chia từ vựng thành các bộ nhỏ để học có trọng tâm. Nhãn <span className="tag muted">bổ sung</span> là nội dung soạn thêm ngoài giáo trình.
      </p>
      {KIND_ORDER.map((kind) => {
        const list = cols.filter((c) => c.kind === kind && (stats.get(c.id)?.total ?? 0) > 0);
        if (!list.length) return null;
        return (
          <section key={kind}>
            <h2>{KIND_LABELS[kind]}</h2>
            <p className="muted small">{KIND_HELP[kind]}</p>
            <div className="group-grid">
              {list.map((c) => {
                const s = stats.get(c.id)!;
                return (
                  <div key={c.id} className="group-card">
                    <div className="group-head">
                      <Link to={`/groups/${c.id}`} className="group-title">
                        {c.title}
                      </Link>
                      {pair === 'en-jp' && <span className="tag muted">{c.lang === 'ja' ? '日本語' : 'English'}</span>}
                      {c.source !== 'tài liệu' && <span className="tag muted">{c.source}</span>}
                    </div>
                    <div className="muted small">{c.desc}</div>
                    {readingsOf(readings, c.id).length > 0 && (
                      <Link to={`/reading?lang=${c.lang}&group=${c.id}`} className="small group-readings">
                        📖 {readingsOf(readings, c.id).length} bài đọc thuộc nhóm
                      </Link>
                    )}
                    <ProgressBar learning={s.learned - s.mastered} mastered={s.mastered} total={s.total} />
                    <div className="group-foot small">
                      <span>
                        {s.learned}/{s.total} mục · {pct(s.learned, s.total)}%
                      </span>
                      <span className="row">
                        <Link to={`/groups/${c.id}`} className="btn btn-ghost btn-sm">
                          Xem
                        </Link>
                        <Link to={`/study?collection=${c.id}`} className="btn btn-primary btn-sm">
                          Học
                        </Link>
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function GroupDetail({ collection, cards, readings }: { collection: Collection; cards: Card[]; readings: Reading[] }) {
  const { pair } = usePair();
  const { map } = useProgress();
  const [params, update] = useParamState();
  const q = params.get('q') ?? '';
  const status = params.get('status') ?? '';
  const [limit, setLimit] = useState(PAGE);
  const [selected, setSelected] = useState<Card | null>(null);
  const items = useMemo(() => cards.filter(collection.match), [cards, collection]);
  const s = summarize(items, map);

  const filtered = useMemo(() => {
    const nq = normalize(q.trim());
    return items.filter((c) => {
      if (status && (map[c.id]?.status ?? 'new') !== status) return false;
      if (!nq) return true;
      const sm = cardSummary(c, pair);
      return normalize(`${sm.main} ${sm.sub} ${sm.romaji ?? ''} ${sm.meaning}`).includes(nq);
    });
  }, [items, q, status, map, pair]);

  return (
    <div>
      <div className="page-head">
        <div>
          <Link to="/groups" className="small-link">
            ← Tất cả nhóm
          </Link>
          <h1>{collection.title}</h1>
          <div className="muted small">{collection.desc}</div>
        </div>
        <Link className="btn btn-primary" to={`/study?collection=${collection.id}`}>
          Học bằng flashcard
        </Link>
      </div>
      <div className="panel">
        <ProgressBar learning={s.learned - s.mastered} mastered={s.mastered} total={s.total} />
        <div className="plan-legend small">
          <span>
            <i className="dot dot-mastered" /> Đã thuộc {s.mastered}
          </span>
          <span>
            <i className="dot dot-learning" /> Đang học {s.learned - s.mastered}
          </span>
          <span>
            <i className="dot" /> Chưa học {s.remaining}
          </span>
        </div>
      </div>
      {readingsOf(readings, collection.id).length > 0 && (
        <section className="panel">
          <h2>📖 Bài đọc thuộc nhóm ({readingsOf(readings, collection.id).length})</h2>
          <p className="muted small">Học từ trong nhóm rồi đọc các bài này để gặp lại chúng trong ngữ cảnh.</p>
          <div className="chips">
            {readingsOf(readings, collection.id).map((r) => (
              <Link key={r.id} to={`/reading/${r.id}`} className={`chip ${r.lang === 'ja' ? 'jp' : ''}`}>
                <b>{r.level}</b> · {plainTitle(r.title)}
              </Link>
            ))}
          </div>
        </section>
      )}
      <div className="filters">
        <StatusFilter
          value={status}
          onChange={(v) => {
            update({ status: v });
            setLimit(PAGE);
          }}
        />
        <input
          type="search"
          placeholder="Tìm trong nhóm…"
          value={q}
          onChange={(e) => {
            update({ q: e.target.value });
            setLimit(PAGE);
          }}
        />
      </div>
      <p className="muted count">{filtered.length.toLocaleString('vi-VN')} mục</p>
      <div className="word-list">
        {filtered.slice(0, limit).map((c) => {
          const sm = cardSummary(c, pair);
          return (
            <button key={c.id} className="word-row group-row" onClick={() => setSelected(c)}>
              <StatusDot status={map[c.id]?.status ?? 'new'} />
              <span className={`wr-word ${sm.jp ? 'jp' : ''}`}>{sm.main}</span>
              <span className="wr-reading muted">
                {sm.sub && <span className={sm.jp ? 'jp' : ''}>{sm.sub} </span>}
                <Romaji text={sm.romaji} />
              </span>
              <span className={`wr-vi ${pair === 'en-jp' && !sm.jp ? 'jp' : ''}`}>{sm.meaning}</span>
            </button>
          );
        })}
      </div>
      {filtered.length > limit && (
        <button className="btn btn-ghost more" onClick={() => setLimit((n) => n + PAGE)}>
          Xem thêm ({filtered.length - limit})
        </button>
      )}
      <Modal open={!!selected} onClose={() => setSelected(null)}>
        {selected && <CardDetail card={selected} />}
      </Modal>
    </div>
  );
}
