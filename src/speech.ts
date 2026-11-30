/**
 * Reads words aloud with the device's French voice (speechSynthesis). Silent if unavailable or if
 * the sound is muted. iOS only allows speech that starts inside a user gesture, so `primeSpeech()`
 * is called synchronously from the tap that opens the word screen.
 */
import { isMuted, audioSuspect, pauseForSpeech } from './audio';

let voice: SpeechSynthesisVoice | null = null;

function pickVoice() {
  try {
    const voices = speechSynthesis.getVoices();
    voice = voices.find((v) => v.lang === 'fr-FR' && /amélie|audrey|thomas|google/i.test(v.name)) ?? voices.find((v) => v.lang.startsWith('fr')) ?? null;
  } catch {
    voice = null;
  }
}

if (typeof speechSynthesis !== 'undefined') {
  pickVoice();
  speechSynthesis.addEventListener?.('voiceschanged', pickVoice);
}

/** Called synchronously from the tap that opens the word screen: iOS then allows the voice. */
export function primeSpeech() {
  try {
    if (typeof speechSynthesis === 'undefined' || isMuted()) return;
    const u = new SpeechSynthesisUtterance(' ');
    u.volume = 0;
    speechSynthesis.speak(u);
  } catch {
    /* ignore */
  }
}

export function say(text: string) {
  try {
    if (typeof speechSynthesis === 'undefined' || isMuted()) return;
    if (!voice) pickVoice();
    let list: SpeechSynthesisVoice[] = [];
    try {
      list = speechSynthesis.getVoices();
    } catch {
      /* ignore */
    }
    // Installed iOS web apps often return an empty voice list: speak anyway in French and let the
    // system pick its French voice. Stay silent only if voices are listed and none is French.
    if (!voice && list.length > 0) return;
    // cancel only if something is queued: an unconditional cancel can stall iOS Safari
    if (speechSynthesis.speaking || speechSynthesis.pending) speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    if (voice) u.voice = voice;
    u.lang = voice?.lang ?? 'fr-FR';
    u.rate = 0.85;
    u.pitch = 1.1;
    // the voice and the sound effects take turns (they cut each other on iOS)
    pauseForSpeech(0.5 + text.length * 0.09);
    u.onend = u.onerror = audioSuspect;
    speechSynthesis.speak(u);
  } catch {
    /* ignore */
  }
}

/** For the parents' area: which voice will be used. */
export function voiceInfo(): string {
  if (typeof speechSynthesis === 'undefined') return 'Lecture vocale indisponible sur cet appareil.';
  pickVoice();
  let n = 0;
  try {
    n = speechSynthesis.getVoices().length;
  } catch {
    /* ignore */
  }
  if (voice) return `Voix utilisée : ${voice.name} (${voice.lang}) — ${n} voix sur l’appareil.`;
  if (n === 0) return 'La liste des voix n’est pas fournie par l’appareil : la voix française par défaut sera utilisée.';
  return 'Aucune voix française trouvée sur l’appareil : les mots ne seront pas lus.';
}
