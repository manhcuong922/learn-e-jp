import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { loadBookIndex, loadReadings, useAsync } from '../lib/data';
import { loadPairCards, usePair } from '../lib/pair';
import { useProgress } from '../lib/progress';
import { practiceLangsFor, type PracticeLang } from '../lib/practice';
import {
  analyzeReading,
  buildEnDict,
  buildJaDict,
  COVERAGE_COMFORT,
  COVERAGE_GIST,
  parseRuby,
  plainOf,
  type DictEntry,
  type ReadingAnalysis,
  type RubySegment,
} from '../lib/reading';
import { speak, stopSpeaking } from '../lib/speech';
import { speakablePhrase } from '../lib/practice';
import { groupTitle, readingGroups } from '../lib/collections';
import { ENGLISH_LEVELS, LEVELS, type Card, type ItemType, type Pair, type Reading, type Vocab } from '../lib/types';
import { ErrorBox, Loading, Modal, Segmented, SpeakButton, StatusButtons } from '../components/ui';
import { CardDetail } from '../components/ItemViews';
import { useParamState } from '../components/filters';

type Dicts = { en: Map<string, DictEntry>; ja: Map<string, DictEntry> };

const LEVEL_ORDER: Record<PracticeLang, string[]> = { en: [...ENGLISH_LEVELS, 'IELTS'], ja: [...LEVELS] };
const DICT_TYPES: Record<PracticeLang, ItemType[]> = { en: ['english', 'ielts', 'phrase'], ja: ['vocab', 'phrase'] };
const pct = (x: number) => Math.round(x * 100);

function coverageClass(c: number) {
  return c >= COVERAGE_COMFORT ? 'cov-good' : c >= COVERAGE_GIST ? 'cov-ok' : 'cov-low';
}

function Ruby({ segments }: { segments: RubySegment[] }) {
  return (
    <>
      {segments.map((s, i) =>
        s.ruby ? (
          <ruby key={i}>
            {s.base}
            <rt>{s.ruby}</rt>
          </ruby>
        ) : (
          <span key={i}>{s.base}</span>
        ),
      )}
    </>
  );
}

const translationOf = (r: Reading, pair: Pair) => (pair === 'en-jp' ? (r.lang === 'en' ? r.trans.ja : r.trans.en) : r.trans.vi) ?? r.trans.vi;

/** Kho tra + hàm "đã biết" dùng chung cho danh sách và bài đọc. */
function useReadingTools(pair: Pair, langs: PracticeLang[]) {
  const { map } = useProgress();
  const types = [...new Set(langs.flatMap((l) => DICT_TYPES[l]))];
  const cards = useAsync(() => loadPairCards(pair, types), [pair]);
  const dicts = useMemo<Dicts | null>(
    () => (cards.data ? { en: buildEnDict(cards.data, pair), ja: buildJaDict(cards.data, pair) } : null),
    [cards.data, pair],
  );
  const isKnown = useCallback((id: string) => (map[id]?.status ?? 'new') !== 'new', [map]);
  return { dicts, isKnown, error: cards.error };
}

export default function ReadingPage() {
  const { id } = useParams();
  const { pair } = usePair();
  const langs = practiceLangsFor(pair);
  const readings = useAsync(loadReadings, []);
  const tools = useReadingTools(pair, langs);

  if (readings.error || tools.error) return <ErrorBox message={readings.error ?? tools.error ?? ''} />;
  if (!readings.data || !tools.dicts) return <Loading text="Đang chuẩn bị bài đọc…" />;
  const reading = id ? readings.data.find((r) => r.id === id) : undefined;
  if (id && !reading) return <ErrorBox message="Không tìm thấy bài đọc." />;
  return reading ? (
    <ReadingDetail reading={reading} dicts={tools.dicts} isKnown={tools.isKnown} />
  ) : (
    <ReadingList readings={readings.data.filter((r) => langs.includes(r.lang))} langs={langs} dicts={tools.dicts} isKnown={tools.isKnown} />
  );
}

/* ---------------- Danh sách ---------------- */

function ReadingList({ readings, langs, dicts, isKnown }: { readings: Reading[]; langs: PracticeLang[]; dicts: Dicts; isKnown: (id: string) => boolean }) {
  const [params, update] = useParamState();
  const { readings: results } = useProgress();
  const lang = (langs.includes(params.get('lang') as PracticeLang) ? params.get('lang') : langs[0]) as PracticeLang;
  const level = params.get('level') ?? '';
  const group = params.get('group') ?? '';
  const order = LEVEL_ORDER[lang];
  const all = useMemo(
    () => readings.filter((r) => r.lang === lang).sort((a, b) => order.indexOf(a.level) - order.indexOf(b.level) || a.id.localeCompare(b.id)),
    [readings, lang, order],
  );
  const list = all.filter((r) => (!level || r.level === level) && (!group || readingGroups(r).includes(group)));
  const groupCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of all) for (const g of readingGroups(r)) m.set(g, (m.get(g) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [all]);
  const analyses = useMemo(() => new Map(all.map((r) => [r.id, analyzeReading(r.text, r.lang, dicts, isKnown)])), [all, dicts, isKnown]);
  const vocabStats = useMemo(() => {
    const used = new Set<string>();
    const known = new Set<string>();
    for (const a of analyses.values())
      for (const p of a.paragraphs)
        for (const t of p.tokens)
          if (t.entry) {
            used.add(t.entry.id);
            // đếm theo tiến độ học thật (không tính từ chức năng như "one", "first")
            if (isKnown(t.entry.id)) known.add(t.entry.id);
          }
    return { used: used.size, known: known.size };
  }, [analyses, isKnown]);
  const byLevel = order
    .map((lv) => {
      const rs = all.filter((r) => r.level === lv);
      const avg = rs.length ? rs.reduce((s, r) => s + analyses.get(r.id)!.coverage, 0) / rs.length : 0;
      return { level: lv, count: rs.length, avg };
    })
    .filter((x) => x.count);

  return (
    <div>
      <div className="page-head">
        <h1>Đọc hiểu</h1>
        {langs.length > 1 && (
          <Segmented
            label="Ngôn ngữ"
            value={lang}
            onChange={(v) => update({ lang: v, level: '', group: '' })}
            options={langs.map((l) => ({ value: l, label: l === 'ja' ? 'Tiếng Nhật' : 'Tiếng Anh' }))}
          />
        )}
      </div>
      <p className="muted">
        {all.length} bài đọc · dùng {vocabStats.used.toLocaleString('vi-VN')} từ & cụm trong kho từ vựng — bạn đã học {vocabStats.known.toLocaleString('vi-VN')}.
        Mỗi bài gắn nhãn ngữ pháp theo chương giáo trình.
      </p>

      <section className="panel">
        <h2>Mức hiểu ước tính theo cấp</h2>
        <p className="muted small">
          <b>Độ phủ từ vựng</b> = % số từ trong bài bạn đã biết (từ chức năng như the, of, は, を tính là biết; từ khác tính khi đã học). Mốc{' '}
          <b>70%</b>: nắm được ý chính · <b>90%</b>: đọc khá thoải mái. Học thêm từ ở Từ vựng / Nhóm từ thì độ phủ tăng.
        </p>
        <div className="level-cov">
          {byLevel.map((x) => (
            <div key={x.level} className="lc-row">
              <span className="lc-label">{x.level}</span>
              <span className="lc-track">
                <span className={`lc-bar ${coverageClass(x.avg)}`} style={{ width: `${pct(x.avg)}%` }} />
                <span className="lc-mark" style={{ left: `${COVERAGE_GIST * 100}%` }} title="Mốc 70%" />
              </span>
              <span className="lc-val">{pct(x.avg)}%</span>
            </div>
          ))}
        </div>
      </section>

      <div className="reading-filters">
        <span className="rf-label">Cấp độ</span>
        <div className="chips">
          <button className={!level ? 'chip active' : 'chip'} onClick={() => update({ level: '' })}>
            Tất cả ({all.length})
          </button>
          {byLevel.map((x) => (
            <button key={x.level} className={x.level === level ? 'chip active' : 'chip'} onClick={() => update({ level: x.level })}>
              {x.level} ({x.count})
            </button>
          ))}
        </div>
        <span className="rf-label">Nhóm</span>
        <div className="chips">
          <button className={!group ? 'chip active' : 'chip'} onClick={() => update({ group: '' })}>
            Tất cả nhóm
          </button>
          {groupCounts.map(([g, n]) => (
            <button key={g} className={g === group ? 'chip active' : 'chip'} onClick={() => update({ group: g })}>
              {groupTitle(g)} ({n})
            </button>
          ))}
        </div>
      </div>
      <p className="muted count">{list.length} bài</p>
      {list.length === 0 && (
        <div className="notice">
          Chưa có bài cho bộ lọc này.{' '}
          <button className="btn btn-ghost btn-sm" onClick={() => update({ level: '', group: '' })}>
            Bỏ lọc
          </button>
        </div>
      )}

      <div className="reading-grid">
        {list.map((r) => {
          const a = analyses.get(r.id)!;
          const res = results[r.id];
          return (
            <Link key={r.id} to={`/reading/${r.id}`} className="reading-card">
              <div className="row">
                <span className="tag">{r.level}</span>
                {readingGroups(r).map((g) => (
                  <span key={g} className="tag muted">
                    {groupTitle(g)}
                  </span>
                ))}
                <span className={`cov-badge ${coverageClass(a.coverage)}`}>{pct(a.coverage)}%</span>
              </div>
              <b className={r.lang === 'ja' ? 'jp' : ''}>
                <Ruby segments={parseRuby(r.title)} />
              </b>
              <span className="muted small">{r.titleVi}</span>
              <span className="small muted">
                {a.total} từ · {r.questions.length} câu hỏi · {a.unknownEntries.length} từ chưa học
                {res ? ` · Đã làm: ${res.best}/${res.total}` : ''}
              </span>
              {r.grammar?.length > 0 && (
                <span className="small reading-grammar">
                  📐 {r.grammar.map((g) => g.split(' | ')[1].split(/[(（]/)[0].trim()).slice(0, 2).join(' · ')}
                  {r.grammar.length > 2 ? ` +${r.grammar.length - 2}` : ''}
                </span>
              )}
            </Link>
          );
        })}
      </div>
      <p className="muted small">Bài đọc do AI soạn bổ sung theo từ vựng và chủ đề của giáo trình.</p>
    </div>
  );
}

/* ---------------- Bài đọc ---------------- */

/** Nhãn ngữ pháp → link: chương sách (EN/JP) hoặc trang Ngữ pháp lọc mẫu N2. */
function GrammarTags({ reading }: { reading: Reading }) {
  const bookLang = reading.lang === 'ja' ? 'jp' : 'en';
  const book = useAsync(() => loadBookIndex(bookLang), [bookLang]);
  if (!reading.grammar?.length) return null;
  return (
    <section className="panel">
      <h2>Ngữ pháp trong bài</h2>
      <p className="muted small">Đọc xong, bấm vào mẫu để ôn lại phần giải thích trong giáo trình.</p>
      <div className="grammar-tags">
        {reading.grammar.map((tag) => {
          const [src, body] = tag.split(' | ');
          let to = '';
          if (src === 'N2') {
            const key = body.split(/[／(]/)[0].replace(/^～/, '').trim();
            to = `/grammar?level=N2&q=${encodeURIComponent(key)}`;
          } else {
            const ch = book.data?.chapters.find((c) => c.title.startsWith(`${src}.`));
            if (ch) to = `/books/${bookLang}/${ch.slug}`;
          }
          const content = (
            <>
              <span className="gt-src">{src}</span>
              <span className={reading.lang === 'ja' ? 'jp' : ''}>{body}</span>
            </>
          );
          return to ? (
            <Link key={tag} to={to} className="grammar-tag">
              {content}
            </Link>
          ) : (
            <span key={tag} className="grammar-tag">
              {content}
            </span>
          );
        })}
      </div>
    </section>
  );
}

function CoveragePanel({ a, onLearnAll }: { a: ReadingAnalysis; onLearnAll: () => void }) {
  const c = a.coverage;
  const verdict =
    c >= COVERAGE_COMFORT
      ? 'Rất tốt — bạn có thể đọc bài này khá thoải mái.'
      : c >= COVERAGE_GIST
        ? 'Đạt mốc 70% — nắm được ý chính; bấm vào từ gạch chân để hiểu chi tiết.'
        : 'Dưới 70% — nên học trước các từ chưa biết bên dưới rồi đọc lại.';
  return (
    <section className={`panel coverage ${coverageClass(c)}`}>
      <div className="cov-top">
        <div className="cov-num">{pct(c)}%</div>
        <div>
          <b>Độ phủ từ vựng của bạn</b>
          <div className="small muted">
            Biết {a.known}/{a.total} từ trong bài. {verdict}
          </div>
        </div>
      </div>
      <div className="cov-track">
        <span className="cov-fill" style={{ width: `${pct(c)}%` }} />
        <span className="lc-mark" style={{ left: `${COVERAGE_GIST * 100}%` }} title="Mốc 70%" />
      </div>
      {a.unknownEntries.length > 0 && (
        <div className="row cov-actions">
          <button className="btn btn-primary btn-sm" onClick={onLearnAll}>
            Thêm {a.unknownEntries.length} từ chưa học vào ôn tập
          </button>
          {a.unknownWords.length > 0 && <span className="small muted">+ {a.unknownWords.length} từ chưa có trong kho (gạch mờ)</span>}
        </div>
      )}
    </section>
  );
}

function EntryPanel({ entry, onClose, onDetail }: { entry: DictEntry; onClose: () => void; onDetail: () => void }) {
  const card = entry.card;
  const isJa = card.type === 'vocab' || (card.type === 'phrase' && (card.item as { lang?: string }).lang === 'ja');
  const audio = card.type === 'vocab' ? (card.item as Vocab).reading || entry.label : speakablePhrase(entry.label);
  return (
    <div className="entry-panel" role="dialog" aria-label="Nghĩa của từ">
      <button className="modal-close" onClick={onClose} aria-label="Đóng">
        ×
      </button>
      <div className={`entry-word ${isJa ? 'jp' : ''}`}>
        {entry.label} <SpeakButton text={audio} lang={isJa ? 'ja-JP' : 'en-GB'} />
      </div>
      <div className="meaning">{entry.meaning}</div>
      <div className="row">
        <StatusButtons id={card.id} type={card.type} />
        <button className="btn btn-ghost btn-sm" onClick={onDetail}>
          Chi tiết
        </button>
      </div>
    </div>
  );
}

function Passage({ a, lang, onPick, selectedId, mark }: { a: ReadingAnalysis; lang: 'en' | 'ja'; onPick: (e: DictEntry) => void; selectedId?: string; mark: boolean }) {
  return (
    <div className={`passage ${lang === 'ja' ? 'jp' : ''} ${mark ? 'marking' : ''}`}>
      {a.paragraphs.map((p, pi) => (
        <p key={pi}>
          {p.tokens.map((t, i) => {
            const content: ReactNode = t.segments ? <Ruby segments={t.segments} /> : t.text;
            if (t.kind !== 'word') return <span key={i}>{content}</span>;
            if (t.entry) {
              const entry = t.entry;
              return (
                <button key={i} className={`tok ${t.known ? 'known' : 'unk'} ${selectedId === entry.id ? 'sel' : ''}`} onClick={() => onPick(entry)}>
                  {content}
                </button>
              );
            }
            return (
              <span key={i} className={`tok ${t.known ? '' : 'unk-out'}`}>
                {content}
              </span>
            );
          })}
        </p>
      ))}
    </div>
  );
}

function Questions({ reading, onDone }: { reading: Reading; onDone: (score: number) => void }) {
  const [answers, setAnswers] = useState<(number | null)[]>(() => reading.questions.map(() => null));
  const [submitted, setSubmitted] = useState(false);
  const score = reading.questions.filter((q, i) => answers[i] === q.answer).length;
  const isJa = reading.lang === 'ja';
  return (
    <section className="panel">
      <h2>Câu hỏi đọc hiểu</h2>
      {reading.questions.map((q, qi) => (
        <div key={qi} className="rq">
          <div className={`rq-q ${isJa ? 'jp' : ''}`}>
            {qi + 1}. {q.q}
          </div>
          <div className="rq-options">
            {q.options.map((o, oi) => {
              const state = !submitted ? (answers[qi] === oi ? 'picked' : '') : oi === q.answer ? 'correct' : answers[qi] === oi ? 'wrong' : 'dim';
              return (
                <button
                  key={oi}
                  className={`quiz-option ${state} ${isJa ? 'jp' : ''}`}
                  disabled={submitted}
                  onClick={() => setAnswers((a) => a.map((x, k) => (k === qi ? oi : x)))}
                >
                  <span className="opt-key">{String.fromCharCode(65 + oi)}</span>
                  {o}
                </button>
              );
            })}
          </div>
          {submitted && <div className="rq-explain small">💡 {q.explain}</div>}
        </div>
      ))}
      {!submitted ? (
        <button
          className="btn btn-primary"
          disabled={answers.some((a) => a === null)}
          onClick={() => {
            setSubmitted(true);
            onDone(score);
          }}
        >
          Nộp bài
        </button>
      ) : (
        <div className="row">
          <b>
            Kết quả: {score}/{reading.questions.length} câu đúng
          </b>
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => {
              setAnswers(reading.questions.map(() => null));
              setSubmitted(false);
            }}
          >
            Làm lại
          </button>
        </div>
      )}
    </section>
  );
}

function ReadingDetail({ reading, dicts, isKnown }: { reading: Reading; dicts: Dicts; isKnown: (id: string) => boolean }) {
  const { pair } = usePair();
  const { mark, saveReading, addQuizResult, readings: results } = useProgress();
  const [furigana, setFurigana] = useState(true);
  const [showTrans, setShowTrans] = useState(false);
  const [highlight, setHighlight] = useState(true);
  const [selected, setSelected] = useState<DictEntry | null>(null);
  const [detail, setDetail] = useState<Card | null>(null);
  const a = useMemo(() => analyzeReading(reading.text, reading.lang, dicts, isKnown), [reading, dicts, isKnown]);
  const keywordEntries = useMemo(() => {
    const out: DictEntry[] = [];
    for (const k of reading.keywords) {
      const e = analyzeReading(k, reading.lang, dicts, isKnown).paragraphs[0]?.tokens.find((t) => t.entry)?.entry;
      if (e && !out.some((x) => x.id === e.id)) out.push(e);
    }
    return out;
  }, [reading, dicts, isKnown]);
  const trans = translationOf(reading, pair);
  const voice = reading.lang === 'ja' ? 'ja-JP' : 'en-GB';
  const best = results[reading.id];

  return (
    <div className="reading-detail">
      <Link to={`/reading${reading.lang === 'ja' ? '?lang=ja' : ''}`} className="small-link">
        ← Danh sách bài đọc
      </Link>
      <div className="row">
        <span className="tag">{reading.level}</span>
        <span className="tag muted">{reading.topic}</span>
        {readingGroups(reading).map((g) => (
          <Link key={g} to={`/reading?lang=${reading.lang}&group=${g}`} className="tag muted">
            {groupTitle(g)}
          </Link>
        ))}
        <span className="tag muted">bổ sung</span>
        {best && (
          <span className="tag">
            Điểm cao nhất {best.best}/{best.total}
          </span>
        )}
      </div>
      <h1 className={reading.lang === 'ja' ? 'jp' : ''}>
        <Ruby segments={parseRuby(reading.title)} />
      </h1>
      <p className="muted">{reading.titleVi}</p>

      <CoveragePanel a={a} onLearnAll={() => a.unknownEntries.forEach((e) => mark(e.id, e.card.type, 'learning'))} />

      <div className="reading-tools row">
        {reading.lang === 'ja' && (
          <label className="toggle">
            <input type="checkbox" checked={furigana} onChange={(e) => setFurigana(e.target.checked)} /> Furigana
          </label>
        )}
        <label className="toggle">
          <input type="checkbox" checked={highlight} onChange={(e) => setHighlight(e.target.checked)} /> Tô từ chưa biết
        </label>
        <label className="toggle">
          <input type="checkbox" checked={showTrans} onChange={(e) => setShowTrans(e.target.checked)} /> Bản dịch
        </label>
        <button className="btn btn-ghost btn-sm" onClick={() => speak(reading.lang === 'ja' ? plainOf(reading.text) : reading.text, voice)}>
          🔊 Đọc cả bài
        </button>
        <button className="btn btn-ghost btn-sm" onClick={stopSpeaking}>
          ⏹ Dừng
        </button>
      </div>

      <div className={`reading-body ${furigana ? '' : 'hide-rt'} ${showTrans ? 'with-trans' : ''}`}>
        <Passage a={a} lang={reading.lang} onPick={setSelected} selectedId={selected?.id} mark={highlight} />
        {showTrans && (
          <div className={`translation ${pair === 'en-jp' && reading.lang === 'en' ? 'jp' : ''}`}>
            {trans?.split(/\n\s*\n/).map((p, i) => <p key={i}>{p}</p>)}
          </div>
        )}
      </div>

      <GrammarTags reading={reading} />

      {keywordEntries.length > 0 && (
        <section className="panel">
          <h2>Từ khóa của bài</h2>
          <div className="chips">
            {keywordEntries.map((e) => (
              <button key={e.id} className={`chip kw ${isKnown(e.id) ? 'kw-known' : ''}`} onClick={() => setSelected(e)} title={e.meaning}>
                <span className={reading.lang === 'ja' ? 'jp' : ''}>{e.label}</span> · <span className="muted">{e.meaning}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      <Questions
        reading={reading}
        onDone={(score) => {
          saveReading(reading.id, score, reading.questions.length);
          addQuizResult({
            kind: reading.lang === 'ja' ? 'vocab' : 'english',
            group: `Đọc hiểu · ${plainOf(reading.title)}`,
            score,
            total: reading.questions.length,
            createdAt: Date.now(),
          });
        }}
      />

      {selected && <EntryPanel entry={selected} onClose={() => setSelected(null)} onDetail={() => setDetail(selected.card)} />}
      <Modal open={!!detail} onClose={() => setDetail(null)}>
        {detail && <CardDetail card={detail} />}
      </Modal>
    </div>
  );
}
