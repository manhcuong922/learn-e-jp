import { useMemo } from 'react';
import { cardGroup, cardTopic, uniqueInOrder } from '../lib/data';
import { ENGLISH_LEVELS, LEVELS, PHRASE_GROUP_LABELS, TYPE_LABELS, type Card, type ItemType } from '../lib/types';

interface Props {
  type: ItemType | 'all';
  group: string;
  topic: string;
  cards: Card[];
  /** Các loại nội dung của cặp ngôn ngữ đang chọn */
  types: ItemType[];
  allowAll?: boolean;
  onChange: (patch: Record<string, string>) => void;
}

function groupsOf(type: ItemType | 'all', cards: Card[]): readonly string[] {
  if (type === 'all') return [];
  if (type === 'ielts' || type === 'phrase') return uniqueInOrder(cards.filter((c) => c.type === type).map(cardGroup));
  if (type === 'english') return ENGLISH_LEVELS;
  return LEVELS;
}

/** Chọn bộ thẻ: loại → cấp (hoặc chủ đề IELTS) → chủ đề. */
export default function DeckPicker({ type, group, topic, cards, types, allowAll, onChange }: Props) {
  const groups = useMemo(() => groupsOf(type, cards), [type, cards]);
  const topics = useMemo(
    () =>
      type === 'vocab' || type === 'english'
        ? uniqueInOrder(cards.filter((c) => c.type === type && (!group || cardGroup(c) === group)).map(cardTopic))
        : [],
    [type, group, cards],
  );

  return (
    <div className="deck-picker">
      <label>
        <span>Nội dung</span>
        <select value={type} onChange={(e) => onChange({ type: e.target.value, group: '', topic: '' })}>
          {allowAll && <option value="all">Tất cả (thẻ đến hạn)</option>}
          {types.map((t) => (
            <option key={t} value={t}>
              {TYPE_LABELS[t]}
            </option>
          ))}
        </select>
      </label>
      {groups.length > 0 && (
        <label>
          <span>{type === 'ielts' ? 'Chủ đề' : type === 'phrase' ? 'Nhóm cụm' : 'Cấp độ'}</span>
          <select value={group} onChange={(e) => onChange({ group: e.target.value, topic: '' })}>
            <option value="">Tất cả</option>
            {groups.map((g) => (
              <option key={g} value={g}>
                {type === 'phrase' ? (PHRASE_GROUP_LABELS[g] ?? g) : g}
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
