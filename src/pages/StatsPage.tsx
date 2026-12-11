import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { cardGroup, useAsync } from '../lib/data';
import { loadPairCards, usePair } from '../lib/pair';
import { useProgress } from '../lib/progress';
import { isDue } from '../lib/srs';
import { PHRASE_GROUP_LABELS, TYPE_LABELS, type ItemType } from '../lib/types';
import { ErrorBox, Loading, ProgressBar } from '../components/ui';

interface Row {
  type: ItemType;
  group: string;
  total: number;
  learning: number;
  mastered: number;
  due: number;
}

export default function StatsPage() {
  const { map, quizHistory } = useProgress();
  const { pair, info } = usePair();
  const { data, error } = useAsync(() => loadPairCards(pair), [pair]);

  const rows = useMemo(() => {
    const now = Date.now();
    const byKey = new Map<string, Row>();
    for (const c of data ?? []) {
      const group = c.type === 'ielts' ? 'Tất cả' : cardGroup(c);
      const key = `${c.type}|${group}`;
      const row = byKey.get(key) ?? { type: c.type, group, total: 0, learning: 0, mastered: 0, due: 0 };
      const p = map[c.id];
      row.total++;
      if (p?.status === 'learning') row.learning++;
      if (p?.status === 'mastered') row.mastered++;
      if (p && isDue(p, now)) row.due++;
      byKey.set(key, row);
    }
    return [...byKey.values()];
  }, [data, map]);

  return (
    <div>
      <div className="page-head">
        <h1>Tiến độ học · {info.label}</h1>
        <Link className="btn btn-ghost" to="/plan">
          Kế hoạch & lịch hoạt động
        </Link>
      </div>
      {error && <ErrorBox message={error} />}
      {!data ? (
        <Loading />
      ) : (
        <div className="table-wrap">
          <table className="stats-table">
            <thead>
              <tr>
                <th>Nội dung</th>
                <th>Cấp</th>
                <th className="num">Tổng</th>
                <th className="num">Đang học</th>
                <th className="num">Đã thuộc</th>
                <th className="num">Đến hạn</th>
                <th>Tiến độ</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={`${r.type}${r.group}`}>
                  <td>{TYPE_LABELS[r.type]}</td>
                  <td>{r.type === 'phrase' ? (PHRASE_GROUP_LABELS[r.group] ?? r.group) : r.group}</td>
                  <td className="num">{r.total}</td>
                  <td className="num">{r.learning}</td>
                  <td className="num">{r.mastered}</td>
                  <td className="num">{r.due}</td>
                  <td className="pb-cell">
                    <ProgressBar learning={r.learning} mastered={r.mastered} total={r.total} />
                    <small className="muted">{r.total ? Math.round((r.mastered / r.total) * 100) : 0}% đã thuộc</small>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h2>Lịch sử quiz</h2>
      {quizHistory.length === 0 ? (
        <p className="muted">Chưa làm quiz nào.</p>
      ) : (
        <div className="table-wrap">
          <table className="stats-table">
            <thead>
              <tr>
                <th>Thời gian</th>
                <th>Nội dung</th>
                <th>Nhóm</th>
                <th className="num">Điểm</th>
              </tr>
            </thead>
            <tbody>
              {quizHistory.filter((r) => info.types.includes(r.kind)).map((r) => (
                <tr key={r.createdAt}>
                  <td>{new Date(r.createdAt).toLocaleString('vi-VN')}</td>
                  <td>{TYPE_LABELS[r.kind]}</td>
                  <td>{r.group}</td>
                  <td className="num">
                    {r.score}/{r.total}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
