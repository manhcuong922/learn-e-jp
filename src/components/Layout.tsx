import { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import ErrorBoundary from './ErrorBoundary';
import { useAuth } from '../lib/auth';
import { useProgress } from '../lib/progress';
import { PAIR_LIST, usePair } from '../lib/pair';
import type { Pair } from '../lib/types';

interface NavItem {
  to: string;
  label: string;
  end?: boolean;
}

const CONTENT_NAV: Record<Pair, NavItem[]> = {
  'jp-vi': [
    { to: '/vocab', label: 'Từ vựng' },
    { to: '/kanji', label: 'Kanji' },
    { to: '/grammar', label: 'Ngữ pháp' },
    { to: '/books/jp', label: 'Sách' },
  ],
  'en-vi': [
    { to: '/english', label: 'Từ vựng' },
    { to: '/books/en', label: 'Ngữ pháp' },
  ],
  'en-jp': [
    { to: '/vocab', label: 'Từ tiếng Nhật' },
    { to: '/english', label: 'Từ tiếng Anh' },
    { to: '/kanji', label: 'Kanji' },
    { to: '/grammar', label: 'Ngữ pháp' },
    { to: '/books/jp', label: 'Sách' },
  ],
};

function navFor(pair: Pair): NavItem[] {
  return [
    { to: '/', label: 'Trang chủ', end: true },
    { to: '/plan', label: 'Kế hoạch' },
    ...CONTENT_NAV[pair],
    { to: '/groups', label: 'Nhóm từ' },
    { to: '/reading', label: 'Đọc hiểu' },
    { to: '/study', label: 'Ôn tập' },
    { to: '/games', label: 'Luyện tập' },
    { to: '/quiz', label: 'Quiz' },
    { to: '/practice', label: 'Nghe & nói' },
    { to: '/stats', label: 'Tiến độ' },
  ];
}

function PairSwitcher() {
  const { pair, setPair, showRomaji, setShowRomaji } = usePair();
  return (
    <span className="pair-switch">
      <select value={pair} onChange={(e) => setPair(e.target.value as Pair)} aria-label="Cặp ngôn ngữ" title="Đổi cặp ngôn ngữ">
        {PAIR_LIST.map((p) => (
          <option key={p.id} value={p.id}>
            {p.label}
          </option>
        ))}
      </select>
      {pair !== 'en-vi' && (
        <label className="toggle" title="Hiện romaji dưới chữ Nhật">
          <input type="checkbox" checked={showRomaji} onChange={(e) => setShowRomaji(e.target.checked)} />
          <span>Romaji</span>
        </label>
      )}
    </span>
  );
}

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
  const { pair } = usePair();
  const { pathname } = useLocation();
  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar-inner">
          <NavLink to="/" className="brand">
            <span className="brand-mark">学</span>
            <span>Học Nhật – Anh</span>
          </NavLink>
          <div className="topbar-right">
            <PairSwitcher />
            <AccountButton />
          </div>
        </div>
        <nav className="nav">
          {navFor(pair).map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end}>
              {n.label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className="container">
        <ErrorBoundary resetKey={pathname}>
          <Outlet />
        </ErrorBoundary>
      </main>
      <footer className="footer">
        Dữ liệu từ bộ giáo trình trong <code>doc/</code> (do AI soạn, có thể còn sai sót — hãy báo lỗi khi gặp).
      </footer>
    </div>
  );
}
