"""The score of Stronghold: Nusantara. Seven pieces for orchestra (VSCO-2 CE samples) with gamelan.
Run: python3 compose.py [name ...]   Writes out/music/<name>.mp3"""
import sys, os
import numpy as np
from sampler import *

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'out', 'music')
os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(11)

SPEC = {
    'vln': ('Strings/Violin Section/susVib/*.wav', dict(release=.7, attack=.14, gain=.8)),
    'vla': ('Strings/Viola Section/susvib/*.wav', dict(release=.7, attack=.14, gain=.85)),
    'vc': ('Strings/Cello Section/susvib/*.wav', dict(release=.7, attack=.12, gain=.95)),
    'cb': ('Strings/Solo Contrabass/SusVib/*.wav', dict(release=.6, attack=.1, gain=1.0)),
    'vln_sp': ('Strings/Violin Section/Spic/*.wav', dict(release=.12, sustain=False, gain=.75)),
    'vla_sp': ('Strings/Viola Section/spic/*.wav', dict(release=.12, sustain=False, gain=.75)),
    'vc_sp': ('Strings/Cello Section/spic/*.wav', dict(release=.15, sustain=False, gain=.95)),
    'vln_tr': ('Strings/Violin Section/Trem/*.wav', dict(release=.6, attack=.25, gain=.55)),
    'vc_pz': ('Strings/Cello Section/pizzT/*.wav', dict(release=.4, sustain=False, gain=.95)),
    'vln_pz': ('Strings/Violin Section/Pizz/*.wav', dict(release=.4, sustain=False, gain=.8)),
    'harp': ('Strings/Harp/*.wav', dict(release=2.2, sustain=False, gain=.85, offset=0)),
    'hrn': ('Brass/F Horn/sus/*.wav', dict(release=.6, attack=.07, gain=.6)),
    'hrn_st': ('Brass/F Horn/stac/*.wav', dict(release=.25, sustain=False, gain=.6)),
    'tpt': ('Brass/Trumpet/sus/*.wav', dict(release=.45, attack=.04, gain=.42)),
    'tbn': ('Brass/Tenor Trombone/sus/*.wav', dict(release=.45, attack=.05, gain=.5)),
    'fl': ('Woodwinds/Flute/susvib/*.wav', dict(release=.45, attack=.09, gain=.95)),
    'ob': ('Woodwinds/Oboe/Vib/*.wav', dict(release=.4, attack=.07, gain=.7)),
    'cl': ('Woodwinds/Clarinet/susLong/*.wav', dict(release=.4, attack=.07, gain=.75)),
    'timp': ('Percussion/Timpani/*.wav', dict(release=1.5, sustain=False, gain=.95, offset=0)),
    'mar': ('Percussion/Marimba/*.wav', dict(release=.9, sustain=False, gain=.7)),
    'glk': ('Percussion/Glock/*.wav', dict(release=1.2, sustain=False, gain=.28)),
    'xyl': ('Percussion/Xylo/*.wav', dict(release=.5, sustain=False, gain=.4)),
}
_cache = {}


def ins(name):
    if name not in _cache:
        pat, kw = SPEC[name]
        _cache[name] = Instrument(pat, **kw)
    return _cache[name]


class Hits:
    """Unpitched percussion: one file per velocity layer, picked by loudness."""
    def __init__(self, pattern, gain=1.0):
        files = sorted(glob.glob(os.path.join(ROOT, pattern)))
        self.layers = [load(f) for f in sorted(files, key=layer_of)]
        self.gain = gain

    def hit(self, vel, pitch=0.0):
        d = self.layers[min(len(self.layers) - 1, int(vel * len(self.layers)))]
        if pitch:
            ratio = 2 ** (pitch / 12)
            idx = np.arange(int(len(d) / ratio)) * ratio
            idx = idx[idx < len(d) - 1]
            i0 = idx.astype(int); f = (idx - i0)[:, None]
            d = d[i0] * (1 - f) + d[i0 + 1] * f
        return d * self.gain * (0.4 + 0.6 * vel)


_hits = {}
HIT_SPEC = {
    'bd': ('Percussion/BDrumNewhit_v*_rr1_Sum.wav', .9), 'conga': ('Percussion/Conga-HitN_v*_rr1_Sum.wav', .75),
    'congat': ('Percussion/Conga-Tap1_v1_rr1_Sum.wav', .7), 'quinto': ('Percussion/Quinto-HitN_v*_rr1_Sum.wav', .7),
    'quintot': ('Percussion/Quinto-Tap1_v1_rr1_Sum.wav', .65), 'logl': ('Percussion/LogDrumLo_MedM_v*_rr1_Sum.wav', .7),
    'logh': ('Percussion/LogDrumHi_MedM_v*_rr1_Sum.wav', .6), 'tamtam': ('Miscellania Raw/Misc 1/cymb_gong*.wav', .35),
    'bells': ('Miscellania Raw/Misc 2/NepaleseBells/fx1_short_r0*_main.wav', .35),
}


def hits(name):
    if name not in _hits:
        _hits[name] = Hits(*HIT_SPEC[name])
    return _hits[name]


G = Gamelan()
PELOG = [0, 1, 3, 7, 8]     # E F G B C over E: a twelve-tone pelog
SLENDRO = [0, 2, 4, 7, 9]   # C D E G A over C
NOTE = {n: i for i, n in enumerate(['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'])}
NOTE.update({'Db': 1, 'Eb': 3, 'Gb': 6, 'Ab': 8, 'Bb': 10})


def m(name):
    """'E4' -> 64."""
    pitch, octave = name[:-1], int(name[-1])
    return 12 * (octave + 1) + NOTE[pitch]


def chord(names):
    return [m(n) for n in names.split()]


class Score(Song):
    def note(self, name, beat, beats, midi, vel, pan=0.0, bus=None, legato=1.0, jitter=0.012):
        at = self.beat(beat) + (rng.random() - .5) * jitter * 2
        vel = float(np.clip(vel + (rng.random() - .5) * .06, .05, 1))
        audio = ins(name).note(midi, vel, max(.06, self.beat(beats) * legato))
        self.put(bus or BUS_OF.get(name, name), max(0, at), audio, pan)

    def hit(self, name, beat, vel, pan=0.0, pitch=0.0, bus='perc'):
        self.put(bus, max(0, self.beat(beat) + (rng.random() - .5) * .01), hits(name).hit(vel, pitch), pan)

    def gam(self, kind, beat, midi, vel, pan=0.0):
        # Gongs ring for seconds; kept low so the orchestra stays in front.
        scale = {'gong': .42, 'kempul': .6, 'kenong': .8}.get(kind, 1.0)
        self.put('gamelan', self.beat(beat), getattr(G, kind)(hz(midi), vel, 0) * scale, pan)

    def melody(self, name, beat, notes, vel, pan=0.0, legato=1.02, octave=0):
        """notes: 'E4:2 G4:1 B4:1 -:1' (a dash rests)."""
        for tok in notes.split():
            n, d = tok.split(':')
            d = float(d)
            if n != '-':
                self.note(name, beat, d, m(n) + 12 * octave, vel, pan, legato=legato)
            beat += d
        return beat

    def pad(self, beat, beats, voicing, vel, parts=('vln', 'vla', 'vc'), pan=(-.35, .15, .35)):
        """voicing: lowest note first; spread over the sections from the top."""
        notes = sorted(voicing)
        # Violins take the top two, violas the middle, cellos the bottom.
        top, rest = notes[-2:], notes[:-2]
        for n in top:
            self.note(parts[0], beat, beats, n, vel, pan[0])
        if rest:
            self.note(parts[1], beat, beats, rest[-1], vel * .95, pan[1])
            for n in rest[:-1]:
                self.note(parts[2], beat, beats, n, vel * .95, pan[2])


BUS_OF = {'vln': 'str', 'vla': 'str', 'vc': 'str', 'cb': 'str', 'vln_sp': 'spic', 'vla_sp': 'spic', 'vc_sp': 'spic', 'vln_tr': 'str', 'vc_pz': 'pizz', 'vln_pz': 'pizz',
          'harp': 'harp', 'hrn': 'brass', 'hrn_st': 'brass', 'tpt': 'brass', 'tbn': 'brass', 'fl': 'winds', 'ob': 'winds', 'cl': 'winds', 'timp': 'perc', 'mar': 'mallet', 'glk': 'mallet', 'xyl': 'mallet'}
BUSES = {'str': (1.0, .32), 'spic': (1.0, .22), 'pizz': (1.0, .25), 'harp': (1.0, .38), 'brass': (1.0, .3), 'winds': (1.0, .34), 'perc': (1.0, .2), 'mallet': (.9, .3), 'gamelan': (.9, .32)}


def arp(s, name, beat, beats, notes, step=.5, vel=.5, pan=-.2, ring=2.0):
    """Rolling arpeggio up and down the given notes, one note per step."""
    seq = notes + notes[-2:0:-1]
    k, b = 0, beat
    while b < beat + beats - 1e-6:
        s.note(name, b, ring, seq[k % len(seq)], vel * (1 if k % 4 == 0 else .82), pan)
        k += 1
        b += step


def gongan(s, beat, low=m('E2'), vel=.9):
    s.gam('gong', beat, low - 12, vel)


def kendang(s, beat, bars, vel=.6, busy=1):
    """A kendang-like groove on conga and quinto: dhung on the low drum, tak and ket on the high."""
    pat = ['dh', '', 'k', 't', '', 'dh', 't', '', 'dh', '', 'k', 't', 'dh', '', 't', 'k'] if busy else ['dh', '', '', 't', '', '', 'dh', '', 'dh', '', '', 't', '', '', 'k', '']
    for bar in range(bars):
        for i, p in enumerate(pat):
            b = beat + bar * 4 + i * .25
            if p == 'dh': s.hit('conga', b, vel, -.25, pitch=-5)
            elif p == 't': s.hit('quinto', b, vel * .8, .25)
            elif p == 'k': s.hit('quintot', b, vel * .6, .3)


# ---------------------------------------------------------------- 1. Wilwatikta (title)
def wilwatikta():
    s = Score(68)
    E2, B2 = m('E2'), m('B2')
    prog = ['E2 B2 E3 G3 B3 E4', 'C2 G2 C3 G3 C4 E4', 'F2 C3 F3 A3 C4 F4', 'G2 D3 G3 B3 D4 G4',
            'E2 B2 E3 G3 B3 E4', 'C2 G2 C3 G3 C4 E4', 'F2 C3 F3 A3 C4 F4', 'E2 B2 E3 G3 B3 E4']
    prog2 = ['A1 E2 A2 E3 A3 C4', 'F2 C3 F3 A3 C4 F4', 'C2 G2 C3 G3 C4 E4', 'G2 D3 G3 B3 D4 G4',
             'E2 B2 E3 G3 B3 E4', 'F2 C3 F3 A3 C4 F4', 'G2 D3 G3 B3 D4 G4', 'E2 B2 E3 G3 B3 E4']
    progB = ['E2 B2 E3 G3 B3', 'D2 A2 D3 F3 A3', 'C2 G2 C3 E3 G3', 'E2 B2 E3 G3 B3', 'A1 E2 A2 C3 E3', 'G2 D3 G3 B3 D4', 'F2 C3 F3 A3 C4', 'E2 B2 E3 G3 B3']
    # Intro: the gong, a low E, the harp, and the flute's first call.
    gongan(s, 0, m('E2'), 1.0)
    s.note('cb', 0, 16, E2, .35, -.1); s.note('vc', 0, 16, m('E3'), .3, .3); s.note('vc', 0, 16, m('B3'), .25, .3)
    arp(s, 'harp', 4, 12, chord('E3 G3 B3 C4 E4 G4'), .5, .42, -.3)
    s.gam('gender', 2, m('B4'), .5, .3); s.gam('gender', 3, m('E5'), .45, .35)
    s.melody('fl', 8, 'E5:1.5 F5:.5 G5:2 B5:1 C6:1 B5:2', .6, .15)
    # A: the theme on horns.
    theme = 'E4:2 G4:1 B4:1 C5:3 B4:1 G4:1.5 F4:.5 E4:1 G4:1 B4:4 E5:2 C5:1 B4:1 G4:2 B4:1 C5:1 C5:1.5 A4:.5 F4:1 A4:1 G4:1 F4:1 E4:2'
    for i, c in enumerate(prog):
        b = 16 + i * 4
        notes = chord(c)
        s.note('cb', b, 4, notes[0], .5, -.1)
        s.pad(b, 4, notes[1:], .42)
        arp(s, 'harp', b, 4, notes[2:], .5, .35, -.35)
    s.melody('hrn', 16, theme, .68, 0)
    for b in (16, 32): s.note('timp', b, 2, m('E2'), .6, .1)
    gongan(s, 16, m('E2'), .8); gongan(s, 32, m('E2'), .7)
    s.gam('kempul', 24, m('B2'), .55); s.gam('kempul', 40, m('B2'), .55)
    # A': violins sing it an octave up; horns and trumpets join; saron and kendang underneath.
    for i, c in enumerate(prog2):
        b = 48 + i * 4
        notes = chord(c)
        s.note('cb', b, 4, notes[0], .62, -.1)
        s.note('vc', b, 4, notes[1], .55, .3); s.note('vla', b, 4, notes[3], .5, .15)
        s.note('hrn', b, 4, notes[2] + 12, .45, -.2); s.note('hrn', b, 4, notes[4], .4, -.2)
        if i >= 4: s.note('tbn', b, 4, notes[0] + 12, .45, .2)
        arp(s, 'harp', b, 4, notes[2:], .5, .38, -.35)
    s.melody('vln', 48, theme, .75, -.25, octave=1)
    s.melody('fl', 48, theme, .45, .2, octave=1)
    s.melody('tpt', 64, 'E5:2 G5:1 B5:1 C6:3 B5:1 B5:2 A5:2 G5:2 E5:2', .55, .1)
    for k in range(16):
        s.gam('saron', 48 + k * 2, [m('E4'), m('G4'), m('B4'), m('C5'), m('B4'), m('G4'), m('F4'), m('E4')][k % 8], .5, -.1)
    kendang(s, 56, 6, .5, 0)
    for b in (48, 64): gongan(s, b, m('E2'), .85)
    for b in (56, 72): s.gam('kempul', b, m('B2'), .55)
    for b in (48, 52, 56, 60, 64, 68, 72, 76): s.note('timp', b, 2, m('E2') if b % 8 == 0 else m('B2'), .5)
    s.note('timp', 79, 1, m('B2'), .75)
    # B: quiet. Oboe over a kotekan of marimba and glockenspiel.
    for i, c in enumerate(progB):
        b = 80 + i * 4
        notes = chord(c)
        s.note('cb', b, 4, notes[0], .35, -.1)
        s.pad(b, 4, notes[1:], .3)
        for k in range(8):
            t = b + k * .5
            pick = notes[1 + (k % (len(notes) - 1))] + 12
            s.note('mar', t, .5, pick, .45 if k % 2 == 0 else .32, -.25 if k % 2 == 0 else .25)
            if k % 2: s.note('glk', t + .25, .5, pick + 12, .3, .3)
    s.melody('ob', 80, 'B4:2 C5:1 B4:1 G4:3 F4:1 E4:2 F4:1 G4:1 B4:4 C5:2 B4:1 G4:1 A4:2 G4:1 F4:1 E4:2 F4:2 E4:4', .55, .15)
    gongan(s, 80, m('E2'), .6); s.gam('kempul', 88, m('B2'), .45); gongan(s, 96, m('E2'), .6)
    # Coda: all together, and the last gong.
    for i, c in enumerate(['E2 B2 E3 G3 B3 E4', 'F2 C3 F3 A3 C4 F4', 'G2 D3 G3 B3 D4 G4', 'E2 B2 E3 G3 B3 E4']):
        b = 112 + i * 4
        notes = chord(c)
        s.note('cb', b, 4 if i < 3 else 8, notes[0], .7, -.1)
        s.pad(b, 4 if i < 3 else 8, notes[1:], .62)
        s.note('hrn', b, 4 if i < 3 else 8, notes[3], .62, -.2); s.note('tbn', b, 4 if i < 3 else 8, notes[1] + 12, .55, .2)
        s.note('timp', b, 2, notes[0] + (12 if notes[0] < 40 else 0), .7)
    s.melody('tpt', 112, 'E5:2 G5:1 B5:1 C6:3 B5:1 G5:2 F5:2 E5:8', .6, .1)
    s.melody('vln', 112, 'E5:2 G5:1 B5:1 C6:3 B5:1 G5:2 F5:2 E5:8', .7, -.25)
    for k in range(6): s.note('timp', 124 + k * .25, .25, m('E2'), .45 + k * .06)
    gongan(s, 126, m('E2'), 1.0); s.hit('tamtam', 126, .6)
    arp(s, 'harp', 126, 4, chord('E3 B3 E4 G4 B4 E5'), .25, .4, -.3)
    return s, 134


# ---------------------------------------------------------------- 2. Desa Wilwatikta (peace, village)
def desa():
    s = Score(90)
    prog = ['C2 G2 C3 E3 G3', 'A1 E2 A2 C3 E3', 'F2 C3 F3 A3 C4', 'G2 D3 G3 B3 D4']
    bal = ['C5', 'D5', 'E5', 'G5', 'A5', 'G5', 'E5', 'D5']   # the skeleton melody, two notes a bar

    def kotekan(b, notes, vel):
        # Two players interlock: one on the beat, one off it, filling every eighth.
        for k in range(8):
            t = b + k * .5
            n = notes[k % len(notes)]
            if k % 2 == 0: s.note('mar', t, .5, n, vel, -.3)
            else: s.note('xyl', t, .5, n + 12, vel * .7, .3)

    bars = 40
    for bar in range(bars):
        b = bar * 4
        c = chord(prog[bar % 4])
        sec = bar // 8
        # Plucked bass, a warm pad from the middle onward.
        s.note('vc_pz', b, 1, c[0] + 12, .55, -.1); s.note('vc_pz', b + 2, 1, c[1] + 12, .45, -.1)
        if 1 <= sec <= 3: s.pad(b, 4, c[2:] + [c[-1] + 12], .26 if sec != 3 else .38)
        if sec in (0, 1, 4) or bar % 2 == 0:
            kotekan(b, [m(n) for n in ('C5', 'E5', 'G5', 'A5', 'G5', 'E5', 'D5', 'E5')] if bar % 2 == 0 else [m(n) for n in ('A4', 'C5', 'E5', 'G5', 'E5', 'D5', 'C5', 'D5')], .42 if sec != 4 else .33)
        s.gam('saron', b, m(bal[(bar * 2) % 8]), .38, .1); s.gam('saron', b + 2, m(bal[(bar * 2 + 1) % 8]), .34, .1)
        if bar % 2 == 1: s.gam('kempul', b + 2, m('G2'), .4, -.1)
        if bar % 8 == 7: s.gam('gong', b + 4, m('C2'), .65)
        if bar % 2 == 0: s.gam('kenong', b, m('C4'), .28, .2)
    s.gam('gong', 0, m('C2'), .75)
    melA = 'E5:1 D5:1 C5:1 D5:1 E5:2 G5:2 A5:1 G5:1 E5:1 D5:1 C5:4 D5:1 E5:1 G5:1 A5:1 C6:2 A5:2 G5:1 E5:1 D5:1 E5:1 D5:4'
    melB = 'G5:1.5 A5:.5 G5:1 E5:1 D5:2 C5:2 D5:1 E5:1 G5:1 E5:1 A4:4 C5:1 D5:1 E5:1 G5:1 A5:1 G5:1 E5:2 D5:1 C5:1 D5:1 E5:1 C5:4'
    s.melody('fl', 32, melA + ' ' + melB, .58, .15)
    s.melody('cl', 64, melA, .5, -.2, octave=-1)
    s.melody('fl', 64, 'G5:4 A5:4 G5:4 E5:4 D5:4 E5:4 G5:4 C5:4', .4, .25)
    s.melody('cl', 80, melB, .48, -.2, octave=-1)
    kendang(s, 64, 16, .4, 0)
    s.melody('vln', 96, melA + ' ' + melB, .55, -.2, legato=1.05)
    for k in range(8): s.note('hrn', 96 + k * 8, 8, chord(prog[(k * 2) % 4])[2] + 12, .3, .2)
    s.melody('fl', 128, 'E5:2 D5:2 C5:4 A4:4 G4:4 A4:2 C5:2 D5:4 C5:8', .45, .15)
    s.gam('gong', 160, m('C2'), .7)
    return s, 168


# ---------------------------------------------------------------- 3. Tepian Brantas (peace, river)
def brantas():
    s = Score(62)
    prog = ['A1 E2 A2 C3 E3', 'F1 C2 F2 A2 C3', 'D2 A2 D3 F3 A3', 'A1 E2 A2 C3 E3', 'Bb1 F2 Bb2 D3 F3', 'F1 C2 F2 A2 C3', 'D2 A2 D3 F3 A3', 'E2 B2 E3 A3 B3']
    for bar in range(24):
        b = bar * 4
        c = chord(prog[bar % 8])
        s.note('cb', b, 4, c[0] + 12, .38, -.1)
        if bar >= 4: s.pad(b, 4, [n + 12 for n in c[2:]], .27 if bar < 12 else .36)
        arp(s, 'harp', b, 4, [n + 24 for n in c[1:]] + [c[2] + 36], .5, .4, -.3, 2.5)
        if bar % 2 == 0: s.gam('gender', b + 1, c[2] + 36, .32, .3)
        if bar % 8 == 0: s.gam('gong', b, m('A1'), .7)
        elif bar % 4 == 0: s.gam('kempul', b, m('E2'), .4)
    mel = 'E5:2 F5:1 E5:1 C5:3 A4:1 Bb4:2 A4:1 F4:1 E4:4 A4:1.5 C5:.5 E5:2 F5:2 E5:1 C5:1 D5:2 C5:1 A4:1 Bb4:2 A4:2 E4:4'
    s.melody('ob', 16, mel + ' ' + 'A4:1.5 Bb4:.5 C5:2 E5:4', .52, .15)
    s.melody('vln', 48, mel, .5, -.2, octave=1)
    s.melody('ob', 48, 'A4:4 F4:4 D4:4 E4:4 A4:4 C5:4 Bb4:4 A4:4', .4, .25)
    s.melody('fl', 80, 'E5:2 C5:2 A4:4 Bb4:2 A4:2 E4:8', .4, .1)
    s.gam('gong', 96, m('A1'), .75)
    return s, 104


# ---------------------------------------------------------------- 4. Gelar Perang (battle)
def perang():
    s = Score(132)
    prog = ['E2', 'E2', 'F2', 'F2', 'E2', 'E2', 'G2', 'F2']
    prog2 = ['A1', 'F2', 'G2', 'E2', 'A1', 'F2', 'G2', 'E2']
    ost = ['E4', 'E4', 'F4', 'E4', 'G4', 'E4', 'F4', 'E4']

    def drums(b, bars, vel=.75, full=True):
        for bar in range(bars):
            t = b + bar * 4
            s.hit('bd', t, vel); s.hit('bd', t + 2.5, vel * .75)
            if full: s.hit('bd', t + 1.5, vel * .5)
            s.note('timp', t, 1, m('E2'), vel * .7, .15)
            s.note('timp', t + 3, .5, m('B1'), vel * .55, .15); s.note('timp', t + 3.5, .5, m('B1'), vel * .6, .15)
        kendang(s, b, bars, vel * .75, 1)

    def strings(b, bars, roots, vel=.6):
        for bar in range(bars):
            t = b + bar * 4
            root = m(roots[bar % len(roots)])
            shift = root - m('E2')
            for k in range(8):
                n = m(ost[k]) + (shift if shift in (1, 3, 5) else 0)
                s.note('vln_sp', t + k * .5, .5, n, vel * (1 if k % 2 == 0 else .8), -.3)
                s.note('vla_sp', t + k * .5, .5, n - 12, vel * .85, .1)
                s.note('vc_sp', t + k * .5, .5, root + 12, vel * (1 if k % 4 == 0 else .75), .3)
            s.note('cb', t, 4, root, vel * .8, 0)

    # 1-4: drums alone, the gong to open.
    s.gam('gong', 0, m('E1'), 1.0)
    drums(0, 4, .65, False)
    s.melody('hrn', 8, 'E3:2 B3:2 E4:4', .55, 0)
    # 5-12: the ostinato.
    strings(16, 8, prog, .55); drums(16, 8, .7)
    for bar in range(8):
        s.note('hrn_st', 16 + bar * 4 + 1, .5, m(prog[bar]) + 24, .55, -.2); s.note('hrn_st', 16 + bar * 4 + 2.5, .5, m(prog[bar]) + 24, .5, -.2)
    # 13-20: the title theme, broad on horns, trumpets answer.
    strings(48, 8, prog, .6); drums(48, 8, .78)
    s.melody('hrn', 48, 'E4:4 G4:2 B4:2 C5:6 B4:2 G4:3 F4:1 E4:2 G4:2 B4:8', .72, -.1)
    s.melody('tpt', 64, 'E5:2 B4:2 G4:4 C5:2 B4:1 A4:1 G4:2 F4:2 E4:8', .6, .15)
    s.gam('gong', 48, m('E1'), .85); s.gam('gong', 64, m('E1'), .8)
    # 21-28: low and heavy.
    strings(80, 8, prog2, .65); drums(80, 8, .82)
    for bar in range(8):
        r = m(prog2[bar]) + 12
        for t, d in ((0, 1.5), (1.5, 1.5), (3, 1)): s.note('tbn', 80 + bar * 4 + t, d * .9, r, .62, .2)
    s.melody('hrn', 80, 'A3:4 C4:4 B3:4 E4:4 A3:4 F4:4 G4:4 E4:4', .6, -.1)
    for b in (80, 96): s.gam('gong', b, m('E1'), .8)
    # 29-36: the floor drops away: tremolo, drums, a horn call.
    for bar in range(8):
        t = 112 + bar * 4
        s.note('vln_tr', t, 4, m('E5') if bar < 4 else m('F5'), .45, -.3); s.note('vln_tr', t, 4, m('B4'), .4, -.1)
        s.note('cb', t, 4, m('E2'), .5)
    kendang(s, 112, 8, .7, 1)
    for bar in range(8): s.hit('bd', 112 + bar * 4, .6); s.hit('logl', 112 + bar * 4 + 2, .5)
    s.melody('hrn', 120, 'E4:1 E4:.5 G4:.5 B4:6 C5:1 B4:.5 G4:.5 E4:6', .65)
    s.melody('tpt', 132, 'B4:1 B4:.5 C5:.5 E5:6', .6, .15)
    for k in range(8): s.note('timp', 140 + k * .5, .5, m('E2'), .4 + k * .06)
    # 37-48: everything.
    strings(144, 12, prog + prog2[:4], .68); drums(144, 12, .85)
    s.melody('tpt', 144, 'E5:4 G5:2 B5:2 C6:6 B5:2 G5:3 F5:1 E5:2 G5:2 B5:8', .62, .15)
    s.melody('vln', 144, 'E5:4 G5:2 B5:2 C6:6 B5:2 G5:3 F5:1 E5:2 G5:2 B5:8', .62, -.3)
    s.melody('hrn', 144, 'E4:4 G4:2 B4:2 C5:6 B4:2 G4:3 F4:1 E4:2 G4:2 B4:8', .7, -.1)
    s.melody('hrn', 176, 'C5:4 B4:4 A4:4 G4:4', .66, -.1)
    for bar in range(12):
        r = m((prog + prog2[:4])[bar]) + 12
        s.note('tbn', 144 + bar * 4, 3.6, r, .55, .2)
    for b in (144, 160, 176): s.gam('gong', b, m('E1'), .9)
    s.note('timp', 190, 2, m('E2'), .9); s.hit('bd', 190, .95); s.hit('tamtam', 190, .5)
    return s, 192


# ---------------------------------------------------------------- 5. Kisah Sang Dalang (story)
def kisah():
    s = Score(56)
    prog = ['D2 A2 D3 F3 A3', 'Bb1 F2 Bb2 D3 F3', 'D2 A2 D3 F3 A3', 'Eb2 Bb2 Eb3 G3 Bb3', 'D2 A2 D3 F3 A3', 'Bb1 F2 Bb2 D3 F3', 'G1 D2 G2 Bb2 D3', 'A1 E2 A2 D3 E3']
    for bar in range(20):
        b = bar * 4
        c = chord(prog[bar % 8])
        s.note('cb', b, 4, c[0] + 12, .32, -.1)
        s.note('vc', b, 4, c[1] + 12, .28, .25)
        if bar >= 2: s.note('vla', b, 4, c[3] + 12, .22 + .02 * (bar % 4), .1)
        if bar >= 6: s.note('vln', b, 4, c[4] + 12, .2, -.25)
        if bar % 2 == 0: arp(s, 'harp', b + 2, 2, [n + 24 for n in c[2:]], .33, .3, -.3, 3)
        s.gam('gender', b, c[3] + 24, .3, .3); s.gam('gender', b + 1.5, c[4] + 24, .25, .35)
        if bar % 8 == 0: s.gam('gong', b, m('D2'), .8)
    mel = 'D5:3 Eb5:1 F5:2 A5:2 Bb5:3 A5:1 F5:4 Eb5:2 D5:1 Eb5:1 F5:3 D5:1 A4:8'
    s.melody('fl', 8, mel, .5, .1, legato=1.05)
    s.melody('fl', 40, 'A5:2 Bb5:2 A5:2 F5:2 Eb5:3 D5:1 Eb5:4 F5:2 A5:1 F5:1 Eb5:2 D5:2 D5:8', .5, .1, legato=1.05)
    s.melody('ob', 72, 'F4:2 Eb4:2 D4:8', .4, .2)
    s.gam('gong', 80, m('D2'), .75)
    return s, 88


# ---------------------------------------------------------------- 6. Kemenangan (victory)
def menang():
    s = Score(96)
    s.gam('gong', 0, m('C2'), .85)
    for k in range(8): s.note('timp', k * .25, .25, m('G2'), .45 + k * .05)
    s.melody('tpt', 2, 'G4:.33 C5:.33 E5:.34 G5:3 E5:.5 G5:.5 C6:6', .7, .1)
    s.melody('hrn', 2, 'G3:1 C4:3 E4:1 G4:6', .65, -.15)
    for b, c in ((2, 'C2 G2 C3 E3 G3 C4 E4'), (6, 'F2 C3 F3 A3 C4 F4'), (8, 'G2 D3 G3 B3 D4 G4'), (10, 'C2 G2 C3 E3 G3 C4 E4')):
        notes = chord(c); d = 4 if b in (2,) else 2 if b < 10 else 10
        s.note('cb', b, d, notes[0], .7); s.pad(b, d, notes[1:], .6); s.note('tbn', b, d, notes[1] + 12, .55, .2)
        s.note('timp', b, 1, m('C2') + 12 if notes[0] < 40 else notes[0], .75)
    arp(s, 'harp', 10, 4, chord('C4 E4 G4 C5 E5 G5'), .25, .45, -.3)
    s.gam('gong', 10, m('C2'), .95); s.hit('tamtam', 10, .55)
    return s, 22


# ---------------------------------------------------------------- 7. Gugur (defeat)
def gugur():
    s = Score(54)
    s.gam('gong', 0, m('E1'), .9)
    for b, c in ((0, 'E2 B2 E3 G3 B3'), (4, 'C2 G2 C3 E3 G3'), (8, 'A1 E2 A2 C3 E3'), (12, 'F2 C3 F3 A3 C4'), (16, 'E2 B2 E3 G3 B3')):
        notes = chord(c); d = 4 if b < 16 else 10
        s.note('cb', b, d, notes[0], .45); s.pad(b, d, notes[1:], .38, parts=('vla', 'vc', 'vc'))
    s.melody('ob', 2, 'B4:2 C5:1 B4:1 G4:4 F4:2 E4:2 F4:4 G4:2 F4:1 E4:1 E4:10', .5, .15)
    for k in range(10): s.note('timp', 14 + k * .3, .3, m('E2'), .25 + k * .02)
    s.gam('gong', 16, m('E1'), .85)
    return s, 28


PIECES = {'wilwatikta': wilwatikta, 'desa': desa, 'brantas': brantas, 'perang': perang, 'kisah': kisah, 'menang': menang, 'gugur': gugur}
LOOPS = {'wilwatikta', 'desa', 'brantas', 'perang', 'kisah'}

if __name__ == '__main__':
    names = sys.argv[1:] or list(PIECES)
    for name in names:
        s, bars_end = PIECES[name]()
        end = s.beat(bars_end)
        x = s.render(BUSES, end=end + (0 if name in LOOPS else 0), loop=False)
        x = x[:int((end + s.tail) * SR)]
        x = fade(master(x, target_rms=.11), .01, 3.5 if name in LOOPS else 2.5)
        write_mp3(x, f'{OUT}/{name}.mp3', 128)
        peak = np.abs(x).max(); rms = np.sqrt((x ** 2).mean())
        print(f'{name}: {len(x) / SR:.1f}s peak {peak:.2f} rms {rms:.3f}', flush=True)
