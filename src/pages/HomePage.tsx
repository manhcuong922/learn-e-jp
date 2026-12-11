import { Link } from 'react-router-dom';
import { loadJson, useAsync } from '../lib/data';
import { useAuth } from '../lib/auth';
import { useProgress } from '../lib/progress';
import { isDue } from '../lib/srs';
import { Loading } from '../components/ui';

interface Summary {
  vocab: Record<string, number>;
  kanji: number;
  grammarJp: number;
  ielts: number;
}

export default function HomePage() {
  const { data } = useAsync(() => loadJson<Summary>('summary.json'), []);
  const { map } = useProgress();
  const { enabled, user } = useAuth();
  const now = Date.now();
  const progress = Object.values(map);
  const due = progress.filter((p) => isDue(p, now)).length;
  const learning = progress.filter((p) => p.status === 'learning').length;
  const mastered = progress.filter((p) => p.status === 'mastered').length;
  const vocabTotal = data ? Object.values(data.vocab).reduce((a, b) => a + b, 0) : 0;

  return (
    <div className="home">
      <section className="hero">
        <div>
          <h1>Học tiếng Nhật & tiếng Anh theo giáo trình</h1>
          <p className="muted">
            Từ vựng Nhật – Anh – Việt từ N5 đến N2, kanji, ngữ pháp có đối chiếu hai thứ tiếng, flashcard ôn lặp ngắt quãng và
            quiz.
          </p>
        </div>
        <div className="today">
          <div className="today-num">{due}</div>
          <div className="muted">thẻ cần ôn hôm nay</div>
          <Link to="/study" className="btn btn-primary">
            {due ? 'Ôn ngay' : 'Học thẻ mới'}
          </Link>
          <div className="today-sub muted">
            Đang học {learning} · Đã thuộc {mastered}
          </div>
        </div>
      </section>

      {!enabled && (
        <div className="notice">
          Đang ở chế độ khách: tiến độ chỉ lưu trên trình duyệt này. Điền key Firebase trong <code>.env</code> để bật đăng nhập và đồng
          bộ.
        </div>
      )}
      {enabled && !user && <div className="notice">Đăng nhập Google để lưu tiến độ và học trên nhiều thiết bị.</div>}

      {!data ? (
        <Loading />
      ) : (
        <div className="tracks">
          <section className="track">
            <h2>
              <span className="track-flag">日本語</span> Tiếng Nhật N5 → N2
            </h2>
            <div className="tiles">
              <Link to="/vocab" className="tile">
                <strong>{vocabTotal.toLocaleString('vi-VN')}</strong>
                <span>Từ vựng</span>
                <small className="muted">
                  {Object.entries(data.vocab)
                    .map(([k, v]) => `${k} ${v}`)
                    .join(' · ')}
                </small>
              </Link>
              <Link to="/kanji" className="tile">
                <strong>{data.kanji.toLocaleString('vi-VN')}</strong>
                <span>Kanji</span>
                <small className="muted">On/Kun, Hán Việt, từ ví dụ</small>
              </Link>
              <Link to="/grammar" className="tile">
                <strong>{data.grammarJp}</strong>
                <span>Mẫu ngữ pháp</span>
                <small className="muted">Liên hệ với ngữ pháp tiếng Anh</small>
              </Link>
              <Link to="/books/jp" className="tile">
                <strong>23</strong>
                <span>Chương sách ngữ pháp</span>
                <small className="muted">Từ gốc đến JLPT N3</small>
              </Link>
            </div>
          </section>

          <section className="track">
            <h2>
              <span className="track-flag en">English</span> Tiếng Anh IELTS 7.0
            </h2>
            <div className="tiles">
              <Link to="/ielts" className="tile">
                <strong>{data.ielts}</strong>
                <span>Từ vựng IELTS</span>
                <small className="muted">Theo chủ đề, kèm nghĩa tiếng Nhật</small>
              </Link>
              <Link to="/books/en" className="tile">
                <strong>27</strong>
                <span>Chương ngữ pháp</span>
                <small className="muted">Từ gốc đến IELTS 7.0</small>
              </Link>
              <Link to="/quiz" className="tile">
                <strong>Quiz</strong>
                <span>Kiểm tra nhanh</span>
                <small className="muted">10 câu trắc nghiệm mỗi lượt</small>
              </Link>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
