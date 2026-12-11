import { useSearchParams } from 'react-router-dom';
import { STATUS_LABELS, type Status } from '../lib/types';

/** State lưu trên URL (?level=…&q=…) để giữ bộ lọc khi tải lại / chia sẻ link. */
export function useParamState() {
  const [params, setParams] = useSearchParams();
  const update = (patch: Record<string, string>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    setParams(next, { replace: true });
  };
  return [params, update] as const;
}

export function StatusFilter({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} aria-label="Lọc trạng thái">
      <option value="">Mọi trạng thái</option>
      {(Object.keys(STATUS_LABELS) as Status[]).map((s) => (
        <option key={s} value={s}>
          {STATUS_LABELS[s]}
        </option>
      ))}
    </select>
  );
}

export function TopicSelect({ topics, value, onChange }: { topics: string[]; value: string; onChange: (v: string) => void }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} aria-label="Chủ đề">
      <option value="">Tất cả chủ đề ({topics.length})</option>
      {topics.map((t) => (
        <option key={t} value={t}>
          {t}
        </option>
      ))}
    </select>
  );
}
