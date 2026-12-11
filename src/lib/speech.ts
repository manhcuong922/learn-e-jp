export type SpeechLang = 'ja-JP' | 'en-GB' | 'en-US';

export const speechSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

export const RATE_NORMAL = 0.9;
export const RATE_SLOW = 0.6;

function pickVoice(lang: SpeechLang): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices();
  const norm = (v: SpeechSynthesisVoice) => v.lang.replace('_', '-');
  return voices.find((v) => norm(v) === lang) ?? voices.find((v) => norm(v).startsWith(lang.slice(0, 2)));
}

/** Đọc to bằng giọng của trình duyệt (Web Speech API). */
export function speak(text: string, lang: SpeechLang, rate = RATE_NORMAL) {
  if (!speechSupported || !text) return;
  try {
    const synth = window.speechSynthesis;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang;
    u.rate = rate;
    try {
      const voice = pickVoice(lang);
      if (voice) u.voice = voice;
    } catch {
      /* giọng không dùng được → để trình duyệt tự chọn theo u.lang */
    }
    synth.speak(u);
  } catch (e) {
    // Lỗi giọng đọc không được làm hỏng trang
    console.warn('Không phát được âm thanh', e);
  }
}

export function stopSpeaking() {
  if (speechSupported) window.speechSynthesis.cancel();
}

/** Máy có giọng đọc cho ngôn ngữ này không (danh sách giọng có thể nạp chậm → dùng onVoicesChanged). */
export const hasVoice = (lang: SpeechLang) => speechSupported && !!pickVoice(lang);

export function onVoicesChanged(cb: () => void): () => void {
  if (!speechSupported) return () => undefined;
  window.speechSynthesis.addEventListener('voiceschanged', cb);
  return () => window.speechSynthesis.removeEventListener('voiceschanged', cb);
}

/* ---------- Nhận giọng nói (luyện phát âm) ---------- */

interface RecognitionAlternative {
  transcript: string;
}
interface RecognitionEvent {
  results: ArrayLike<ArrayLike<RecognitionAlternative>>;
}
interface RecognitionErrorEvent {
  error: string;
}
interface Recognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((e: RecognitionEvent) => void) | null;
  onerror: ((e: RecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type RecognitionCtor = new () => Recognition;

const RecognitionImpl: RecognitionCtor | undefined =
  typeof window === 'undefined'
    ? undefined
    : ((window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor }).SpeechRecognition ??
      (window as unknown as { webkitSpeechRecognition?: RecognitionCtor }).webkitSpeechRecognition);

export const recognitionSupported = !!RecognitionImpl;

const RECOGNITION_ERRORS: Record<string, string> = {
  'not-allowed': 'Bạn chưa cho phép dùng micro. Bấm biểu tượng ổ khóa trên thanh địa chỉ → cho phép Micro.',
  'service-not-allowed': 'Trình duyệt chặn nhận giọng nói. Hãy dùng Chrome hoặc Edge.',
  'no-speech': 'Không nghe thấy gì — hãy nói to, rõ hơn và thử lại.',
  'audio-capture': 'Không tìm thấy micro trên máy.',
  network: 'Nhận giọng nói cần kết nối Internet.',
};

export const recognitionErrorMessage = (code: string) => RECOGNITION_ERRORS[code] ?? `Lỗi nhận giọng nói (${code}).`;

export interface Listening {
  /** Các phương án câu máy nghe được (tốt nhất trước); rỗng nếu không nghe được gì */
  result: Promise<string[]>;
  stop: () => void;
}

/** Nghe một câu nói qua micro. Lỗi trả về dưới dạng Error có message là mã lỗi. */
export function listen(lang: 'ja-JP' | 'en-US'): Listening {
  if (!RecognitionImpl) return { result: Promise.reject(new Error('unsupported')), stop: () => undefined };
  const rec = new RecognitionImpl();
  rec.lang = lang;
  rec.interimResults = false;
  rec.maxAlternatives = 5;
  rec.continuous = false;
  const result = new Promise<string[]>((resolve, reject) => {
    let heard: string[] = [];
    rec.onresult = (e) => {
      const first = e.results[0];
      heard = Array.from({ length: first?.length ?? 0 }, (_, i) => first[i].transcript.trim()).filter(Boolean);
    };
    rec.onerror = (e) => reject(new Error(e.error));
    rec.onend = () => resolve(heard);
  });
  rec.start();
  return { result, stop: () => rec.stop() };
}
