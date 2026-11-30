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
    // only speak with a French voice: an English voice reading French would be worse than silence
    if (!voice || !voice.lang.startsWith('fr')) return;
    // cancel only if something is queued: an unconditional cancel can stall iOS Safari
    if (speechSynthesis.speaking || speechSynthesis.pending) speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voice;
    u.lang = voice.lang;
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
