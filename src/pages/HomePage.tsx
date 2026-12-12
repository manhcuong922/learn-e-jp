import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { loadJson, useAsync } from '../lib/data';
import { useAuth } from '../lib/auth';
import { useProgress } from '../lib/progress';
import { PAIR_LIST, usePair } from '../lib/pair';
import { dateKey, streak, todayOf } from '../lib/activity';
import { findGoal } from '../lib/plan';
import { isDue } from '../lib/srs';
import type { Pair } from '../lib/types';
import { Loading } from '../components/ui';

interface Summary {
  vocab: Record<string, number>;
  kanji: number;
  grammarJp: number;
  ielts: number;
  english: Record<string, number>;
  phrases?: Record<string, number>;
  readings?: Record<string, number>;
}

const sum = (r?: Record<string, number>) => Object.values(r ?? {}).reduce((a, b) => a + b, 0);
const fmt = (n: number) => n.toLocaleString('vi-VN');

function Tile({ to, num, title, sub }: { to: string; num: ReactNode; title: string; sub: string }) {
  return (
    <Link to={to} className="tile">
      <strong>{num}</strong>
      <span>{title}</span>
      <small className="muted">{sub}</small>
    </Link>
  );
}

function tilesFor(pair: Pair, d: Summary) {
  const jp = [
    <Tile key="v" to="/vocab" num={fmt(sum(d.vocab))} title="Từ vựng tiếng Nhật" sub={Object.entries(d.vocab ?? {}).map(([k, v]) => `${k} ${v}`).join(' · ')} />,
    <Tile key="k" to="/kanji" num={fmt(d.kanji)} title="Kanji" sub="On/Kun, Hán Việt, romaji, từ ví dụ" />,
    <Tile key="g" to="/grammar" num={d.grammarJp} title="Mẫu ngữ pháp" sub="Có liên hệ với ngữ pháp tiếng Anh" />,
    <Tile key="b" to="/books/jp" num="23" title="Chương sách ngữ pháp JP" sub="Từ gốc đến JLPT N3" />,
  ];
  const en = [
    <Tile key="e" to="/english" num={fmt(sum(d.english) + d.ielts)} title="Từ vựng tiếng Anh" sub="Cơ bản → Nâng cao + IELTS, có IPA" />,
    <Tile key="i" to="/english?level=IELTS" num={d.ielts} title="Từ IELTS" sub="Từ học thuật theo chủ đề" />,
    <Tile key="be" to="/books/en" num="27" title="Chương ngữ pháp tiếng Anh" sub="Từ gốc đến IELTS 7.0" />,
  ];
  if (pair === 'jp-vi') return jp;
  if (pair === 'en-vi') return en;
  return [...jp, ...en];
}

function PairChooser({ compact }: { compact?: boolean }) {
  const { pair, chosen, setPair } = usePair();
  return (
    <section className={`pair-chooser ${compact ? 'compact' : ''}`}>
      {!compact && <h2>Bạn muốn học theo cặp ngôn ngữ nào?</h2>}
      <div className="pair-grid">
        {PAIR_LIST.map((p) => (
          <button key={p.id} className={`pair-card ${chosen && p.id === pair ? 'active' : ''}`} onClick={() => setPair(p.id)}>
            <span className="pair-short">{p.short}</span>
            <b>{p.label}</b>
            <span className="small">{p.who}</span>
            {!compact && <span className="muted small">{p.desc}</span>}
          </button>
        ))}
      </div>
    </section>
  );
}

export default function HomePage() {
  const { data } = useAsync(() => loadJson<Summary>('summary.json'), []);
  const { map, activity, plans } = useProgress();
  const { pair, info, chosen } = usePair();
  const { enabled, user } = useAuth();
  const today = dateKey();
  const progress = Object.values(map).filter((p) => info.types.includes(p.type));
  const due = progress.filter((p) => isDue(p)).length;
  const day = todayOf(activity, today);
  const plan = plans[pair];
  const goal = plan ? findGoal(plan.goalId) : undefined;

  return (
    <div className="home">
      {!chosen && <PairChooser />}

      <section className="hero">
        <div>
          <div className="muted small">Chế độ {info.label}</div>
          <h1>{goal ? `Mục tiêu: ${goal.title}` : 'Học theo giáo trình, ôn đúng lúc'}</h1>
          <p className="muted">
            {goal && plan
              ? `Hôm nay: ${day.learned}/${plan.dailyNew} thẻ mới · ${day.reviews} lượt ôn · chuỗi ${streak(activity, today)} ngày 🔥`
              : 'Tạo kế hoạch để mỗi ngày hệ thống chia sẵn thẻ mới và nhắc ôn lại những thẻ sắp quên.'}
          </p>
          <div className="row">
            {goal ? (
              <Link to="/plan" className="btn btn-ghost">
                Xem kế hoạch & tiến độ
              </Link>
            ) : (
              <Link to="/plan" className="btn btn-ghost">
                Tạo kế hoạch học
              </Link>
            )}
          </div>
        </div>
        <div className="today">
          <div className="today-num">{due}</div>
          <div className="muted">thẻ cần ôn hôm nay</div>
          <Link to={goal ? '/study?mode=today' : '/study'} className="btn btn-primary">
            {goal ? 'Học hôm nay' : due ? 'Ôn ngay' : 'Học thẻ mới'}
          </Link>
          <div className="today-sub muted">
            Đang học {progress.filter((p) => p.status === 'learning').length} · Đã thuộc {progress.filter((p) => p.status === 'mastered').length}
          </div>
        </div>
      </section>

      {!enabled && <div className="notice">Đang ở chế độ khách: tiến độ chỉ lưu trên trình duyệt này.</div>}
      {enabled && !user && <div className="notice">Đăng nhập Google để lưu tiến độ, kế hoạch và học trên nhiều thiết bị.</div>}

      {!data ? (
        <Loading />
      ) : (
        <section className="track">
          <h2>Nội dung · {info.label}</h2>
          <div className="tiles">
            {tilesFor(pair, data)}
            <Tile to="/reading" num={`📖 ${pair === 'jp-vi' ? data.readings?.ja ?? '' : pair === 'en-vi' ? data.readings?.en ?? '' : sum(data.readings)}`} title="Đọc hiểu" sub="Bài đọc theo cấp, đo độ phủ từ vựng (mục tiêu ≥ 70%)" />
            <Tile to="/groups" num={fmt(sum(data.phrases))} title="Nhóm từ & khối cụm từ" sub="Phrasal verbs, chuyên ngành, cấu trúc, thành ngữ" />
            <Tile to="/games" num="🧩 ⚡ ⌨️" title="Luyện tập đa dạng" sub="Ghép cặp, đúng/sai, gõ từ, điền câu, sắp xếp câu" />
            <Tile to="/practice" num="🎧 🎤" title="Luyện nghe & phát âm" sub="Nghe chọn nghĩa, chép chính tả, chấm phát âm" />
            <Tile to="/quiz" num="Quiz" title="Kiểm tra nhanh" sub="10 câu trắc nghiệm mỗi lượt" />
          </div>
        </section>
      )}

      {chosen && (
        <>
          <h2>Đổi cặp ngôn ngữ</h2>
          <PairChooser compact />
        </>
      )}
    </div>
  );
}
