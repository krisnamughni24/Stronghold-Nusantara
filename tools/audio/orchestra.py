"""A fuller orchestral engine on top of sampler.py: a seated orchestra of sampled sections, chord voicing
with voice leading, rolls and swells, a hall with early reflections, and a mastering chain.

Pieces are written in score.py. Everything renders offline to stereo numpy arrays."""
import os, re
import numpy as np
from scipy.signal import fftconvolve, butter, sosfilt
import sampler
from sampler import SR, Instrument, Gamelan, hz, write_mp3

# Dynamics markings in file names (VSCO 1 percussion, the solo violin) count as velocity layers.
_DYN = {'ppp': 1, 'pp': 2, 'p': 3, 'mp': 4, 'mf': 5, 'f': 6, 'ff': 7, 'fff': 8}


def layer_of(name):
    base = os.path.basename(name)
    m = re.search(r'_v(\d)', base)
    if m:
        return int(m.group(1))
    m = re.search(r'_(ppp|pp|p|mp|mf|fff|ff|f)(?=[_.])', base)
    return _DYN[m.group(1)] if m else 1


sampler.layer_of = layer_of
RNG = np.random.default_rng(1293)

# name: (glob, options, pan, wet send, bus gain). Seating: violins left, violas centre, cellos and basses right;
# horns left of centre behind the strings, trumpets and trombones right, percussion at the back.
SEATS = {
    'vln1': ('Strings/Violin Section/susVib/*.wav', dict(release=.8, attack=.16, gain=.78), -.55, .30, 1.0),
    'vln2': ('Strings/Violin Section/susVib/*.wav', dict(release=.8, attack=.16, gain=.74), -.22, .30, 1.0),
    'vla': ('Strings/Viola Section/susvib/*.wav', dict(release=.8, attack=.15, gain=.85), .15, .30, 1.0),
    'vc': ('Strings/Cello Section/susvib/*.wav', dict(release=.8, attack=.13, gain=.95), .42, .28, 1.0),
    'cb': ('Strings/Solo Contrabass/SusVib/*.wav', dict(release=.7, attack=.1, gain=1.15), .6, .28, 1.0),
    'vln_sp': ('Strings/Violin Section/Spic/*.wav', dict(release=.14, sustain=False, gain=.72), -.45, .22, 1.0),
    'vla_sp': ('Strings/Viola Section/spic/*.wav', dict(release=.14, sustain=False, gain=.74), .12, .22, 1.0),
    'vc_sp': ('Strings/Cello Section/spic/*.wav', dict(release=.16, sustain=False, gain=.95), .4, .22, 1.0),
    'cb_sp': ('Strings/Solo Contrabass/Spic/*.wav', dict(release=.18, sustain=False, gain=1.1), .58, .22, 1.0),
    'vln_tr': ('Strings/Violin Section/Trem/*.wav', dict(release=.7, attack=.2, gain=.55), -.4, .32, 1.0),
    'vla_tr': ('Strings/Viola Section/trem/*.wav', dict(release=.7, attack=.2, gain=.6), .12, .32, 1.0),
    'vc_tr': ('Strings/Cello Section/trem/*.wav', dict(release=.7, attack=.2, gain=.75), .4, .32, 1.0),
    'cb_tr': ('Strings/Solo Contrabass/Trem/*.wav', dict(release=.7, attack=.2, gain=.9), .58, .32, 1.0),
    'vln_pz': ('Strings/Violin Section/Pizz/*.wav', dict(release=.45, sustain=False, gain=.8), -.45, .26, 1.0),
    'vla_pz': ('Strings/Viola Section/pizz/*.wav', dict(release=.45, sustain=False, gain=.8), .12, .26, 1.0),
    'vc_pz': ('Strings/Cello Section/pizzT/*.wav', dict(release=.5, sustain=False, gain=.95), .4, .26, 1.0),
    'cb_pz': ('Strings/Solo Contrabass/Pizz/*.wav', dict(release=.6, sustain=False, gain=1.1), .58, .26, 1.0),
    'solo': ('Strings/Solo Violin/Arco Vib/*.wav', dict(release=.7, attack=.1, gain=.75, offset=0), -.1, .34, 1.0),
    'harp': ('Strings/Harp/*.wav', dict(release=2.4, sustain=False, gain=.8, offset=0), -.7, .36, 1.0),
    'hrn': ('Brass/F Horn/sus/*.wav', dict(release=.7, attack=.08, gain=.55), -.3, .40, 1.0),
    'hrn_st': ('Brass/F Horn/stac/*.wav', dict(release=.3, sustain=False, gain=.55), -.3, .38, 1.0),
    'tpt': ('Brass/Trumpet/susvib/*.wav', dict(release=.5, attack=.04, gain=.38), .25, .36, 1.0),
    'tpt_st': ('Brass/Trumpet/stac/*.wav', dict(release=.25, sustain=False, gain=.36), .25, .34, 1.0),
    'tbn': ('Brass/Tenor Trombone/sus/*.wav', dict(release=.5, attack=.05, gain=.46), .45, .38, 1.0),
    'tbn_st': ('Brass/Tenor Trombone/stac/*.wav', dict(release=.25, sustain=False, gain=.46), .45, .36, 1.0),
    'tuba': ('Brass/Tuba/sus/*.wav', dict(release=.6, attack=.06, gain=.62), .55, .36, 1.0),
    'tuba_st': ('Brass/Tuba/stac/*.wav', dict(release=.3, sustain=False, gain=.62), .55, .34, 1.0),
    'picc': ('Woodwinds/Piccolo/Sus/*.wav', dict(release=.4, attack=.05, gain=.5), -.05, .34, 1.0),
    'fl': ('Woodwinds/Flute/susvib/*.wav', dict(release=.45, attack=.08, gain=.9), -.12, .34, 1.0),
    'fl_st': ('Woodwinds/Flute/stac/*.wav', dict(release=.2, sustain=False, gain=.85), -.12, .32, 1.0),
    'ob': ('Woodwinds/Oboe/Vib/*.wav', dict(release=.4, attack=.06, gain=.68), .05, .34, 1.0),
    'cl': ('Woodwinds/Clarinet/susLong/*.wav', dict(release=.4, attack=.06, gain=.72), -.02, .34, 1.0),
    'bsn': ('Woodwinds/Bassoon/sus/*.wav', dict(release=.4, attack=.06, gain=.8), .12, .34, 1.0),
    'timp': ('Percussion/Timpani/*.wav', dict(release=1.6, sustain=False, gain=.95, offset=0), 0.0, .30, 1.0),
    'timp_roll': ('Percussion/Timpani/Rolls/*.wav', dict(release=1.2, attack=.3, gain=.75, offset=0), 0.0, .30, 1.0),
    'mar': ('Percussion/Marimba/*.wav', dict(release=.9, sustain=False, gain=.62), -.3, .30, 1.0),
    'glk': ('Percussion/Glock/*.wav', dict(release=1.2, sustain=False, gain=.24), .3, .34, 1.0),
    'xyl': ('Percussion/Xylo/*.wav', dict(release=.5, sustain=False, gain=.36), .3, .30, 1.0),
}
# Unpitched hits: glob, gain, pan, send.
HITS = {
    'bd': ('VSCO 1 Percussion/drums/bass/bdrum3_*.wav', 1.0, 0.0, .30),
    'giant': ('VSCO 1 Percussion/drums/other/ethnic/giant/mallet/*.wav', 1.0, -.1, .30),
    'giant_st': ('VSCO 1 Percussion/drums/other/ethnic/giant/sticks/*.wav', .9, .15, .28),
    'tenor': ('VSCO 1 Percussion/drums/tenor/tenor_lower/*.wav', .7, -.25, .26),
    'tenor_hi': ('VSCO 1 Percussion/drums/tenor/tenor_higher/*.wav', .6, .25, .26),
    'snare': ('VSCO 1 Percussion/drums/snare/drum3_marching/snare3_[pmf]*.wav', .45, .2, .26),
    'crash': ('VSCO 1 Percussion/varMetal/Cymbals/clash/crash_hit_*.wav', .55, .2, .40),
    'sus': ('VSCO 1 Percussion/varMetal/Cymbals/susp/susp_hit_softmall_[pmf]*.wav', .45, -.2, .40),
    'swell': ('VSCO 1 Percussion/varMetal/Cymbals/susp/susp_hit_softmall_roll2_cresc.wav', .5, -.15, .40),
    'swell_long': ('VSCO 1 Percussion/varMetal/Cymbals/susp/susp_hit_softmall_roll4_fff_long.wav', .45, -.15, .40),
    'tamtam': ('VSCO 1 Percussion/varMetal/Gong/gong_hit_*.wav', .55, .05, .42),
    'tri': ('VSCO 1 Percussion/varMetal/triangle/1/triangle1_hit_[mp]*.wav', .22, .35, .34),
    'conga': ('Percussion/Conga-HitN_v*_rr1_Sum.wav', .7, -.25, .22),
    'quinto': ('Percussion/Quinto-HitN_v*_rr1_Sum.wav', .62, .25, .22),
    'quintot': ('Percussion/Quinto-Tap1_v1_rr1_Sum.wav', .55, .3, .22),
}
_inst, _hits = {}, {}


def inst(name):
    if name not in _inst:
        pat, kw = SEATS[name][:2]
        _inst[name] = Instrument(pat, **kw)
    return _inst[name]


def hit_layers(name):
    if name not in _hits:
        import glob
        files = sorted(glob.glob(os.path.join(sampler.ROOT, HITS[name][0])), key=layer_of)
        if not files:
            raise ValueError('no samples for ' + name)
        _hits[name] = [sampler.load(f) for f in files]
    return _hits[name]


# ---------------------------------------------------------------- notes and chords
NOTE = {n: i for i, n in enumerate(['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'])}
NOTE.update({'Db': 1, 'Eb': 3, 'Gb': 6, 'Ab': 8, 'Bb': 10})


def m(name):
    """'E4' -> 64."""
    return 12 * (int(name[-1]) + 1) + NOTE[name[:-1]]


QUALITY = {'': (0, 4, 7), 'm': (0, 3, 7), '5': (0, 7), 'sus4': (0, 5, 7), 'sus2': (0, 2, 7), '7': (0, 4, 7, 10), 'm7': (0, 3, 7, 10),
           'maj7': (0, 4, 7, 11), 'add9': (0, 4, 7, 2), 'madd9': (0, 3, 7, 2), 'dim': (0, 3, 6), 'm6': (0, 3, 7, 9)}


def chord_pcs(sym):
    """'Em' -> root pc and its pitch classes. A bass after a slash: 'C/E'."""
    main, _, bass = sym.partition('/')
    r = re.match(r'([A-G][b#]?)(.*)', main)
    root = NOTE[r.group(1)]
    pcs = [(root + i) % 12 for i in QUALITY[r.group(2)]]
    return (NOTE[bass] if bass else root), pcs


def voicing(sym, lo, hi, count, prev=None, top=None):
    """count chord tones between lo and hi, near the previous voicing when there is one."""
    _, pcs = chord_pcs(sym)
    cands = [p for p in range(lo, hi + 1) if p % 12 in pcs]
    if not cands:
        return []
    if prev and len(prev) == count:
        out = []
        for p in prev:
            c = min((c for c in cands if c not in out), key=lambda c: abs(c - p), default=None)
            if c is not None:
                out.append(c)
        # Keep the third in the chord when there is room for it.
        third = pcs[1] if len(pcs) > 2 else None
        if third is not None and count >= 3 and not any(p % 12 == third for p in out):
            i = max(range(len(out)), key=lambda i: sum(1 for q in out if q % 12 == out[i] % 12))
            near = [c for c in cands if c % 12 == third]
            if near:
                out[i] = min(near, key=lambda c: abs(c - out[i]))
        return sorted(out)
    if count == 1:
        return [cands[len(cands) // 2] if top is None else min(cands, key=lambda c: abs(c - top))]
    idx = np.linspace(0, len(cands) - 1, count).round().astype(int)
    return sorted({cands[i] for i in idx})


def bass_of(sym, lo, hi):
    b, _ = chord_pcs(sym)
    return min((p for p in range(lo, hi + 1) if p % 12 == b), key=lambda p: abs(p - (lo + hi) / 2))


# ---------------------------------------------------------------- the score: notes placed in time, mixed as they come
class Score:
    def __init__(self, bpm, bars, beats_per_bar=4, tail=7.0):
        self.bpm, self.bpb, self.tail = bpm, beats_per_bar, tail
        self.end = self.t(bars * beats_per_bar)
        n = int((self.end + tail) * SR)
        self.dry = np.zeros((n, 2), np.float32)
        self.wet = np.zeros((n, 2), np.float32)
        self.prev = {}
        self.G = Gamelan()

    def t(self, beat):
        return beat * 60.0 / self.bpm

    def mix(self, at, audio, pan, send, gain=1.0):
        i = int(max(0, at) * SR)
        if i >= len(self.dry):
            return
        audio = audio[:len(self.dry) - i]
        l, r = np.cos((pan + 1) * np.pi / 4) * 1.41, np.sin((pan + 1) * np.pi / 4) * 1.41
        a = audio * np.array([l, r], np.float32) * gain
        self.dry[i:i + len(a)] += a * (1 - send * .35)
        self.wet[i:i + len(a)] += a * send

    def note(self, name, beat, beats, midi, vel, legato=1.02, jitter=.012, detune=0.0, pan=None):
        _, _, p, send, g = SEATS[name]
        vel = float(np.clip(vel + RNG.normal(0, .025), .04, 1))
        dur = max(.07, self.t(beats) * legato)
        audio = inst(name).note(midi + detune / 100.0, vel, dur)
        self.mix(self.t(beat) + RNG.normal(0, jitter), audio, p if pan is None else pan, send, g)

    def notes(self, name, beat, beats, pitches, vel, **kw):
        for p in pitches:
            self.note(name, beat, beats, p, vel, **kw)

    def line(self, names, beat, text, vel, octave=0, legato=1.03, cresc=0.0, **kw):
        """A melody: 'E4:2 G4:1 -:1' (a dash rests), played by every instrument in names (with octave shifts as name+12)."""
        toks = [tok.split(':') for tok in text.split()]
        total = sum(float(d) for _, d in toks)
        for spec in ([names] if isinstance(names, str) else names):
            name, _, shift = spec.partition('+')
            b, k = beat, 0.0
            for n, d in toks:
                d = float(d)
                if n != '-':
                    self.note(name, b, d, m(n) + 12 * octave + int(shift or 0), vel + cresc * (k / max(total, 1e-6)), legato=legato, **kw)
                b += d; k += d
        return beat + total

    def chord(self, name, beat, beats, sym, lo, hi, count, vel, **kw):
        """Chord tones for one section, led smoothly from that section's previous chord."""
        v = voicing(sym, lo, hi, count, self.prev.get(name))
        self.prev[name] = v
        self.notes(name, beat, beats, v, vel, **kw)
        return v

    def hit(self, name, beat, vel, pitch=0.0, pan=None, gain=1.0):
        layers = hit_layers(name)
        d = layers[min(len(layers) - 1, int(vel * len(layers)))]
        if pitch:
            ratio = 2 ** (pitch / 12)
            idx = np.arange(int(len(d) / ratio)) * ratio
            idx = idx[idx < len(d) - 1]
            i0 = idx.astype(np.int64); f = (idx - i0)[:, None].astype(np.float32)
            d = d[i0] * (1 - f) + d[i0 + 1] * f
        _, g, p, send = HITS[name]
        self.mix(self.t(beat) + RNG.normal(0, .004), d * g * gain * (.35 + .65 * vel), p if pan is None else pan, send)

    def swell_into(self, name, beat, vel=.8):
        """A cymbal roll that peaks on the given beat."""
        d = hit_layers(name)[0]
        peak = int(np.argmax(np.abs(d).max(axis=1)))
        _, g, p, send = HITS[name]
        self.mix(self.t(beat) - peak / SR, d * g * vel, p, send)

    def roll(self, beat, beats, midi, v0, v1):
        """A timpani roll with a crescendo (or a fade), from the roll samples."""
        n = int(self.t(beats) * SR)
        a = inst('timp_roll').note(midi, max(v0, v1), self.t(beats))
        env = np.linspace(v0, v1, len(a)).astype(np.float32) / max(v0, v1, 1e-3)
        _, _, p, send, g = SEATS['timp_roll']
        self.mix(self.t(beat), a * env[:, None], p, send, g)

    def gam(self, kind, beat, midi, vel, pan=0.0, send=.34):
        scale = {'gong': .42, 'kempul': .6, 'kenong': .8}.get(kind, 1.0)
        self.mix(self.t(beat), getattr(self.G, kind)(hz(midi), vel, 0) * scale, pan, send)

    def kendang(self, beat, bars, vel=.6, busy=True):
        pat = ['dh', '', 'k', 't', '', 'dh', 't', '', 'dh', '', 'k', 't', 'dh', '', 't', 'k'] if busy else ['dh', '', '', 't', '', '', 'dh', '', 'dh', '', '', 't', '', '', 'k', '']
        for bar in range(bars):
            for i, s in enumerate(pat):
                b = beat + bar * 4 + i * .25
                if s == 'dh': self.hit('conga', b, vel, pitch=-5)
                elif s == 't': self.hit('quinto', b, vel * .8)
                elif s == 'k': self.hit('quintot', b, vel * .6)

    def render(self):
        return self.dry + hall(self.wet)


# ---------------------------------------------------------------- the hall and the master
_IR = None


def impulse(seconds=3.4):
    """A large stone hall: early reflections, then a diffuse tail that darkens as it decays."""
    global _IR
    if _IR is None:
        n = int(seconds * SR)
        t = np.arange(n) / SR
        rng = np.random.default_rng(5)
        tail = rng.standard_normal((n, 2)).astype(np.float32)
        lo = sosfilt(butter(1, 2800 / (SR / 2), 'low', output='sos'), tail, axis=0)
        mixw = np.clip(t / 1.4, 0, 1)[:, None]
        tail = (tail * (1 - mixw) + lo * mixw) * np.exp(-t / (seconds / 6.9))[:, None]
        tail *= np.clip(t / .06, 0, 1)[:, None]          # the tail builds up after the reflections
        early = np.zeros((n, 2), np.float32)
        for k in range(18):
            d = int(rng.uniform(.008, .085) * SR)
            early[d, rng.integers(2)] += rng.uniform(.35, 1.0) * (1 - k / 22)
        ir = early * .9 + tail / np.sqrt((tail ** 2).sum(axis=0)) * 2.2
        pre = int(.018 * SR)
        _IR = np.concatenate([np.zeros((pre, 2), np.float32), ir]) / 2.6
    return _IR


def hall(wet):
    ir = impulse()
    out = np.stack([fftconvolve(wet[:, c], ir[:, c])[:len(wet)] for c in range(2)], axis=1)
    return out.astype(np.float32)


def master(x, rms_db=-17.0, ceiling_db=-1.0):
    """High-pass, gentle glue compression, loudness to a target, then a soft limiter."""
    x = sosfilt(butter(2, 30 / (SR / 2), 'high', output='sos'), x, axis=0).astype(np.float32)
    # Slight air and a touch less mud.
    air = sosfilt(butter(1, 7000 / (SR / 2), 'high', output='sos'), x, axis=0)
    mud = sosfilt(butter(2, [220 / (SR / 2), 420 / (SR / 2)], 'band', output='sos'), x, axis=0)
    x = (x + .12 * air - .10 * mud).astype(np.float32)
    # Glue: about 1.7:1 above the loudest tenth, envelope on 512-sample blocks, 40 ms attack, 350 ms release.
    blk = 512
    nb = len(x) // blk + 1
    pad = np.zeros((nb * blk - len(x), 2), np.float32)
    e = np.sqrt((np.concatenate([x, pad]) ** 2).reshape(nb, blk, 2).mean(axis=(1, 2)) + 1e-12)
    db = 20 * np.log10(e)
    thr = np.percentile(db[db > -70], 90) if (db > -70).any() else -20
    gr = np.minimum(0, (thr - db) * .4)
    sm = np.zeros_like(gr)
    a, r = np.exp(-blk / (.04 * SR)), np.exp(-blk / (.35 * SR))
    g = 0.0
    for i, v in enumerate(gr):
        g = a * g + (1 - a) * v if v < g else r * g + (1 - r) * v
        sm[i] = g
    gain = np.repeat(10 ** (sm / 20), blk)[:len(x)].astype(np.float32)
    x = x * gain[:, None]
    loud = x[np.abs(x).max(axis=1) > 1e-4]
    now = 20 * np.log10(np.sqrt((loud ** 2).mean()) + 1e-9) if len(loud) else -60
    x = x * 10 ** ((rms_db - now) / 20)
    k = 10 ** (ceiling_db / 20)
    knee = k * .82
    ax = np.abs(x)
    over = ax > knee
    x[over] = np.sign(x[over]) * (knee + (k - knee) * np.tanh((ax[over] - knee) / (k - knee)))
    return x


def fade(x, start=0.0, end=2.5):
    a, b = int(start * SR), int(end * SR)
    if a:
        x[:a] *= np.linspace(0, 1, a)[:, None]
    if b:
        x[-b:] *= (np.linspace(1, 0, b) ** 1.6)[:, None]
    return x
