import { useEffect, type ReactNode } from 'react';
import { speak, speechSupported, type SpeechLang } from '../lib/speech';
import { useProgress } from '../lib/progress';
import { usePair } from '../lib/pair';
import { STATUS_LABELS, type ItemType, type Status } from '../lib/types';

export const REPO_URL = 'https://github.com/manhcuong922/learn-e-jp';

export function Loading({ text = 'Đang tải…' }: { text?: string }) {
  return <div className="loading">{text}</div>;
}

export function ErrorBox({ message }: { message: string }) {
  return <div className="error-box">⚠ {message}</div>;
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  label?: string;
}) {
  return (
    <div className="segmented" role="tablist" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={o.value === value}
          className={o.value === value ? 'active' : ''}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function SpeakButton({ text, lang, label }: { text: string; lang: SpeechLang; label?: string }) {
  if (!speechSupported || !text) return null;
  return (
    <button
      type="button"
      className="speak"
      title={lang === 'ja-JP' ? 'Nghe tiếng Nhật' : 'Nghe tiếng Anh'}
      onClick={(e) => {
        e.stopPropagation();
        speak(text, lang);
      }}
    >
      🔊{label ? ` ${label}` : ''}
    </button>
  );
}

/** Romaji (ẩn khi người dùng tắt hiện romaji). */
export function Romaji({ text, upper }: { text?: string; upper?: boolean }) {
  const { showRomaji } = usePair();
  if (!showRomaji || !text) return null;
  return <span className={`romaji ${upper ? 'upper' : ''}`}>{text}</span>;
}

export function StatusDot({ status }: { status: Status }) {
  return <span className={`dot dot-${status}`} title={STATUS_LABELS[status]} />;
}

export function StatusButtons({ id, type }: { id: string; type: ItemType }) {
  const { get, mark } = useProgress();
  const current = get(id, type).status;
  return (
    <div className="status-buttons">
      {(Object.keys(STATUS_LABELS) as Status[]).map((s) => (
        <button key={s} className={`status-btn s-${s} ${current === s ? 'active' : ''}`} onClick={() => mark(id, type, s)}>
          {STATUS_LABELS[s]}
        </button>
      ))}
    </div>
  );
}

export function ReportLink({ title }: { title: string }) {
  const url = `${REPO_URL}/issues/new?title=${encodeURIComponent(`Báo lỗi dữ liệu: ${title}`)}&body=${encodeURIComponent('Mô tả lỗi (nghĩa, cách đọc, ví dụ…):\n')}`;
  return (
    <a className="report-link" href={url} target="_blank" rel="noreferrer">
      Báo lỗi dữ liệu
    </a>
  );
}

export function Modal({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose} aria-label="Đóng">
          ×
        </button>
        {children}
      </div>
    </div>
  );
}

export function ProgressBar({ learning, mastered, total }: { learning: number; mastered: number; total: number }) {
  const pct = (n: number) => (total ? (n / total) * 100 : 0);
  return (
    <div className="progress-bar" title={`Đã thuộc ${mastered} · Đang học ${learning} · Tổng ${total}`}>
      <span className="pb-mastered" style={{ width: `${pct(mastered)}%` }} />
      <span className="pb-learning" style={{ width: `${pct(learning)}%` }} />
    </div>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  if (children === '' || children == null) return null;
  return (
    <div className="field">
      <div className="field-label">{label}</div>
      <div className="field-value">{children}</div>
    </div>
  );
}
