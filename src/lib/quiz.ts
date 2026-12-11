import { shuffle } from './data';
import { englishMeaning, grammarTranslation, kanjiMeaning, vocabMeaning } from './pair';
import type { Card, EnglishWord, GrammarJp, Kanji, Pair, Vocab } from './types';

export const QUESTIONS_PER_QUIZ = 10;
const OPTIONS_PER_QUESTION = 4;
/** Bộ đã lọc quá nhỏ thì lấy đáp án nhiễu từ cả loại */
const MIN_DECK_FOR_DISTRACTORS = 8;

export interface CardQuestion {
  prompt: string;
  hint: string;
  promptJp: boolean;
  optionsJp: boolean;
  /** Văn bản đáp án của một thẻ bất kỳ (dùng cho cả đáp án đúng và nhiễu) */
  answerOf: (c: Card) => string;
}

export interface Question {
  card: Card;
  reverse: boolean;
  prompt: string;
  hint: string;
  promptJp: boolean;
  optionsJp: boolean;
  options: string[];
  answer: number;
}

/** Cách hỏi một thẻ theo cặp ngôn ngữ; reverse = hỏi nghĩa → chọn từ. */
export function describeCard(card: Card, reverse: boolean, pair: Pair): CardQuestion {
  switch (card.type) {
    case 'vocab': {
      const v = card.item as Vocab;
      const meaning = (c: Card) => vocabMeaning(c.item as Vocab, pair);
      return reverse
        ? { prompt: meaning(card), hint: 'Từ tiếng Nhật nào có nghĩa này?', promptJp: false, optionsJp: true, answerOf: (c) => (c.item as Vocab).word }
        : { prompt: v.word, hint: v.reading !== v.word ? v.reading : 'Nghĩa của từ này là gì?', promptJp: true, optionsJp: false, answerOf: meaning };
    }
    case 'kanji': {
      const k = card.item as Kanji;
      return {
        prompt: k.kanji,
        hint: pair === 'en-jp' ? 'Nghĩa tiếng Anh của chữ này?' : 'Âm Hán Việt và nghĩa của chữ này?',
        promptJp: true,
        optionsJp: false,
        answerOf: (c) => kanjiMeaning(c.item as Kanji, pair),
      };
    }
    case 'grammar': {
      const g = card.item as GrammarJp;
      return {
        prompt: g.exJp,
        hint: `Câu ví dụ dùng mẫu nào? (${grammarTranslation(g, pair)})`,
        promptJp: true,
        optionsJp: true,
        answerOf: (c) => (c.item as GrammarJp).pattern,
      };
    }
    case 'english':
    case 'ielts': {
      const w = card.item as EnglishWord;
      const toJp = pair === 'en-jp';
      const meaning = (c: Card) => englishMeaning(c.item as EnglishWord, pair);
      return reverse
        ? { prompt: meaning(card), hint: 'Từ tiếng Anh nào có nghĩa này?', promptJp: toJp, optionsJp: false, answerOf: (c) => (c.item as EnglishWord).word }
        : { prompt: w.word, hint: w.ipa || 'Nghĩa của từ này là gì?', promptJp: false, optionsJp: toJp, answerOf: meaning };
    }
  }
}

const canReverse = (c: Card) => c.type === 'vocab' || c.type === 'english' || c.type === 'ielts';

export function buildQuestions(deck: Card[], pool: Card[], pair: Pair): Question[] {
  const usable = deck.filter((c) => c.type !== 'grammar' || (c.item as GrammarJp).exJp);
  const source = deck.length >= MIN_DECK_FOR_DISTRACTORS ? deck : pool;
  return shuffle(usable)
    .slice(0, QUESTIONS_PER_QUIZ)
    .map((card) => {
      const reverse = canReverse(card) && Math.random() < 0.5;
      const q = describeCard(card, reverse, pair);
      const correct = q.answerOf(card);
      const distractors: string[] = [];
      for (const c of shuffle(source)) {
        const t = q.answerOf(c);
        if (t && t !== correct && !distractors.includes(t)) distractors.push(t);
        if (distractors.length === OPTIONS_PER_QUESTION - 1) break;
      }
      const options = shuffle([correct, ...distractors]);
      return {
        card,
        reverse,
        prompt: q.prompt,
        hint: q.hint,
        promptJp: q.promptJp,
        optionsJp: q.optionsJp,
        options,
        answer: options.indexOf(correct),
      };
    });
}
