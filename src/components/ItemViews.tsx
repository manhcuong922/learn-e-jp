import { englishMeaning, grammarTranslation, usePair } from '../lib/pair';
import type { Card, EnglishWord, GrammarJp, Kanji, Vocab } from '../lib/types';
import { Field, ReportLink, Romaji, SpeakButton, StatusButtons } from './ui';

/* ---------- Khối dùng chung ---------- */

function JpReading({ reading, romaji, word }: { reading: string; romaji: string; word?: string }) {
  return (
    <div className="reading">
      {reading !== word && <span className="jp">{reading}</span>} <Romaji text={romaji} />{' '}
      <SpeakButton text={reading || word || ''} lang="ja-JP" />
    </div>
  );
}

function Example({ lines }: { lines: { text: string; jp?: boolean; speak?: 'ja-JP' | 'en-GB'; muted?: boolean }[] }) {
  const shown = lines.filter((l) => l.text);
  if (!shown.length) return null;
  return (
    <div className="example">
      {shown.map((l) => (
        <div key={l.text} className={`${l.jp ? 'jp' : ''} ${l.muted ? 'muted' : ''}`}>
          {l.text} {l.speak && <SpeakButton text={l.text} lang={l.speak} />}
        </div>
      ))}
    </div>
  );
}

/* ---------- Chi tiết đầy đủ (trong modal) ---------- */

export function VocabDetail({ v }: { v: Vocab }) {
  const { pair } = usePair();
  const toEn = pair === 'en-jp';
  return (
    <div className="detail">
      <div className="detail-head">
        <span className="tag">{v.level}</span>
        <span className="tag muted">{v.topic}</span>
        {v.pos && <span className="tag muted">{v.pos}</span>}
      </div>
      <div className="big-word jp">{v.word}</div>
      <JpReading reading={v.reading} romaji={v.romaji} word={v.word} />
      {!toEn && v.hanViet && <div className="han-viet">{v.hanViet}</div>}
      {toEn ? (
        <>
          <Field label="English">
            <span className="meaning">{v.en}</span> {v.ipa && <span className="ipa">{v.ipa}</span>}{' '}
            <SpeakButton text={v.en.split(';')[0]} lang="en-GB" />
          </Field>
          <Field label="Collocation">{v.collocation}</Field>
        </>
      ) : (
        <Field label="Nghĩa tiếng Việt">
          <span className="meaning">{v.vi}</span>
        </Field>
      )}
      <Field label="Ví dụ">
        <Example
          lines={[
            { text: v.exJp, jp: true, speak: 'ja-JP' },
            { text: toEn ? v.exEn : v.exVi },
          ]}
        />
      </Field>
      <StatusButtons id={v.id} type="vocab" />
      <ReportLink title={`${v.id} ${v.word}`} />
    </div>
  );
}

export function KanjiDetail({ k }: { k: Kanji }) {
  const { pair } = usePair();
  const toEn = pair === 'en-jp';
  return (
    <div className="detail">
      <div className="detail-head">
        <span className="tag">{k.level}</span>
      </div>
      <div className="kanji-hero jp">{k.kanji}</div>
      {!toEn && <div className="han-viet center">{k.hanViet}</div>}
      <Field label={toEn ? 'Meaning' : 'Nghĩa'}>
        <span className="meaning">{toEn ? k.en : k.vi}</span>
      </Field>
      <Field label="Âm On (音読み)">
        <span className="jp">{k.on}</span> <Romaji text={k.onRomaji} upper />
      </Field>
      <Field label="Âm Kun (訓読み)">
        <span className="jp">{k.kun}</span> <Romaji text={k.kunRomaji} />
      </Field>
      {k.examples.length > 0 && (
        <Field label="Từ ví dụ">
          <ul className="plain-list">
            {k.examples.map((e) => (
              <li key={e.word}>
                <span className="jp strong">{e.word}</span> <span className="jp muted">（{e.reading}）</span>{' '}
                <Romaji text={e.romaji} /> {!toEn && e.vi} <SpeakButton text={e.reading || e.word} lang="ja-JP" />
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

export function EnglishDetail({ w, type }: { w: EnglishWord; type: 'english' | 'ielts' }) {
  const { pair } = usePair();
  const toJp = pair === 'en-jp';
  return (
    <div className="detail">
      <div className="detail-head">
        <span className="tag">{w.level}</span>
        <span className="tag muted">{w.topic}</span>
        {w.pos && <span className="tag muted">{w.pos}</span>}
        {w.band && <span className="tag muted">Band {w.band}</span>}
      </div>
      <div className="big-word">
        {w.word} <SpeakButton text={w.word} lang="en-GB" />
      </div>
      <div className="ipa">{w.ipa}</div>
      {toJp ? (
        <Field label="日本語">
          <span className="jp meaning">{w.jp}</span> <span className="jp muted">（{w.jpReading}）</span>{' '}
          <Romaji text={w.jpRomaji} /> <SpeakButton text={w.jpReading || w.jp} lang="ja-JP" />
        </Field>
      ) : (
        <Field label="Nghĩa tiếng Việt">
          <span className="meaning">{w.vi}</span>
        </Field>
      )}
      <Field label="Nghĩa tương tự">{w.senses}</Field>
      <Field label="Collocation / đồng nghĩa">{w.collocation}</Field>
      <Field label="Ví dụ">
        <Example
          lines={[
            { text: w.exEn, speak: 'en-GB' },
            toJp ? { text: w.exJp, jp: true } : { text: w.exVi },
          ]}
        />
      </Field>
      <StatusButtons id={w.id} type={type} />
      <ReportLink title={`${w.id} ${w.word}`} />
    </div>
  );
}

export function GrammarBody({ g }: { g: GrammarJp }) {
  const { pair } = usePair();
  return (
    <>
      <Field label="Cấu trúc">
        <span className="jp">{g.structure}</span>
      </Field>
      <Field label="Ví dụ">
        <Example
          lines={[
            { text: g.exJp, jp: true, speak: 'ja-JP' },
            { text: grammarTranslation(g, pair) },
          ]}
        />
      </Field>
      <Field label="Liên hệ ngữ pháp tiếng Anh">{g.enLink}</Field>
    </>
  );
}

/* ---------- Mặt thẻ flashcard ---------- */

export function CardFront({ card }: { card: Card }) {
  switch (card.type) {
    case 'vocab':
      return <div className="card-front jp">{(card.item as Vocab).word}</div>;
    case 'kanji':
      return <div className="card-front kanji-hero jp">{(card.item as Kanji).kanji}</div>;
    case 'grammar':
      return <div className="card-front small jp">{(card.item as GrammarJp).pattern.split('—')[0].trim()}</div>;
    case 'english':
    case 'ielts': {
      const w = card.item as EnglishWord;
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
  const { pair } = usePair();
  const toEn = pair === 'en-jp';
  switch (card.type) {
    case 'vocab': {
      const v = card.item as Vocab;
      return (
        <div className="card-back">
          <JpReading reading={v.reading} romaji={v.romaji} word={v.word} />
          {!toEn && v.hanViet && <div className="han-viet">{v.hanViet}</div>}
          <div className="meaning">{toEn ? v.en : v.vi}</div>
          <Example lines={[{ text: v.exJp, jp: true }, { text: toEn ? v.exEn : v.exVi }]} />
        </div>
      );
    }
    case 'kanji': {
      const k = card.item as Kanji;
      return (
        <div className="card-back">
          {!toEn && <div className="han-viet">{k.hanViet}</div>}
          <div className="meaning">{toEn ? k.en : k.vi}</div>
          <div className="jp muted">
            On: {k.on || '—'} <Romaji text={k.onRomaji} upper /> · Kun: {k.kun || '—'} <Romaji text={k.kunRomaji} />
          </div>
          <ul className="plain-list">
            {k.examples.map((e) => (
              <li key={e.word}>
                <span className="jp">
                  {e.word}（{e.reading}）
                </span>{' '}
                <Romaji text={e.romaji} /> {!toEn && e.vi}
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
    case 'english':
    case 'ielts': {
      const w = card.item as EnglishWord;
      return (
        <div className="card-back">
          <SpeakButton text={w.word} lang="en-GB" />
          <div className="meaning">{englishMeaning(w, pair)}</div>
          {pair === 'en-jp' && (
            <div className="jp muted">
              {w.jpReading} <Romaji text={w.jpRomaji} />
            </div>
          )}
          {w.senses && <div className="muted">≈ {w.senses}</div>}
          <Example lines={[{ text: w.exEn }, pair === 'en-jp' ? { text: w.exJp, jp: true } : { text: w.exVi }]} />
        </div>
      );
    }
  }
}
