import { useMemo } from 'react';
import { cardGroup, cardTopic, uniqueInOrder } from '../lib/data';
import { LEVELS, TYPE_LABELS, type Card, type ItemType } from '../lib/types';

interface Props {
  type: ItemType | 'all';
  group: string;
  topic: string;
  cards: Card[];
  allowAll?: boolean;
  onChange: (patch: Record<string, string>) => void;
}

/** Chọn bộ thẻ: loại → cấp (hoặc chủ đề IELTS) → chủ đề từ vựng. */
export default function DeckPicker({ type, group, topic, cards, allowAll, onChange }: Props) {
  const groups = useMemo(
    () => (type === 'ielts' ? uniqueInOrder(cards.map(cardGroup)) : type === 'all' ? [] : LEVELS),
    [type, cards],
  );
  const topics = useMemo(
    () => (type === 'vocab' ? uniqueInOrder(cards.filter((c) => !group || cardGroup(c) === group).map(cardTopic)) : []),
    [type, group, cards],
  );

  return (
    <div className="deck-picker">
      <label>
        <span>Nội dung</span>
        <select value={type} onChange={(e) => onChange({ type: e.target.value, group: '', topic: '' })}>
          {allowAll && <option value="all">Tất cả (thẻ đến hạn)</option>}
          {(Object.keys(TYPE_LABELS) as ItemType[]).map((t) => (
            <option key={t} value={t}>
              {TYPE_LABELS[t]}
            </option>
          ))}
        </select>
      </label>
      {groups.length > 0 && (
        <label>
          <span>{type === 'ielts' ? 'Chủ đề' : 'Cấp độ'}</span>
          <select value={group} onChange={(e) => onChange({ group: e.target.value, topic: '' })}>
            <option value="">Tất cả</option>
            {groups.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </label>
      )}
      {topics.length > 0 && (
        <label>
          <span>Chủ đề</span>
          <select value={topic} onChange={(e) => onChange({ topic: e.target.value })}>
            <option value="">Tất cả chủ đề</option>
            {topics.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}
