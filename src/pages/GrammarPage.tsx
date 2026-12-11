import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { loadBookIndex, loadGrammar, normalize, useAsync } from '../lib/data';
import { useProgress } from '../lib/progress';
import { LEVELS, type GrammarJp, type Level } from '../lib/types';
import { ErrorBox, Loading, Segmented, StatusButtons, StatusDot } from '../components/ui';
import { GrammarBody } from '../components/ItemViews';
import { useParamState } from '../components/filters';

const chapterKey = (title: string) => title.split('. ')[0].trim();

export default function GrammarPage() {
  const [params, update] = useParamState();
  const level = (params.get('level') ?? 'N5') as Level;
  const q = params.get('q') ?? '';
  const { map } = useProgress();
  const { data, error, loading } = useAsync(loadGrammar, []);
  const book = useAsync(() => loadBookIndex('jp'), []);

  const bookSlugByChapter = useMemo(() => {
    const m = new Map<string, string>();
    book.data?.chapters.forEach((c) => m.set(chapterKey(c.title), c.slug));
    return m;
  }, [book.data]);

  const groups = useMemo(() => {
    const nq = normalize(q.trim());
    const out = new Map<string, GrammarJp[]>();
    (data ?? [])
      .filter((g) => g.level === level)
      .filter((g) => !nq || normalize(`${g.pattern} ${g.structure} ${g.exVi} ${g.exEn}`).includes(nq))
      .forEach((g) => {
        const list = out.get(g.chapter) ?? [];
        list.push(g);
        out.set(g.chapter, list);
      });
    return [...out.entries()];
  }, [data, level, q]);

  return (
    <div>
      <div className="page-head">
        <h1>Ngữ pháp tiếng Nhật</h1>
        <div className="row">
          <Link className="btn btn-ghost" to="/books/jp">
            Đọc sách ngữ pháp
          </Link>
          <Link className="btn btn-primary" to={`/study?type=grammar&group=${level}`}>
            Học bằng flashcard
          </Link>
        </div>
      </div>

      <div className="filters">
        <Segmented label="Cấp độ" value={level} onChange={(v) => update({ level: v })} options={LEVELS.map((l) => ({ value: l, label: l }))} />
        <input type="search" placeholder="Tìm mẫu ngữ pháp…" value={q} onChange={(e) => update({ q: e.target.value })} />
      </div>

      {error && <ErrorBox message={error} />}
      {loading && !data ? (
        <Loading />
      ) : groups.length === 0 ? (
        <p className="muted">Không có mẫu nào.</p>
      ) : (
        groups.map(([chapter, items]) => {
          const slug = bookSlugByChapter.get(chapterKey(chapter));
          return (
            <section key={chapter} className="grammar-chapter">
              <div className="chapter-head">
                <h2>{chapter}</h2>
                {slug && (
                  <Link to={`/books/jp/${slug}`} className="small-link">
                    Đọc giải thích chi tiết →
                  </Link>
                )}
              </div>
              {items.map((g) => (
                <details key={g.id} className="grammar-item">
                  <summary>
                    <StatusDot status={map[g.id]?.status ?? 'new'} />
                    <span className="jp">{g.pattern}</span>
                  </summary>
                  <div className="grammar-body">
                    <GrammarBody g={g} />
                    <StatusButtons id={g.id} type="grammar" />
                  </div>
                </details>
              ))}
            </section>
          );
        })
      )}
    </div>
  );
}
