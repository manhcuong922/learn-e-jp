import type { ReactNode } from 'react';

interface ShellProps {
  title: string;
  progress: number;
  status: ReactNode;
  onExit: () => void;
  children: ReactNode;
}

/** Khung chung cho các trò luyện tập: nút dừng, trạng thái, thanh tiến độ. */
export function GameShell({ title, progress, status, onExit, children }: ShellProps) {
  return (
    <div className="session game">
      <div className="session-top">
        <button className="btn btn-ghost btn-sm" onClick={onExit}>
          ← Dừng
        </button>
        <span className="muted">
          {title} · {status}
        </span>
      </div>
      <div className="session-progress">
        <span style={{ width: `${Math.min(100, Math.max(0, progress * 100))}%` }} />
      </div>
      {children}
    </div>
  );
}

export function GameDone({ score, total, note, onRetry, onExit }: { score: number; total: number; note?: string; onRetry: () => void; onExit: () => void }) {
  const ratio = total ? score / total : 0;
  return (
    <div className="session-done">
      <h1>
        {score}/{total}
      </h1>
      <p className="muted">{note ?? (ratio === 1 ? 'Hoàn hảo!' : ratio >= 0.7 ? 'Tốt lắm!' : 'Luyện thêm nhé — lặp lại là cách nhớ lâu nhất.')}</p>
      <div className="row">
        <button className="btn btn-primary" onClick={onRetry}>
          Chơi lượt mới
        </button>
        <button className="btn btn-ghost" onClick={onExit}>
          Chọn trò khác
        </button>
      </div>
    </div>
  );
}
