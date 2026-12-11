import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { loadEnglishCore, loadIelts, normalize, uniqueInOrder, useAsync } from '../lib/data';
import { useProgress } from '../lib/progress';
import { englishMeaning, usePair } from '../lib/pair';
import { ENGLISH_LEVELS, type EnglishWord } from '../lib/types';
import { ErrorBox, Loading, Modal, Romaji, Segmented, StatusDot } from '../components/ui';
import { EnglishDetail } from '../components/ItemViews';
import { StatusFilter, TopicSelect, useParamState } from '../components/filters';

const PAGE = 60;
const IELTS = 'IELTS';
const ALL = 'all';

const typeOf = (w: EnglishWord) => (w.level === IELTS ? 'ielts' : 'english');

export default function EnglishPage() {
  const [params, update] = useParamState();
  const level = params.get('level') ?? ENGLISH_LEVELS[0];
  const topic = params.get('topic') ?? '';
  const q = params.get('q') ?? '';
  const status = params.get('status') ?? '';
  const [limit, setLimit] = useState(PAGE);
  const [selected, setSelected] = useState<EnglishWord | null>(null);
  const { map } = useProgress();
  const { pair } = usePair();
  const toJp = pair === 'en-jp';

  const { data, error, loading } = useAsync(async () => [...(await loadEnglishCore()), ...(await loadIelts())], []);
  const inLevel = useMemo(() => (data ?? []).filter((w) => level === ALL || w.level === level), [data, level]);
  const topics = useMemo(() => uniqueInOrder(inLevel.map((w) => w.topic)), [inLevel]);

  const filtered = useMemo(() => {
    const nq = normalize(q.trim());
    return inLevel.filter(
      (w) =>
        (!topic || w.topic === topic) &&
        (!status || (map[w.id]?.status ?? 'new') === status) &&
        (!nq || normalize(`${w.word} ${w.senses} ${w.vi} ${w.jp} ${w.jpRomaji} ${w.collocation}`).includes(nq)),
    );
  }, [inLevel, topic, status, q, map]);

  const set = (patch: Record<string, string>) => {
    update(patch);
    setLimit(PAGE);
  };

  const studyLink =
    level === IELTS
      ? `/study?type=ielts&group=${encodeURIComponent(topic)}`
      : `/study?type=english&group=${level === ALL ? '' : encodeURIComponent(level)}&topic=${encodeURIComponent(topic)}`;

  return (
    <div>
      <div className="page-head">
        <h1>Từ vựng tiếng Anh {toJp ? '→ 日本語' : '→ Việt'}</h1>
        <Link className="btn btn-primary" to={studyLink}>
          Học bằng flashcard
        </Link>
      </div>
      <p className="muted">
        {(data?.length ?? 0).toLocaleString('vi-VN')} từ. Cấp Cơ bản → Nâng cao được ước lượng theo cấp JLPT của từ gốc trong giáo trình
        (không phải CEFR chính thức); nhóm IELTS là bộ từ học thuật theo chủ đề.
      </p>

      <div className="filters">
        <Segmented
          label="Cấp độ"
          value={level}
          onChange={(v) => set({ level: v, topic: '' })}
          options={[...ENGLISH_LEVELS.map((l) => ({ value: l as string, label: l })), { value: IELTS, label: IELTS }, { value: ALL, label: 'Tất cả' }]}
        />
        <TopicSelect topics={topics} value={topic} onChange={(v) => set({ topic: v })} />
        <StatusFilter value={status} onChange={(v) => set({ status: v })} />
        <input
          type="search"
          placeholder={toJp ? 'Tìm: từ tiếng Anh, 日本語, romaji…' : 'Tìm: từ tiếng Anh, nghĩa tiếng Việt…'}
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
            {filtered.slice(0, limit).map((w) => (
              <button key={w.id} className="word-row" onClick={() => setSelected(w)}>
                <StatusDot status={map[w.id]?.status ?? 'new'} />
                <span className="wr-word">{w.word}</span>
                <span className="wr-reading muted">{w.ipa}</span>
                <span className="wr-hv">{w.pos}</span>
                <span className={`wr-vi ${toJp ? 'jp' : ''}`}>
                  {englishMeaning(w, pair)} {toJp && <Romaji text={w.jpRomaji} />}
                </span>
                {level === ALL && <span className="tag">{w.level}</span>}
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
        {selected && <EnglishDetail w={selected} type={typeOf(selected)} />}
      </Modal>
    </div>
  );
}
