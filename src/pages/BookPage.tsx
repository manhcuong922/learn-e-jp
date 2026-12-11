import { useEffect, useMemo } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { loadBookIndex, loadChapter, useAsync } from '../lib/data';
import { usePair } from '../lib/pair';
import type { BookChapter } from '../lib/types';
import { ErrorBox, Loading, Segmented } from '../components/ui';

export default function BookPage() {
  const { lang = 'jp', slug } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { info } = usePair();
  const index = useAsync(() => loadBookIndex(lang), [lang]);
  const chapter = useAsync(() => (slug ? loadChapter(lang, slug) : Promise.resolve('')), [lang, slug]);

  const chapters = index.data?.chapters ?? [];
  const pos = chapters.findIndex((c) => c.slug === slug);
  const current = chapters[pos];

  const parts = useMemo(() => {
    const out: { part: string; items: BookChapter[] }[] = [];
    for (const c of chapters) {
      const last = out[out.length - 1];
      if (last && last.part === c.part) last.items.push(c);
      else out.push({ part: c.part, items: [c] });
    }
    return out;
  }, [chapters]);

  useEffect(() => {
    if (!chapter.data) return;
    if (location.hash) {
      document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView();
    } else {
      window.scrollTo(0, 0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chapter.data]);

  if (lang !== 'jp' && lang !== 'en') return <Navigate to="/books/jp" replace />;
  if (index.data && !slug) return <Navigate to={`/books/${lang}/${chapters[0].slug}`} replace />;

  return (
    <div>
      <div className="page-head">
        <Segmented
          label="Chọn sách"
          value={lang}
          onChange={(v) => navigate(`/books/${v}`)}
          options={[
            { value: 'jp', label: 'Ngữ pháp tiếng Nhật' },
            { value: 'en', label: 'Ngữ pháp tiếng Anh' },
          ].filter((o) => info.books.includes(o.value as 'jp' | 'en') || o.value === lang)}
        />
      </div>
      {index.error && <ErrorBox message={index.error} />}
      {!index.data ? (
        <Loading />
      ) : (
        <div className="book">
          <aside className="book-nav">
            <div className="book-title">{index.data.title}</div>
            <select className="book-select" value={slug} onChange={(e) => navigate(`/books/${lang}/${e.target.value}`)} aria-label="Chọn chương">
              {chapters.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.title}
                </option>
              ))}
            </select>
            <nav className="book-toc">
              {parts.map((p, i) => (
                <div key={i}>
                  {p.part && <div className="book-part">{p.part}</div>}
                  {p.items.map((c) => (
                    <Link key={c.slug} to={`/books/${lang}/${c.slug}`} className={c.slug === slug ? 'active' : ''}>
                      {c.title}
                    </Link>
                  ))}
                </div>
              ))}
            </nav>
          </aside>

          <article className="book-main">
            {current && (
              <>
                {current.part && <div className="muted small">{current.part}</div>}
                <h1>{current.title}</h1>
                {current.headings.filter((h) => h.level === 2).length > 2 && (
                  <nav className="mini-toc">
                    {current.headings
                      .filter((h) => h.level === 2)
                      .map((h) => (
                        <a key={h.id} href={`#${h.id}`}>
                          {h.text}
                        </a>
                      ))}
                  </nav>
                )}
              </>
            )}
            {chapter.error && <ErrorBox message={chapter.error} />}
            {chapter.loading ? (
              <Loading />
            ) : (
              <div className={`book-content ${lang === 'jp' ? 'lang-jp' : ''}`} dangerouslySetInnerHTML={{ __html: chapter.data ?? '' }} />
            )}
            <div className="pager">
              {pos > 0 ? (
                <Link className="btn btn-ghost" to={`/books/${lang}/${chapters[pos - 1].slug}`}>
                  ← {chapters[pos - 1].title}
                </Link>
              ) : (
                <span />
              )}
              {pos >= 0 && pos < chapters.length - 1 && (
                <Link className="btn btn-ghost" to={`/books/${lang}/${chapters[pos + 1].slug}`}>
                  {chapters[pos + 1].title} →
                </Link>
              )}
            </div>
          </article>
        </div>
      )}
    </div>
  );
}
