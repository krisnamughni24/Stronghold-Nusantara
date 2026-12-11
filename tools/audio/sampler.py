"""A small offline sampler: real recorded instruments (VSCO-2 Community Edition, CC0),
synthesised gamelan, a hall reverb and a gentle master. Renders note lists to stereo audio."""
import glob, os, re
import numpy as np
import soundfile as sf
from scipy.signal import fftconvolve, butter, sosfilt

SR = 44100
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.environ.get('VSCO', os.path.join(HERE, 'vsco'))
NOTE_RE = re.compile(r'(?:^|[_ ])([A-G])(#|b)?(-?\d)(?=[_ .]|$)')
NAMES = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}


def midi_of(name):
    m = NOTE_RE.search(os.path.splitext(os.path.basename(name))[0])
    if not m:
        return None
    n = NAMES[m.group(1)] + (1 if m.group(2) == '#' else -1 if m.group(2) == 'b' else 0)
    return 12 * (int(m.group(3)) + 1) + n


def layer_of(name):
    m = re.search(r'_v(\d)', name)
    return int(m.group(1)) if m else 1


def hz(midi):
    return 440.0 * 2 ** ((midi - 69) / 12)


def load(path):
    data, sr = sf.read(path, dtype='float32', always_2d=True)
    if data.shape[1] == 1:
        data = np.repeat(data, 2, axis=1)
    if sr != SR:
        raise ValueError(path)
    # Trim the silence before the attack, keeping 2 ms.
    level = np.abs(data).max(axis=1)
    peak = level.max() or 1
    start = int(np.argmax(level > peak * 0.02))
    return data[max(0, start - 88):]


def pitch_of(data):
    """Rough fundamental of an unnamed sample (timpani), from the strongest low spectral peak."""
    mono = data[:SR, 0] if len(data) > SR else data[:, 0]
    spec = np.abs(np.fft.rfft(mono * np.hanning(len(mono))))
    freqs = np.fft.rfftfreq(len(mono), 1 / SR)
    band = (freqs > 50) & (freqs < 400)
    f = freqs[band][np.argmax(spec[band])]
    return 69 + 12 * np.log2(f / 440)


class Instrument:
    """Samples by note and velocity layer. Sustained instruments loop their body for long notes."""

    def __init__(self, pattern, release=0.35, gain=1.0, sustain=True, pitch=None, attack=0.0, offset=12):
        """offset: VSCO names most notes an octave low (middle C as C3); the harp is the exception."""
        self.release, self.gain, self.sustain, self.attack = release, gain, sustain, attack
        self.samples = {}
        for f in sorted(glob.glob(os.path.join(ROOT, pattern))):
            note = pitch(f) if pitch else midi_of(f)
            data = load(f)
            if note is None:
                note = round(pitch_of(data))
            else:
                note += offset
            self.samples.setdefault(note, {})[layer_of(f)] = data
        if not self.samples:
            raise ValueError('no samples for ' + pattern)
        self.notes = np.array(sorted(self.samples))

    def pick(self, midi, vel):
        src = int(self.notes[np.argmin(np.abs(self.notes - midi))])
        layers = self.samples[src]
        keys = sorted(layers)
        k = keys[min(len(keys) - 1, int(vel * len(keys)))]
        return src, layers[k]

    def note(self, midi, vel, dur):
        src, data = self.pick(midi, vel)
        ratio = 2 ** ((midi - src) / 12)
        n = int((dur + self.release) * SR)
        need = n * ratio + 2
        if need > len(data) and self.sustain:
            # Loop the middle of the note with a crossfade, long enough for the whole note.
            a, b = int(len(data) * 0.35), int(len(data) * 0.8)
            seg, fade = data[a:b], min(4000, (b - a) // 4)
            body = [data[:b]]
            w = np.linspace(0, 1, fade, dtype=np.float32)[:, None]
            total = b
            while total < need:
                prev = body[-1]
                joined = prev[-fade:] * (1 - w) + seg[:fade] * w
                body[-1] = prev[:-fade]
                body += [joined, seg[fade:]]
                total += len(seg) - fade
            data = np.concatenate(body)
        idx = np.arange(n) * ratio
        idx = idx[idx < len(data) - 1]
        i0 = idx.astype(np.int64)
        frac = (idx - i0)[:, None].astype(np.float32)
        out = data[i0] * (1 - frac) + data[i0 + 1] * frac
        env = np.ones(len(out), dtype=np.float32)
        hold = int(dur * SR)
        if hold < len(out):
            rel = len(out) - hold
            env[hold:] = np.cos(np.linspace(0, np.pi / 2, rel)) ** 2
        if self.attack:
            a = min(len(env), int(self.attack * SR))
            env[:a] *= np.linspace(0, 1, a) ** 1.5
        a = min(len(env), 88)
        env[:a] *= np.linspace(0, 1, a)
        # Softer notes are quieter, on top of the softer layer.
        return out * env[:, None] * self.gain * (0.35 + 0.65 * vel)


# ---------- Synthesised gamelan, from modal partials: bronze bars, kettles and gongs.
RNG = np.random.default_rng(7)


def modal(freq, dur, partials, strike=0.004, noise=0.02, beat=0.0):
    """partials: (ratio, amplitude, decay seconds). beat: Hz of the shimmering ombak between twin partials."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    out = np.zeros(n, dtype=np.float64)
    for ratio, amp, decay in partials:
        f = freq * ratio
        if f > SR / 2.2:
            continue
        ph = RNG.random() * 6.28
        out += amp * np.sin(2 * np.pi * f * t + ph) * np.exp(-t / decay)
        if beat:
            out += amp * 0.7 * np.sin(2 * np.pi * (f + beat) * t + ph) * np.exp(-t / decay)
    # The mallet: a short burst of filtered noise.
    m = int(0.02 * SR)
    burst = RNG.standard_normal(m) * np.exp(-np.arange(m) / (strike * SR))
    sos = butter(2, [min(freq * 2, 8000) / (SR / 2), min(freq * 9, 16000) / (SR / 2)], 'band', output='sos')
    out[:m] += sosfilt(sos, burst) * noise
    a = 30
    out[:a] *= np.linspace(0, 1, a)
    return out.astype(np.float32)


def stereo(mono, pan=0.0):
    l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    return np.stack([mono * l * 1.41, mono * r * 1.41], axis=1)


class Gamelan:
    """Saron, bonang, gender, kenong, kempul and gong ageng. Tuned to the scale given in Hz."""

    def saron(self, f, vel, dur):
        return stereo(modal(f, 2.6, [(1, 1, .9), (2.76, .32, .22), (5.4, .12, .08), (8.93, .05, .04)], noise=.06, beat=1.6) * vel * .5)

    def demung(self, f, vel, dur):
        return stereo(modal(f, 3.4, [(1, 1, 1.4), (2.76, .25, .3), (5.4, .08, .1)], noise=.05, beat=1.1) * vel * .55)

    def peking(self, f, vel, dur):
        return stereo(modal(f, 1.6, [(1, 1, .5), (2.76, .3, .12), (5.4, .1, .05)], noise=.08, beat=2.2) * vel * .32)

    def bonang(self, f, vel, dur):
        return stereo(modal(f, 2.0, [(1, 1, .7), (1.5, .18, .3), (2.0, .3, .35), (3.04, .12, .15), (4.1, .06, .08)], noise=.04, beat=2.5) * vel * .4)

    def gender(self, f, vel, dur):
        return stereo(modal(f, 4.5, [(1, 1, 2.2), (2.71, .12, .5), (5.2, .03, .15)], strike=.008, noise=.015, beat=.9) * vel * .45)

    def kenong(self, f, vel, dur):
        return stereo(modal(f, 4.0, [(1, 1, 1.8), (1.98, .25, .8), (2.9, .1, .4)], strike=.01, noise=.03, beat=1.4) * vel * .45)

    def kempul(self, f, vel, dur):
        return stereo(modal(f, 6.0, [(1, 1, 3.0), (1.48, .2, 1.2), (2.02, .35, 1.6), (2.9, .12, .6), (4.07, .05, .3)], strike=.012, noise=.03, beat=1.0) * vel * .55)

    def gong(self, f, vel, dur):
        """Gong ageng: a deep hum with a slow beating wave, swelling a moment after the stroke."""
        n = int(9 * SR)
        t = np.arange(n) / SR
        g = modal(f, 9, [(1, 1, 6.0), (1.5, .25, 2.5), (2.0, .55, 3.5), (2.67, .2, 1.5), (3.0, .22, 1.8), (4.18, .08, .8), (5.9, .04, .4)], strike=.02, noise=.03, beat=0.6)
        swell = 1 - 0.35 * np.exp(-t / 0.25)
        return stereo(g * swell.astype(np.float32) * vel * 0.8)


# ---------- The score and its rendering.
class Song:
    def __init__(self, bpm, seconds_tail=6.0):
        self.bpm, self.tail = bpm, seconds_tail
        self.events = []  # (bus, time sec, array)
        self.length = 0.0

    def beat(self, b):
        return b * 60.0 / self.bpm

    def put(self, bus, at, audio, pan=0.0, gain=1.0):
        if pan:
            l, r = np.cos((pan + 1) * np.pi / 4) * 1.41, np.sin((pan + 1) * np.pi / 4) * 1.41
            audio = audio * np.array([l, r], dtype=np.float32)
        self.events.append((bus, at, audio * gain))
        self.length = max(self.length, at + len(audio) / SR)

    def render(self, buses, end=None, loop=False):
        """buses: name -> (dry gain, reverb send). With loop, what rings past the end folds back onto the start."""
        end = end or self.length
        n = int((end + (0 if loop else self.tail)) * SR)
        mix = np.zeros((n, 2), dtype=np.float32)
        wet = np.zeros((n, 2), dtype=np.float32)
        tail = int(8 * SR)
        over = np.zeros((tail, 2), dtype=np.float32)
        for bus, at, audio in self.events:
            dry, send = buses.get(bus, (1.0, 0.25))
            i = int(at * SR)
            j = min(n, i + len(audio))
            if j > i:
                mix[i:j] += audio[:j - i] * dry
                wet[i:j] += audio[:j - i] * send
            if loop and i + len(audio) > n:
                rest = audio[n - i:][:tail] if i < n else audio[:tail]
                over[:len(rest)] += rest * dry
        out = mix + reverb(wet, loop)
        if loop:
            out[:tail] += over
        return out


_IR = None


def impulse(seconds=2.8):
    global _IR
    if _IR is None:
        n = int(seconds * SR)
        t = np.arange(n) / SR
        rng = np.random.default_rng(3)
        ir = rng.standard_normal((n, 2)).astype(np.float32)
        env = np.exp(-t / (seconds / 6.9))[:, None]
        # Darker as it decays, like a stone hall.
        lo = sosfilt(butter(1, 3500 / (SR / 2), 'low', output='sos'), ir, axis=0)
        mixw = np.clip(t / 1.2, 0, 1)[:, None]
        ir = ir * (1 - mixw) + lo * mixw
        ir *= env
        pre = int(0.022 * SR)
        ir = np.concatenate([np.zeros((pre, 2), np.float32), ir])
        _IR = ir / np.sqrt((ir ** 2).sum(axis=0))
    return _IR


def reverb(wet, loop=False):
    ir = impulse()
    out = np.stack([fftconvolve(wet[:, c], ir[:, c])[:len(wet)] for c in range(2)], axis=1).astype(np.float32)
    if loop:
        spill = np.stack([fftconvolve(wet[-len(ir):, c], ir[:, c])[len(ir):] for c in range(2)], axis=1)
        out[:len(spill)] += spill[:len(out)]
    return out * 0.9


def master(x, target_rms=0.12, ceiling=0.93):
    x = x - x.mean(axis=0)
    rms = np.sqrt((x ** 2).mean())
    x = x * (target_rms / max(rms, 1e-6))
    # A soft knee instead of hard clipping.
    k = 0.7
    a = np.abs(x)
    over = a > k
    x[over] = np.sign(x[over]) * (k + (1 - k) * np.tanh((a[over] - k) / (1 - k)))
    return x * (ceiling / max(np.abs(x).max(), 1e-6))


def fade(x, start=0.02, end=2.0):
    a, b = int(start * SR), int(end * SR)
    if a:
        x[:a] *= np.linspace(0, 1, a)[:, None]
    if b:
        x[-b:] *= np.linspace(1, 0, b)[:, None] ** 1.5
    return x


def write_mp3(x, path, kbps=128):
    tmp = path + '.wav'
    sf.write(tmp, x, SR, subtype='PCM_16')
    os.system(f'ffmpeg -y -loglevel error -i "{tmp}" -codec:a libmp3lame -b:a {kbps}k "{path}"')
    os.remove(tmp)
