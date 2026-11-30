#!/usr/bin/env python3
"""
Generates the letter sounds of the app with Piper (neural TTS, offline, free) — driven by
src/letters.ts (exported to letters.json by export-letters.ts). Run through run.sh.

For each letter:
  <id>-son.mp3     the letter's sound alone ("mmm", "gue", "a")
  <id>-mot.mp3     the sound, a short pause, then the theme word ("mmm… moto")
  <id>-phrase.mp3  big kids: "La lettre M fait mmm, comme dans moto"
plus index.json (labels, durations, automatic checks, review notes) for the preview page.

Isolated sounds are never given as letters (they would be read "èm"): Piper receives IPA
phonemes ([[ ... ]]). Its raw output is then cleaned, because a neural voice tends to add a vowel
after a consonant ("sss-e") or to drag the vowel of a plosive ("gueu"):
  hold   : the most stable / most fricative part of the consonant is kept, then stretched to ~0.9 s
           with a pitch-preserving time stretch (ffmpeg atempo);
  short  : the burst plus a very short vowel (~70 ms) is kept;
  vowel  : clean, medium length;
  breath : a soft synthetic breath (the silent H).
Everything is trimmed, normalised, faded out and encoded as light mono mp3.
"""
import argparse, io, json, os, subprocess, sys, tempfile, wave
import numpy as np
from piper import PiperVoice, SynthesisConfig

SR = 22050
TARGET_HOLD = 0.9
FRICATIVES = {'f', 's', 'z', 'ʒ', 'v'}


def synth(voice, text, length_scale=1.0):
    buf = io.BytesIO()
    with wave.open(buf, 'wb') as w:
        voice.synthesize_wav(text, w, syn_config=SynthesisConfig(length_scale=length_scale, noise_scale=0.35, noise_w_scale=0.5))
    buf.seek(0)
    with wave.open(buf, 'rb') as r:
        sr = r.getframerate()
        x = np.frombuffer(r.readframes(r.getnframes()), dtype=np.int16).astype(np.float32) / 32768
    return x, sr


def frames(x, sr, win=0.02, hop=0.01):
    n, h = int(win * sr), int(hop * sr)
    idx = range(0, max(1, len(x) - n), h)
    return [x[i:i + n] for i in idx], h


def band_energies(x, sr):
    """per-frame total energy, high-band (>3 kHz) ratio and low-band (<900 Hz) energy"""
    fr, hop = frames(x, sr)
    tot, hf, lf = [], [], []
    for f in fr:
        spec = np.abs(np.fft.rfft(f * np.hanning(len(f)))) ** 2
        freqs = np.fft.rfftfreq(len(f), 1 / sr)
        t = spec.sum() + 1e-12
        tot.append(t)
        hf.append(spec[freqs > 3000].sum() / t)
        lf.append(spec[freqs < 900].sum())
    return np.array(tot), np.array(hf), np.array(lf), hop


def trim(x, sr, thr_db=-38):
    tot, _, _, hop = band_energies(x, sr)
    db = 10 * np.log10(tot / tot.max())
    on = np.where(db > thr_db)[0]
    if not len(on):
        return x
    a, b = on[0] * hop, min(len(x), (on[-1] + 2) * hop + int(0.02 * sr))
    return x[a:b]


def fade(x, sr, fin=0.01, fout=0.06):
    x = x.copy()
    a, b = int(fin * sr), int(fout * sr)
    if a: x[:a] *= np.linspace(0, 1, a)
    if b and b < len(x): x[-b:] *= np.linspace(1, 0, b) ** 1.5
    return x


def normalize(x, peak=0.89, rms_target=0.1):
    rms = np.sqrt(np.mean(x ** 2)) + 1e-9
    x = x * min(rms_target / rms, peak / (np.abs(x).max() + 1e-9))
    return x


def stretch(x, sr, factor):
    """pitch-preserving time stretch with ffmpeg atempo (factor < 1 = longer)"""
    chain, f = [], factor
    while f < 0.5:
        chain.append('atempo=0.5'); f /= 0.5
    chain.append(f'atempo={f:.4f}')
    with tempfile.TemporaryDirectory() as d:
        a, b = os.path.join(d, 'a.wav'), os.path.join(d, 'b.wav')
        write_wav(a, x, sr)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', a, '-filter:a', ','.join(chain), b], check=True)
        with wave.open(b, 'rb') as r:
            return np.frombuffer(r.readframes(r.getnframes()), dtype=np.int16).astype(np.float32) / 32768


def write_wav(path, x, sr):
    with wave.open(path, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
        w.writeframes((np.clip(x, -1, 1) * 32767).astype(np.int16).tobytes())


def to_mp3(path, x, sr):
    with tempfile.TemporaryDirectory() as d:
        a = os.path.join(d, 'a.wav')
        write_wav(a, x, sr)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', a, '-ac', '1', '-ar', '22050', '-codec:a', 'libmp3lame', '-b:a', '48k', path], check=True)


def silence(sr, s):
    return np.zeros(int(s * sr), dtype=np.float32)


# ------------------------------------------------------------------------------------------

def loop_to(seg, sr, target, xf=0.04):
    """repeat a noise segment with crossfades up to `target` seconds (for f / s: a hiss loops seamlessly)"""
    n, x = int(target * sr), int(xf * sr)
    out = seg.copy()
    while len(out) < n:
        a = out[-x:] * np.linspace(1, 0, x) + seg[:x] * np.linspace(0, 1, x)
        out = np.concatenate([out[:-x], a, seg[x:]])
    return out[:n]


def flux(x, sr):
    """per-frame spectral change (low = steady sound)"""
    fr, hop = frames(x, sr)
    specs = [np.log(np.abs(np.fft.rfft(f * np.hanning(len(f)))) + 1e-6) for f in fr]
    fl = [0.0] + [float(np.mean(np.abs(specs[i] - specs[i - 1]))) for i in range(1, len(specs))]
    return np.array(fl), hop


def steadiest(values, n, win, limit):
    """start index of the window of `win` frames with the lowest mean value, within [0, limit)"""
    limit = max(win + 1, min(limit, n))
    best, bi = 1e9, 0
    for i in range(0, limit - win):
        m = values[i:i + win].mean()
        if m < best:
            best, bi = m, i
    return bi


def add_frication(y, sr):
    """The voice renders /v/ as a hum with no friction noise: muffle the hum (lips almost closed)
    and add a light band of noise (2-7 kHz) following its loudness, so it sounds like "vvv"."""
    Y = np.fft.rfft(y)
    f = np.fft.rfftfreq(len(y), 1 / sr)
    Y[f > 900] *= 0.25
    hum = np.fft.irfft(Y, len(y))
    noise = np.random.default_rng(3).standard_normal(len(y))
    N = np.fft.rfft(noise)
    N[(f < 2000) | (f > 7000)] = 0
    noise = np.fft.irfft(N, len(y))
    env = np.convolve(np.abs(y), np.ones(400) / 400, 'same')
    noise = noise / (np.abs(noise).max() + 1e-9) * env / (env.max() + 1e-9)
    return normalize(hum) + 0.12 * noise


def make_hold(voice, ipa):
    x, sr = synth(voice, f'[[ {ipa}ːːː ]]', 2.4)
    x = trim(x, sr)
    tot, hf, lf, hop = band_energies(x, sr)
    n = len(tot)
    if ipa in {'f', 's'}:
        # voiceless: keep the frames that are really noise (not the vowel the model adds after)
        good = hf > 0.55 * hf.max()
        idx = np.where(good)[0]
        # longest run of noise
        runs, start = [], idx[0] if len(idx) else 0
        for k in range(1, len(idx) + 1):
            if k == len(idx) or idx[k] != idx[k - 1] + 1:
                runs.append((start, idx[k - 1] + 1))
                if k < len(idx): start = idx[k]
        a, b = max(runs, key=lambda r: r[1] - r[0]) if runs else (n // 4, 3 * n // 4)
        m = int((b - a) * 0.12)
        seg = x[(a + m) * hop:(b - m) * hop]
        y = loop_to(seg, sr, TARGET_HOLD)
        info = {'raw_run_ms': int(len(seg) / sr * 1000), 'method': 'noise loop'}
    else:
        # voiced (m n l ʁ j v z ʒ): the steadiest 120 ms in the first 70 % (the tail drifts to a vowel);
        # for voiced fricatives, among the noisiest frames
        fl, _ = flux(x, sr)
        cost = fl.copy()
        if ipa in {'v', 'z', 'ʒ'}:
            cost = cost - 2.0 * hf  # prefer frames with more frication noise
        win = 12
        a = steadiest(cost, n, win, int(n * 0.7))
        seg = x[a * hop:(a + win) * hop + int(0.01 * sr)]
        y = stretch(seg, sr, max(0.12, len(seg) / sr / TARGET_HOLD))
        if ipa == 'v':
            y = add_frication(y, sr)
        info = {'raw_run_ms': int(len(seg) / sr * 1000), 'method': 'steady window + time stretch', 'noise_ratio': round(float(hf[a:a + win].mean()), 2)}
    y = fade(normalize(y), sr, 0.05, 0.15)
    return y, sr, info


def make_short(voice, ipa):
    x, sr = synth(voice, f'[[ {ipa} ]]', 1.0)
    x = trim(x, sr, -40)
    tot, hf, lf, hop = band_energies(x, sr)
    if ipa == 'ks':
        # "kss" without any vowel in between: the burst of a k, then the s hiss
        k, _, _ = make_short(voice, 'kə')
        burst = k[:int(0.045 * sr)]
        sh, _, _ = make_hold(voice, 's')
        y = np.concatenate([burst, sh[:int(0.32 * sr)] * 0.8])
        return fade(normalize(y), sr, 0.003, 0.08), sr, {'method': 'k burst + s hiss'}
    # vowel onset = first frame where the low band carries a strong voiced energy
    lfn = lf / (lf.max() + 1e-12)
    voiced = np.where(lfn > 0.35)[0]
    v0 = voiced[0] * hop if len(voiced) else int(0.05 * sr)
    # burst = start of the sound (just before the vowel); keep ~70 ms of vowel only
    b0 = max(0, v0 - int(0.06 * sr))
    y = x[b0:min(len(x), v0 + int(0.07 * sr))]
    info = {'vowel_kept_ms': 70, 'raw_vowel_ms': int((len(x) - v0) / sr * 1000)}
    return fade(normalize(y), sr, 0.003, 0.035), sr, info


def make_vowel(voice, ipa):
    x, sr = synth(voice, f'[[ {ipa}ː ]]', 2.2)
    x = trim(x, sr, -30)
    tot, hf, lf, hop = band_energies(x, sr)
    lfn = lf / (lf.max() + 1e-12)
    voiced = np.where(lfn > 0.25)[0]
    v0 = max(0, voiced[0] * hop - int(0.01 * sr)) if len(voiced) else 0
    y = x[v0:v0 + int(0.5 * sr)]
    return fade(normalize(y), sr, 0.02, 0.12), sr, {'kept_ms': int(len(y) / sr * 1000)}


def make_breath(sr=SR):
    """a soft, playful breath ("hhh") for the silent H"""
    rng = np.random.default_rng(7)
    n = int(0.7 * sr)
    noise = rng.standard_normal(n).astype(np.float32)
    # band-pass by smoothing differences (cheap): emphasise 500-2500 Hz
    k = np.ones(6) / 6
    y = np.convolve(noise, k, 'same') - np.convolve(noise, np.ones(40) / 40, 'same')
    env = np.concatenate([np.linspace(0, 1, int(0.18 * sr)), np.linspace(1, 0, n - int(0.18 * sr)) ** 1.6])
    y = y * env
    return normalize(y, rms_target=0.06), sr, {'synthetic': True}


def make_sound(voice, snd):
    kind, ipa = snd['kind'], snd['ipa']
    if kind == 'hold': return make_hold(voice, ipa)
    if kind == 'short': return make_short(voice, ipa)
    if kind == 'vowel': return make_vowel(voice, ipa)
    return make_breath()


def say(voice, text, ls=1.05):
    """a word or a sentence: gentle trimming so quiet endings ("quilles", "lapin") are kept"""
    x, sr = synth(voice, text, ls)
    y = trim(x, sr, -50)
    return normalize(np.concatenate([y, silence(sr, 0.06)])), sr


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--voice', required=True)
    ap.add_argument('--data', required=True)
    ap.add_argument('--out', required=True)
    ap.add_argument('--review', default='')
    ap.add_argument('--only', default='')
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    voice = PiperVoice.load(a.voice)
    letters = json.load(open(a.data))
    review = json.load(open(a.review)) if a.review and os.path.exists(a.review) else {}
    index = []
    for L in letters:
        lid = L['id'].lower()
        if a.only and L['id'] not in a.only:
            continue
        s, sr, info = make_sound(voice, L['sound'])
        spoken = L.get('sayAs') or L['word']
        word, wsr = say(voice, spoken + '.')
        to_mp3(f"{a.out}/{lid}-son.mp3", s, sr)
        # "mmm… moto" (the silent H: just the word, said normally)
        mot = word if L['sound']['kind'] == 'breath' else np.concatenate([s, silence(sr, 0.28), word])
        to_mp3(f"{a.out}/{lid}-mot.mp3", fade(mot, sr, 0.005, 0.08), sr)
        # big kids' sentence
        if L['sound']['kind'] == 'breath':
            ph, _ = say(voice, f"La lettre {L['char']} ne fait pas de bruit, comme dans {spoken}.", 1.0)
        else:
            head, _ = say(voice, f"La lettre {L['char']} fait", 1.0)
            tail, _ = say(voice, f"comme dans {spoken}.", 1.0)
            parts = [head, silence(sr, 0.12)]
            if L['altSound']:
                alt, _, _ = make_sound(voice, L['altSound'])
                also, _ = say(voice, 'et aussi', 1.0)
                parts += [alt, silence(sr, 0.18), also, silence(sr, 0.12)]
            parts += [s, silence(sr, 0.22), tail]
            ph = np.concatenate(parts)
        to_mp3(f"{a.out}/{lid}-phrase.mp3", fade(ph, sr, 0.005, 0.1), sr)
        entry = {
            'id': L['id'], 'word': L['word'], 'label': L['sound']['label'], 'kind': L['sound']['kind'],
            'alt': L['altSound']['label'] if L['altSound'] else None,
            'durations': {'son': round(len(s) / sr, 2), 'mot': round(len(mot) / sr, 2), 'phrase': round(len(ph) / sr, 2)},
            'checks': info,
            'review': review.get(L['id'], {}),
        }
        index.append(entry)
        print(L['id'], entry['label'], entry['durations'], info, flush=True)
    if not a.only:
        json.dump({'voice': os.path.basename(a.voice).replace('.onnx', ''), 'letters': index}, open(f"{a.out}/index.json", 'w'), ensure_ascii=False, indent=1)


if __name__ == '__main__':
    main()
