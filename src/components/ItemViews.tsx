import type { Card, GrammarJp, Ielts, Kanji, Vocab } from '../lib/types';
import { Field, ReportLink, SpeakButton, StatusButtons } from './ui';

/* ---------- Chi tiết đầy đủ (trong modal) ---------- */

export function VocabDetail({ v }: { v: Vocab }) {
  return (
    <div className="detail">
      <div className="detail-head">
        <span className="tag">{v.level}</span>
        <span className="tag muted">{v.topic}</span>
        {v.pos && <span className="tag muted">{v.pos}</span>}
      </div>
      <div className="big-word jp">
        {v.word} <SpeakButton text={v.reading || v.word} lang="ja-JP" />
      </div>
      {v.reading !== v.word && <div className="reading jp">{v.reading}</div>}
      {v.hanViet && <div className="han-viet">{v.hanViet}</div>}
      <Field label="Nghĩa tiếng Việt">{v.vi}</Field>
      <Field label="Tiếng Anh">
        {v.en} {v.ipa && <span className="ipa">{v.ipa}</span>} <SpeakButton text={v.en.split(';')[0]} lang="en-GB" />
      </Field>
      <Field label="Collocation / đồng nghĩa (IELTS)">{v.collocation}</Field>
      {v.exJp && (
        <Field label="Ví dụ">
          <div className="example">
            <div className="jp">
              {v.exJp} <SpeakButton text={v.exJp} lang="ja-JP" />
            </div>
            <div>{v.exVi}</div>
            <div className="muted">{v.exEn}</div>
          </div>
        </Field>
      )}
      <StatusButtons id={v.id} type="vocab" />
      <ReportLink title={`${v.id} ${v.word}`} />
    </div>
  );
}

export function KanjiDetail({ k }: { k: Kanji }) {
  return (
    <div className="detail">
      <div className="detail-head">
        <span className="tag">{k.level}</span>
      </div>
      <div className="kanji-hero jp">{k.kanji}</div>
      <div className="han-viet center">{k.hanViet}</div>
      <Field label="Nghĩa">
        {k.vi} <span className="muted">· {k.en}</span>
      </Field>
      <Field label="Âm On (音読み)">
        <span className="jp">{k.on}</span>
      </Field>
      <Field label="Âm Kun (訓読み)">
        <span className="jp">{k.kun}</span>
      </Field>
      {k.examples.length > 0 && (
        <Field label="Từ ví dụ">
          <ul className="plain-list">
            {k.examples.map((e) => (
              <li key={e.word}>
                <span className="jp strong">{e.word}</span> <span className="jp muted">（{e.reading}）</span> {e.vi}{' '}
                <SpeakButton text={e.reading || e.word} lang="ja-JP" />
              </li>
            ))}
          </ul>
        </Field>
      )}
      <StatusButtons id={k.id} type="kanji" />
      <ReportLink title={`Kanji ${k.kanji}`} />
    </div>
  );
}

export function IeltsDetail({ w }: { w: Ielts }) {
  return (
    <div className="detail">
      <div className="detail-head">
        <span className="tag">{w.topic}</span>
        {w.pos && <span className="tag muted">{w.pos}</span>}
        {w.band && <span className="tag muted">Band {w.band}</span>}
      </div>
      <div className="big-word">
        {w.word} <SpeakButton text={w.word} lang="en-GB" />
      </div>
      <div className="ipa">{w.ipa}</div>
      <Field label="Nghĩa tiếng Việt">{w.vi}</Field>
      <Field label="Tiếng Nhật">
        <span className="jp">
          {w.jp} <span className="muted">（{w.jpReading}）</span>
        </span>{' '}
        <SpeakButton text={w.jpReading || w.jp} lang="ja-JP" />
      </Field>
      <Field label="Collocation / đồng nghĩa">{w.collocation}</Field>
      <Field label="Ví dụ">
        <div className="example">
          <div>
            {w.exEn} <SpeakButton text={w.exEn} lang="en-GB" />
          </div>
          <div>{w.exVi}</div>
          <div className="jp muted">{w.exJp}</div>
        </div>
      </Field>
      <StatusButtons id={w.id} type="ielts" />
      <ReportLink title={`IELTS ${w.word}`} />
    </div>
  );
}

export function GrammarBody({ g }: { g: GrammarJp }) {
  return (
    <>
      <Field label="Cấu trúc">
        <span className="jp">{g.structure}</span>
      </Field>
      {g.exJp && (
        <Field label="Ví dụ">
          <div className="example">
            <div className="jp">
              {g.exJp} <SpeakButton text={g.exJp.replace(/\(.*?\)/g, '')} lang="ja-JP" />
            </div>
            <div>{g.exVi}</div>
            <div className="muted">{g.exEn}</div>
          </div>
        </Field>
      )}
      <Field label="Liên hệ ngữ pháp tiếng Anh">{g.enLink}</Field>
    </>
  );
}

/* ---------- Mặt thẻ flashcard ---------- */

export function CardFront({ card }: { card: Card }) {
  switch (card.type) {
    case 'vocab': {
      const v = card.item as Vocab;
      return <div className="card-front jp">{v.word}</div>;
    }
    case 'kanji': {
      const k = card.item as Kanji;
      return <div className="card-front kanji-hero jp">{k.kanji}</div>;
    }
    case 'grammar': {
      const g = card.item as GrammarJp;
      return <div className="card-front small jp">{g.pattern.split('—')[0].trim()}</div>;
    }
    case 'ielts': {
      const w = card.item as Ielts;
      return (
        <div className="card-front">
          {w.word}
          <div className="ipa">{w.ipa}</div>
        </div>
      );
    }
  }
}

export function CardBack({ card }: { card: Card }) {
  switch (card.type) {
    case 'vocab': {
      const v = card.item as Vocab;
      return (
        <div className="card-back">
          <div className="reading jp">
            {v.reading !== v.word && v.reading} <SpeakButton text={v.reading || v.word} lang="ja-JP" />
          </div>
          {v.hanViet && <div className="han-viet">{v.hanViet}</div>}
          <div className="meaning">{v.vi}</div>
          <div className="muted">{v.en}</div>
          {v.exJp && (
            <div className="example">
              <div className="jp">{v.exJp}</div>
              <div>{v.exVi}</div>
            </div>
          )}
        </div>
      );
    }
    case 'kanji': {
      const k = card.item as Kanji;
      return (
        <div className="card-back">
          <div className="han-viet">{k.hanViet}</div>
          <div className="meaning">{k.vi}</div>
          <div className="jp muted">
            On: {k.on || '—'} · Kun: {k.kun || '—'}
          </div>
          <ul className="plain-list">
            {k.examples.map((e) => (
              <li key={e.word}>
                <span className="jp">{e.word}（{e.reading}）</span> {e.vi}
              </li>
            ))}
          </ul>
        </div>
      );
    }
    case 'grammar': {
      const g = card.item as GrammarJp;
      return (
        <div className="card-back left">
          <div className="meaning">{g.pattern}</div>
          <GrammarBody g={g} />
        </div>
      );
    }
    case 'ielts': {
      const w = card.item as Ielts;
      return (
        <div className="card-back">
          <SpeakButton text={w.word} lang="en-GB" />
          <div className="meaning">{w.vi}</div>
          <div className="jp muted">
            {w.jp}（{w.jpReading}）
          </div>
          <div className="muted">{w.collocation}</div>
          <div className="example">
            <div>{w.exEn}</div>
            <div>{w.exVi}</div>
          </div>
        </div>
      );
    }
  }
}
