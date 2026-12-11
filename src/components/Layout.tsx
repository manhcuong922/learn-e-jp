import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { useProgress } from '../lib/progress';

const NAV = [
  { to: '/', label: 'Trang chủ', end: true },
  { to: '/vocab', label: 'Từ vựng' },
  { to: '/kanji', label: 'Kanji' },
  { to: '/grammar', label: 'Ngữ pháp' },
  { to: '/books/jp', label: 'Sách' },
  { to: '/ielts', label: 'IELTS' },
  { to: '/study', label: 'Ôn tập' },
  { to: '/quiz', label: 'Quiz' },
  { to: '/stats', label: 'Tiến độ' },
];

function AccountButton() {
  const { user, enabled, ready, login, logout } = useAuth();
  const { syncing } = useProgress();
  const [error, setError] = useState('');

  if (!enabled) {
    return (
      <span className="account muted" title="Điền key Firebase trong file .env để bật đăng nhập">
        Chế độ khách
      </span>
    );
  }
  if (!ready) return <span className="account muted">…</span>;
  if (!user) {
    return (
      <span className="account">
        <button
          className="btn btn-primary btn-sm"
          onClick={() => login().catch((e: Error) => setError(e.message))}
          title={error || 'Đăng nhập để lưu tiến độ trên mọi thiết bị'}
        >
          Đăng nhập Google
        </button>
      </span>
    );
  }
  return (
    <span className="account">
      {user.photoURL && <img src={user.photoURL} alt="" className="avatar" referrerPolicy="no-referrer" />}
      <span className="account-name">{syncing ? 'Đang đồng bộ…' : user.displayName}</span>
      <button className="btn btn-ghost btn-sm" onClick={() => logout()}>
        Đăng xuất
      </button>
    </span>
  );
}

export default function Layout() {
  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar-inner">
          <NavLink to="/" className="brand">
            <span className="brand-mark">学</span>
            <span>Học Nhật – Anh</span>
          </NavLink>
          <AccountButton />
        </div>
        <nav className="nav">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end}>
              {n.label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className="container">
        <Outlet />
      </main>
      <footer className="footer">
        Dữ liệu từ bộ giáo trình trong <code>doc/</code> (do AI soạn, có thể còn sai sót — hãy báo lỗi khi gặp).
      </footer>
    </div>
  );
}
