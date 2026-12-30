import { LANGS, currentLang } from "./i18n";

/** Aplikasi asli memakai rekaman suara. Prototipe memakai suara bawaan browser. */
export function speak(text: string) {
  if (typeof speechSynthesis === "undefined") return;
  const voice = speechSynthesis.getVoices().find((v) => v.lang.replace("_", "-").startsWith(currentLang()) && v.localService);
  if (!voice) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = LANGS[currentLang()].tag;
  u.voice = voice;
  speechSynthesis.speak(u);
}

export const hush = () => typeof speechSynthesis !== "undefined" && speechSynthesis.cancel();

let ctx: AudioContext | null = null;
export function beep(freq: number) {
  try {
    ctx ??= new AudioContext();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.06, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.15);
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + 0.16);
  } catch {
    /* audio tidak tersedia */
  }
}
