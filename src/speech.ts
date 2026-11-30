/**
 * Reads words aloud with the device's French voice (speechSynthesis). Silent if unavailable or if
 * the sound is muted. iOS only allows speech that starts inside a user gesture, so `primeSpeech()`
 * is called synchronously from the tap that opens the word screen.
 */
import { isMuted, audioSuspect, pauseForSpeech, speechStarted } from './audio';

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

let pendingTimer = 0;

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
    // Installed iOS web apps sometimes return an empty voice list: speak anyway in French and let
    // the system pick its French voice. Stay silent only if voices are listed and none is French.
    if (!voice && list.length > 0) return;
    clearTimeout(pendingTimer);
    const expected = 0.5 + text.length * 0.09;
    pauseForSpeech(expected);
    if (speechSynthesis.speaking || speechSynthesis.pending) {
      // iOS: cancel() immediately followed by speak() causes long silences and cut-off words,
      // so leave it a moment between the two
      speechSynthesis.cancel();
      pendingTimer = window.setTimeout(() => speakNow(text, expected), 350);
    } else speakNow(text, expected);
  } catch {
    /* ignore */
  }
}

function utter(text: string) {
  const u = new SpeechSynthesisUtterance(text);
  if (voice) u.voice = voice;
  u.lang = voice?.lang ?? 'fr-FR';
  u.rate = 0.85;
  u.pitch = 1.1;
  return u;
}

function speakNow(text: string, expected: number) {
  try {
    // iOS swallows the first syllable while the audio output wakes up ("Navion"): a short, almost
    // silent warm-up utterance goes first, then a comma gives a tiny pause before the word.
    const warm = utter(' ');
    warm.volume = 0.01;
    warm.rate = 2;
    const u = utter(`, ${text}`);
    u.onstart = () => speechStarted(expected);
    u.onend = u.onerror = audioSuspect;
    speechSynthesis.speak(warm);
    speechSynthesis.speak(u);
  } catch {
    audioSuspect();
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
