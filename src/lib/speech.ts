export type SpeechLang = 'ja-JP' | 'en-GB';

export const speechSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

/** Đọc to bằng giọng của trình duyệt (Web Speech API). */
export function speak(text: string, lang: SpeechLang) {
  if (!speechSupported || !text) return;
  const synth = window.speechSynthesis;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang;
  u.rate = 0.9;
  const voices = synth.getVoices();
  const voice =
    voices.find((v) => v.lang.replace('_', '-') === lang) ??
    voices.find((v) => v.lang.startsWith(lang.slice(0, 2)));
  if (voice) u.voice = voice;
  synth.speak(u);
}
