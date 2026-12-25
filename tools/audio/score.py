"""The score of Stronghold: Nusantara, for full orchestra with gamelan.
Seven pieces: Wilwatikta (title), Desa and Tepian Brantas (peace), Gelar Perang (battle),
Kisah Sang Dalang (story), Kemenangan (victory) and Gugur (defeat).

Run: python3 score.py [name ...]   Writes out/music/<name>.mp3"""
import os, sys, time
import numpy as np
from orchestra import Score, m, bass_of, master, fade, write_mp3, SR

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'out', 'music')
os.makedirs(OUT, exist_ok=True)

# Ranges (MIDI) each section voices chords in.
R = {'vln1': (67, 86), 'vln2': (60, 79), 'vla': (53, 72), 'vc': (45, 62), 'cb': (28, 43), 'hrn': (53, 71), 'tpt': (62, 81),
     'tbn': (43, 62), 'tuba': (28, 45), 'fl': (74, 93), 'ob': (64, 84), 'cl': (55, 79), 'bsn': (38, 57)}


def bar(n):
    """Bars count from 1; beats from 0."""
    return (n - 1) * 4


# ---------------------------------------------------------------- textures shared by the pieces
def strings(s, b, beats, sym, vel, top=True, bass=True, kind=''):
    """A string chord: violins in two parts, violas, cellos, basses on the root. kind '_tr' for tremolo."""
    if top: s.chord('vln1' if not kind else 'vln' + kind, b, beats, sym, *R['vln1'], 2, vel * .92)
    s.chord('vln2' if not kind else 'vln' + kind, b, beats, sym, *R['vln2'], 2, vel * .9)
    s.chord('vla' + kind, b, beats, sym, *R['vla'], 2, vel * .9)
    s.chord('vc' + kind, b, beats, sym, *R['vc'], 1, vel)
    if bass: s.note('cb' + kind, b, beats, bass_of(sym, *R['cb']), vel)


def brass(s, b, beats, sym, vel, tpt=True, low=True):
    s.chord('hrn', b, beats, sym, *R['hrn'], 4, vel * .9)
    if tpt: s.chord('tpt', b, beats, sym, *R['tpt'], 2, vel * .8)
    if low:
        s.chord('tbn', b, beats, sym, *R['tbn'], 3, vel * .85)
        s.note('tuba', b, beats, bass_of(sym, *R['tuba']), vel * .9)


def winds(s, b, beats, sym, vel):
    s.chord('fl', b, beats, sym, *R['fl'], 1, vel * .8)
    s.chord('ob', b, beats, sym, *R['ob'], 1, vel * .8)
    s.chord('cl', b, beats, sym, *R['cl'], 2, vel * .8)
    s.note('bsn', b, beats, bass_of(sym, 38, 52), vel * .8)


def harp_arp(s, b, beats, sym, vel=.45, step=.5, lo=48, hi=84, up_down=True):
    from orchestra import chord_pcs
    _, pcs = chord_pcs(sym)
    tones = [p for p in range(lo, hi + 1) if p % 12 in pcs][:8]
    seq = tones + tones[-2:0:-1] if up_down else tones
    k, t = 0, b
    while t < b + beats - 1e-6:
        s.note('harp', t, 2.5, seq[k % len(seq)], vel * (1 if k % 4 == 0 else .8), jitter=.004)
        k += 1; t += step


def harp_gliss(s, b, sym, beats=1.0, lo=48, hi=96, vel=.5):
    from orchestra import chord_pcs
    _, pcs = chord_pcs(sym)
    tones = [p for p in range(lo, hi + 1) if p % 12 in pcs]
    for i, p in enumerate(tones):
        s.note('harp', b + beats * i / len(tones), 3, p, vel * (.6 + .4 * i / len(tones)), jitter=.002)


def colotomy(s, b, bars, gong=m('E1'), kempul=m('B1'), kenong=m('E3'), vel=.7):
    """The gamelan cycle under the orchestra: gong at the start of each 4-bar gongan, kempul and kenong between."""
    for k in range(bars):
        t = b + k * 4
        if k % 4 == 0: s.gam('gong', t, gong, vel)
        elif k % 2 == 0: s.gam('kempul', t, kempul, vel * .7)
        s.gam('kenong', t + 2, kenong, vel * .45, pan=.25)


def saron(s, b, bars, notes, vel=.45, per_bar=2):
    for k in range(bars * per_bar):
        s.gam('saron', b + k * 4 / per_bar, m(notes[k % len(notes)]), vel, pan=-.1)


def kotekan(s, b, bars, notes, vel=.4):
    """Two interlocking mallet parts filling every eighth: marimba on the beat, xylophone off it."""
    for k in range(bars * 8):
        t, n = b + k * .5, m(notes[k % len(notes)])
        if k % 2 == 0: s.note('mar', t, .5, n, vel, jitter=.004)
        else: s.note('xyl', t, .5, n + 12, vel * .7, jitter=.004)


# ---------------------------------------------------------------- 1. Wilwatikta (title)
WIL_A = 'E4:2 G4:1 B4:1 C5:3 B4:1 G4:1.5 F4:.5 E4:1 G4:1 B4:4 E5:2 C5:1 B4:1 G4:2 B4:1 C5:1 C5:1.5 A4:.5 F4:1 A4:1 G4:1 F4:1 E4:2'
WIL_A_CH = ['Em', 'C', 'Am', 'G', 'C', 'Em', 'F', 'Em']
WIL_B = 'A4:2 C5:1 E5:1 F5:3 E5:1 E5:2 D5:1 C5:1 D5:4 B4:2 C5:1 D5:1 E5:2 C5:2 C5:1 D5:1 E5:1 F5:1 E5:4'
WIL_B_CH = ['Am', 'F', 'C', 'G', 'G', 'Am', 'Dm', 'E']
# A countermelody for horns under the theme's return.
WIL_CTR = 'B3:4 C4:2 E4:2 E4:3 D4:1 D4:4 G3:2 B3:2 C4:4 B3:2 E4:2 F4:2 E4:2'


def wilwatikta():
    s = Score(70, 40)
    # Intro: a low E rising out of silence, a horn call, a timpani roll and a cymbal into the theme.
    s.gam('gong', 0, m('E1'), 1.0)
    for k in range(4):
        s.note('cb_tr', bar(1) + k * 4, 4, m('E1'), .35 + .08 * k)
        s.note('vc_tr', bar(1) + k * 4, 4, m('E2'), .3 + .08 * k)
        s.note('vla_tr', bar(1) + k * 4, 4, m('B2'), .25 + .07 * k)
    s.line('hrn', bar(2), 'E3:2 B3:2 E4:4 -:2 D4:1 E4:1 B3:6', .55)
    s.line('hrn', bar(2), 'B2:2 E3:2 B3:4 -:2 A3:1 B3:1 E3:6', .5)
    harp_arp(s, bar(2), 8, 'Em', .38, .5, 40, 76)
    s.roll(bar(3), 8, m('E2'), .2, .85)
    s.swell_into('swell', bar(5), .8)
    # A: the theme on four horns, strings low and warm, harp and saron.
    for i, sym in enumerate(WIL_A_CH):
        b = bar(5 + i)
        strings(s, b, 4, sym, .42, top=False)
        harp_arp(s, b, 4, sym, .36)
        s.note('timp', b, 2, bass_of(sym, 40, 52), .45) if i % 2 == 0 else None
    s.line(['hrn', 'hrn+-12'], bar(5), WIL_A, .7, legato=1.0)
    colotomy(s, bar(5), 8, vel=.65)
    saron(s, bar(5), 8, ['E4', 'G4', 'B4', 'C5', 'B4', 'G4', 'F4', 'E4'], .38)
    s.hit('crash', bar(5), .45); s.hit('bd', bar(5), .6)
    # A again: violins, flutes and oboes take the theme an octave up; brass fills the harmony; drums enter.
    for i, sym in enumerate(WIL_A_CH):
        b = bar(13 + i)
        strings(s, b, 4, sym, .6, top=False)
        s.chord('hrn', b, 4, sym, *R['hrn'], 4, .5)
        if i >= 4: s.chord('tbn', b, 4, sym, *R['tbn'], 3, .5); s.note('tuba', b, 4, bass_of(sym, *R['tuba']), .5)
        winds(s, b, 4, sym, .4) if i < 4 else None
        harp_arp(s, b, 4, sym, .4, .25, 55, 88, True) if i % 2 else harp_arp(s, b, 4, sym, .4)
        s.note('timp', b, 1, bass_of(sym, 40, 52), .6); s.note('timp', b + 3.5, .5, bass_of(sym, 40, 52), .45)
    s.line(['vln1', 'vln2+-12'], bar(13), WIL_A, .74, octave=1, legato=1.04)
    s.line(['fl', 'ob+-12'], bar(13), WIL_A, .55, octave=1)
    s.line('tpt', bar(17), 'E5:2 G5:1 B5:1 C6:3 B5:1 B5:2 A5:2 G5:2 E5:2', .5)
    s.kendang(bar(17), 4, .45, busy=False)
    colotomy(s, bar(13), 8, vel=.75)
    s.hit('crash', bar(13), .7); s.hit('bd', bar(13), .75); s.hit('tamtam', bar(13), .35)
    s.roll(bar(20), 4, m('B1'), .3, .7)
    # B: the answer, low and warm at first, growing; a long crescendo to the climax.
    for i, sym in enumerate(WIL_B_CH):
        b = bar(21 + i)
        v = .45 + .045 * i
        strings(s, b, 4, sym, v, top=i >= 4)
        winds(s, b, 4, sym, .35 + .03 * i)
        s.chord('hrn', b, 4, sym, *R['hrn'], 4, .38 + .05 * i)
        if i >= 4: brass(s, b, 4, sym, .45 + .06 * i, tpt=i >= 6)
        harp_arp(s, b, 4, sym, .4, .5 if i < 4 else .25, 48, 84)
    s.line(['vla', 'vc'], bar(21), WIL_B[:WIL_B.index('B4:2') - 1], .72, octave=-1)
    s.line(['vln1', 'vln1+12', 'fl+12'], bar(25), WIL_B[WIL_B.index('B4:2'):], .8, cresc=.12)
    s.gam('gong', bar(21), m('A1'), .7)
    s.roll(bar(27), 8, m('E2'), .25, 1.0)
    s.hit('snare', bar(28) + 3.75, .7)
    s.swell_into('swell_long', bar(29), 1.0)
    # A, the climax: the whole orchestra. Trumpets and violins on the theme, horns against them, gongs and drums.
    for i, sym in enumerate(WIL_A_CH):
        b = bar(29 + i)
        strings(s, b, 4, sym, .92, top=False)
        brass(s, b, 4, sym, .9, tpt=False)
        winds(s, b, 4, sym, .7)
        s.note('timp', b, 1, bass_of(sym, 40, 52), .95); s.note('timp', b + 2, 1, bass_of(sym, 40, 52), .75)
        s.hit('bd', b, .85); s.hit('bd', b + 2.5, .55)
        harp_arp(s, b, 4, sym, .5, .25, 55, 91)
    s.line(['tpt', 'tpt+12'], bar(29), WIL_A, .95, octave=0)
    s.line(['vln1', 'vln2+-12', 'fl', 'picc+12'], bar(29), WIL_A, .95, octave=1)
    s.line('ob', bar(29), WIL_A, .7)
    s.line('hrn', bar(29), WIL_CTR, .85)
    for k in (29, 33): s.hit('crash', bar(k), 1.0); s.hit('tamtam', bar(k), .7); s.gam('gong', bar(k), m('E1'), 1.0)
    s.kendang(bar(29), 8, .6, busy=True)
    # Coda: C, D, E major; the last gong.
    for i, sym in enumerate(['C', 'D', 'E', 'E']):
        b = bar(37 + i)
        beats = 4 if i < 2 else 4
        strings(s, b, beats, sym, .95)
        brass(s, b, beats, sym, .95)
        winds(s, b, beats, sym, .75)
        s.note('timp', b, 1, bass_of(sym, 40, 52), 1.0)
    s.line(['tpt', 'vln1+12'], bar(37), 'E5:2 F#5:2 A5:2 F#5:2 G#5:8', .95)
    s.roll(bar(38) + 2, 6, m('E2'), .5, 1.0)
    s.hit('crash', bar(39), 1.0); s.hit('tamtam', bar(39), .9); s.hit('giant', bar(39), 1.0); s.gam('gong', bar(39), m('E1'), 1.0)
    harp_gliss(s, bar(39), 'E', 1.5)
    return s, -16.5, True


# ---------------------------------------------------------------- 2. Desa (peace: the village at work)
DESA_A = 'E5:1 D5:1 C5:1 D5:1 E5:2 G5:2 A5:1 G5:1 E5:1 D5:1 C5:4 D5:1 E5:1 G5:1 A5:1 C6:2 A5:2 G5:1 E5:1 D5:1 E5:1 D5:4'
DESA_A_CH = ['C', 'C', 'Am', 'F', 'G', 'Am', 'Em', 'G']
DESA_B = 'G5:1.5 A5:.5 G5:1 E5:1 D5:2 C5:2 D5:1 E5:1 G5:1 E5:1 A4:4 C5:1 D5:1 E5:1 G5:1 A5:1 G5:1 E5:2 D5:1 C5:1 D5:1 E5:1 C5:4'
DESA_B_CH = ['C', 'G7', 'C', 'Am', 'Am', 'F', 'G', 'C']
KOT = [['C5', 'E5', 'G5', 'A5', 'G5', 'E5', 'D5', 'E5'], ['A4', 'C5', 'E5', 'G5', 'E5', 'D5', 'C5', 'D5']]


def pizz_bass(s, b, sym, vel=.55):
    s.note('cb_pz', b, 1, bass_of(sym, 28, 40), vel); s.note('vc_pz', b, 1, bass_of(sym, 40, 52), vel * .8)
    s.note('vc_pz', b + 2, 1, bass_of(sym, 40, 52) + 7, vel * .7)


def desa():
    s = Score(92, 64)
    s.gam('gong', 0, m('C2') - 12, .8)
    for half in range(8):
        a = half % 2 == 0
        text, chords = (DESA_A, DESA_A_CH) if a else (DESA_B, DESA_B_CH)
        for i, sym in enumerate(chords):
            b = bar(1 + half * 8 + i)
            n = half * 8 + i
            if half not in (6,):
                pizz_bass(s, b, sym, .5 if half < 6 else .4)
            if half in (0, 1, 4, 7) or (half in (2, 3, 5) and i % 2 == 0):
                kotekan(s, b, 1, KOT[i % 2], .36 if half != 6 else .3)
            if half in (1, 3, 5, 7):
                s.chord('hrn', b, 4, sym, *R['hrn'], 3, .3)
            if half in (2, 3):
                strings(s, b, 4, sym, .35, top=False, bass=False)
                harp_arp(s, b, 4, sym, .3, .5, 55, 84)
            if half == 4:
                s.note('bsn', b, 1, bass_of(sym, 40, 52), .55); s.note('bsn', b + 2, 1, bass_of(sym, 40, 52) + 7, .5)
            if half == 5:
                strings(s, b, 4, sym, .3 + .05 * i, top=False, kind='_tr')
            if half == 6:
                strings(s, b, 4, sym, .7, top=False)
                brass(s, b, 4, sym, .62, tpt=False)
                winds(s, b, 4, sym, .5)
                s.note('timp', b, 1, bass_of(sym, 40, 52), .6)
                harp_arp(s, b, 4, sym, .4, .25, 60, 91)
            if half == 7:
                s.chord('vln2', b, 4, sym, *R['vln2'], 2, .25)
        # Melodies: the tune goes round the orchestra.
        lead = {0: ['fl'], 1: ['cl', 'fl+12'], 2: ['vln1', 'ob'], 3: ['hrn', 'tpt'], 4: ['bsn', 'cl'], 5: ['hrn', 'cl'], 6: ['vln1', 'tpt', 'fl+12', 'hrn+-12'], 7: ['fl', 'ob']}[half]
        octv = {0: 0, 1: -1, 2: 0, 3: -1, 4: -1, 5: -1, 6: 0, 7: 0}[half]
        vel = {0: .55, 1: .5, 2: .6, 3: .5, 4: .55, 5: .55, 6: .85, 7: .5}[half]
        s.line(lead, bar(1 + half * 8), text, vel, octave=octv)
        saron(s, bar(1 + half * 8), 8, ['C5', 'D5', 'E5', 'G5', 'A5', 'G5', 'E5', 'D5'], .32)
        if half >= 1: s.kendang(bar(1 + half * 8), 8, .38, busy=half == 6)
        colotomy(s, bar(1 + half * 8), 8, gong=m('C1'), kempul=m('G1'), kenong=m('C3'), vel=.55)
        if half in (3, 6): s.hit('tri', bar(1 + half * 8), .5); s.hit('sus', bar(1 + half * 8), .5)
    s.swell_into('swell', bar(49), .7)
    s.hit('crash', bar(49), .65)
    s.line('fl', bar(33), 'G5:8 A5:8 G5:8 E5:8', .35)          # a long counter-line above the bassoon tune
    s.roll(bar(47), 8, m('G2'), .2, .7)
    return s, -18.5, True


# ---------------------------------------------------------------- 3. Tepian Brantas (peace: the river)
BR_1 = 'E5:2 F5:1 E5:1 C5:3 A4:1 Bb4:2 A4:1 F4:1 E4:4'
BR_2 = 'A4:1.5 C5:.5 E5:2 F5:2 E5:1 C5:1 D5:2 C5:1 A4:1 Bb4:2 A4:1 G#4:1'
BR_CH = ['Am', 'F', 'Bb', 'Am', 'Am', 'F', 'Dm', 'E']
BR_MID = 'C5:2 D5:1 E5:1 G5:4 F5:2 E5:1 D5:1 E5:4 A5:2 G5:1 E5:1 C5:3 D5:1 E5:2 D5:2 B4:4'
BR_MID_CH = ['C', 'G', 'Am', 'Em', 'F', 'C', 'Dm', 'E']


def brantas():
    s = Score(64, 40)
    s.gam('gong', 0, m('A1'), .8)
    plan = ['Am', 'F', 'Am', 'E'] + BR_CH + BR_CH + BR_MID_CH + BR_CH + ['Am', 'F', 'E', 'Am']
    for i, sym in enumerate(plan):
        b = bar(1 + i)
        part = 'intro' if i < 4 else 'oboe' if i < 12 else 'solo' if i < 20 else 'mid' if i < 28 else 'climax' if i < 36 else 'coda'
        harp_arp(s, b, 4, sym, .45 if part == 'climax' else .36, .5, 45, 81)
        if part == 'intro':
            s.note('cb', b, 4, bass_of(sym, *R['cb']), .28); s.chord('vla', b, 4, sym, *R['vla'], 2, .22 + .02 * i)
        elif part in ('oboe', 'solo'):
            strings(s, b, 4, sym, .34 + (.06 if part == 'solo' else 0), top=False)
            if part == 'solo': s.chord('cl', b, 4, sym, *R['cl'], 2, .28)
        elif part == 'mid':
            strings(s, b, 4, sym, .42 + .03 * (i - 20), top=False)
            s.chord('hrn', b, 4, sym, *R['hrn'], 3, .32 + .03 * (i - 20)); s.note('bsn', b, 4, bass_of(sym, 38, 52), .35)
        elif part == 'climax':
            strings(s, b, 4, sym, .75 + .02 * (i - 28), top=False)
            brass(s, b, 4, sym, .62 + .02 * (i - 28), tpt=False)
            winds(s, b, 4, sym, .45)
            if i % 2 == 0: s.note('timp', b, 2, bass_of(sym, 40, 52), .62)
        else:
            s.chord('vla', b, 4, sym, *R['vla'], 2, .28); s.note('vc', b, 4, bass_of(sym, *R['vc']), .28); s.note('cb', b, 4, bass_of(sym, *R['cb']), .24)
        if i % 2 == 0: s.gam('gender', b + 1, m('A5') if sym.startswith('A') else m('E5'), .3, pan=.3)
        if i % 8 == 4: s.gam('gong', b, m('A1'), .7)
        elif i % 4 == 2: s.gam('kempul', b, m('E2'), .42)
    s.line('ob', bar(5), BR_1 + ' ' + BR_2, .55)
    s.line('solo', bar(13), BR_1 + ' ' + BR_2, .62)
    s.line('vla', bar(13), 'A3:8 F3:8 Bb3:8 A3:8 A3:8 F3:8 D4:8 E4:8', .28)
    s.line(['vln1', 'fl'], bar(21), BR_MID, .55)
    s.line('vc', bar(21), 'C4:4 B3:4 A3:4 G3:4 F3:4 E3:4 F3:4 G#3:4', .45)
    s.roll(bar(27), 8, m('E2'), .25, .75)
    s.swell_into('swell', bar(29), .6)
    s.line(['vln1', 'vln2+-12'], bar(29), BR_1 + ' ' + BR_2, .9, octave=1, legato=1.05)
    s.line('hrn', bar(29), BR_1 + ' ' + BR_2, .72)
    s.hit('sus', bar(29), .6); s.hit('tamtam', bar(29), .3)
    s.line('solo', bar(37), 'E5:2 F5:1 E5:1 C5:3 A4:1 G#4:4 A4:4', .5)
    harp_gliss(s, bar(40), 'Am', 2, 57, 93, .4)
    s.gam('gong', bar(40), m('A1'), .8)
    return s, -19.5, True


# ---------------------------------------------------------------- 4. Gelar Perang (battle)
OST = [0, 0, 1, 0, 3, 0, 1, 0]      # semitones over the bar's root: the phrygian ostinato
PER_A = 'E4:4 G4:2 B4:2 C5:6 B4:2 G4:3 F4:1 E4:2 G4:2 B4:8'
PER_A_CH = ['Em', 'Em', 'C', 'C', 'Am', 'F', 'G', 'G']
PER_B = 'A3:4 C4:4 B3:4 E4:4 A3:4 F4:4 G4:4 E4:4'
ROOTS = {'Em': 'E', 'E5': 'E', 'C': 'C', 'Am': 'A', 'F': 'F', 'G': 'G', 'D': 'D', 'B': 'B', 'Dm': 'D'}


def ostinato(s, b, sym, vel, high=True):
    root = m(ROOTS[sym] + '4')
    while root > m('G4'): root -= 12
    for k, d in enumerate(OST):
        t = b + k * .5
        accent = 1.0 if k in (0, 3, 6) else .78
        if high: s.note('vln_sp', t, .5, root + 12 + d, vel * accent, jitter=.006)
        s.note('vla_sp', t, .5, root + d, vel * accent * .95, jitter=.006)
        s.note('vc_sp', t, .5, root - 12 + (0 if k % 2 == 0 else d), vel * accent, jitter=.006)
        if k % 2 == 0: s.note('cb_sp', t, .5, root - 24, vel * accent, jitter=.006)


def drums(s, b, vel, fill=False, snare=True):
    s.hit('giant', b, vel); s.hit('giant', b + 2.5, vel * .7)
    s.hit('tenor', b + 1, vel * .6); s.hit('tenor_hi', b + 1.5, vel * .5); s.hit('tenor', b + 3, vel * .6)
    s.note('timp', b, 1, m('E2'), vel * .75); s.note('timp', b + 3.5, .5, m('B1'), vel * .6)
    if snare:
        for k in range(8): s.hit('snare', b + k * .5, vel * (.55 if k % 2 else .7))
    if fill:
        for k in range(8): s.hit('tenor_hi' if k % 2 else 'tenor', b + 2 + k * .25, vel * (.5 + .06 * k))


def perang():
    s = Score(132, 72)
    s.gam('gong', 0, m('E1'), 1.0); s.hit('tamtam', 0, .6)
    for k in range(4):
        drums(s, bar(1 + k), .55 + .08 * k, fill=k == 3, snare=k >= 2)
    for k in (3, 4):
        for d in (0, 1.5, 3): s.notes('tbn_st', bar(k) + d, .5, [m('E2'), m('B2'), m('E3')], .8); s.note('tuba_st', bar(k) + d, .5, m('E1'), .8)
    seq1 = ['Em', 'Em', 'F', 'F', 'Em', 'Em', 'G', 'F']
    for i, sym in enumerate(seq1):                                   # bars 5-12: the ostinato
        b = bar(5 + i)
        ostinato(s, b, sym, .6 + .02 * i)
        drums(s, b, .7)
        s.notes('hrn_st', b + 1.5, .5, voicing_list(sym, 53, 71, 3), .65); s.notes('hrn_st', b + 3, .5, voicing_list(sym, 53, 71, 3), .6)
    s.hit('crash', bar(5), .8)
    for i, sym in enumerate(PER_A_CH):                               # bars 13-20: the theme on horns and trombones
        b = bar(13 + i)
        ostinato(s, b, sym, .7)
        drums(s, b, .78)
        s.chord('tbn', b, 4, sym, *R['tbn'], 3, .55); s.note('tuba', b, 4, bass_of(sym, *R['tuba']), .6)
    s.line(['hrn', 'hrn+-12'], bar(13), PER_A, .9, legato=1.0)
    s.kendang(bar(13), 8, .5)
    s.hit('crash', bar(13), .9); s.gam('gong', bar(13), m('E1'), .9)
    for i, sym in enumerate(PER_A_CH):                               # bars 21-28: trumpets answer
        b = bar(21 + i)
        ostinato(s, b, sym, .74)
        drums(s, b, .8, fill=i == 7)
        brass(s, b, 4, sym, .6, tpt=False)
    s.line(['tpt', 'tpt+-12', 'vln1'], bar(21), PER_A, .9, octave=1, legato=1.0)
    s.hit('crash', bar(21), .9); s.hit('bd', bar(21), .9)
    seq3 = ['Am', 'F', 'G', 'Em', 'Am', 'F', 'G', 'E5']
    for i, sym in enumerate(seq3):                                   # bars 29-36: low and heavy
        b = bar(29 + i)
        ostinato(s, b, sym, .78, high=False)
        drums(s, b, .85)
        root = bass_of(sym, 40, 52)
        for d in (0, .5, 1.5, 3): s.notes('tbn_st', b + d, .5, [root, root + 7], .85); s.note('tuba_st', b + d, .5, root - 12, .85)
    s.line(['hrn', 'hrn+12', 'vla'], bar(29), PER_B, .85)
    s.gam('gong', bar(29), m('A1'), .9); s.hit('tamtam', bar(29), .5)
    for i in range(8):                                               # bars 37-44: the floor drops away
        b = bar(37 + i)
        s.note('vln_tr', b, 4, m('E5') if i < 4 else m('F5'), .45 + .04 * i); s.note('vln_tr', b, 4, m('B4'), .4 + .04 * i)
        s.note('vla_tr', b, 4, m('E4'), .4 + .04 * i); s.note('cb_tr', b, 4, m('E1'), .45 + .04 * i)
        s.hit('giant', b, .6 + .03 * i); s.hit('giant_st', b + 2, .5)
        if i % 2: s.kendang(b, 1, .55)
    s.line('hrn', bar(39), 'E4:1 E4:.5 G4:.5 B4:6 C5:1 B4:.5 G4:.5 E4:6', .8)
    s.line('tpt', bar(41), 'B4:1 B4:.5 C5:.5 E5:6 F5:1 E5:.5 C5:.5 B4:6', .8)
    s.roll(bar(43), 8, m('E2'), .3, 1.0)
    for k in range(8): s.hit('snare', bar(44) + k * .5, .5 + .06 * k)
    s.swell_into('swell', bar(45), .9)
    climax = PER_A_CH + ['Am', 'F', 'C', 'G', 'Am', 'F', 'G', 'E5']
    for i, sym in enumerate(climax):                                 # bars 45-60: everything
        b = bar(45 + i)
        ostinato(s, b, sym, .85, high=False)
        drums(s, b, .95, fill=i in (7, 15))
        brass(s, b, 4, sym, .82, tpt=False)
        s.chord('vln2', b, 4, sym, *R['vln2'], 2, .7)
    s.line(['tpt', 'tpt+12', 'vln1+12', 'vln2', 'fl+24'], bar(45), PER_A, 1.0, legato=1.0)
    s.line(['hrn', 'hrn+12'], bar(45), 'B3:4 B3:4 E4:8 E4:4 C4:4 D4:8', .9)
    s.line(['tpt', 'vln1+12', 'hrn'], bar(53), 'A4:4 C5:4 C5:4 D5:4 A4:4 F5:4 G5:4 E5:4', 1.0)
    for k in (45, 49, 53, 57): s.hit('crash', bar(k), 1.0); s.hit('bd', bar(k), 1.0)
    for k in (45, 53): s.hit('tamtam', bar(k), .8); s.gam('gong', bar(k), m('E1'), 1.0)
    s.kendang(bar(45), 16, .6)
    for i, sym in enumerate(seq1):                                   # bars 61-68: driving on
        b = bar(61 + i)
        ostinato(s, b, sym, .88)
        drums(s, b, .9, fill=i == 7)
        for d in (0, 1.5, 3): s.notes('hrn_st', b + d, .5, voicing_list(sym, 53, 71, 4), .8); s.notes('tpt_st', b + d, .5, voicing_list(sym, 64, 79, 2), .75)
    for k in (69, 70):                                               # bars 69-72: the last blows
        s.notes('tbn', bar(k), 2, [m('E2'), m('B2'), m('E3')], 1.0); s.note('tuba', bar(k), 2, m('E1'), 1.0)
        s.notes('hrn', bar(k), 2, [m('E3'), m('B3'), m('E4'), m('G4')], 1.0); s.notes('tpt', bar(k), 2, [m('E4'), m('B4')], 1.0)
        strings(s, bar(k), 2, 'Em', 1.0)
        s.hit('giant', bar(k), 1.0); s.hit('crash', bar(k), 1.0); s.note('timp', bar(k), 1, m('E2'), 1.0)
    for k in range(16): s.hit('tenor' if k % 2 else 'giant_st', bar(71) + k * .25, .4 + .035 * k)
    s.hit('tamtam', bar(72), .7); s.gam('gong', bar(72), m('E1'), .9)
    return s, -16.0, True


def voicing_list(sym, lo, hi, n):
    from orchestra import voicing
    return voicing(sym, lo, hi, n)


# ---------------------------------------------------------------- 5. Kisah Sang Dalang (story)
KIS_1 = 'D5:3 Eb5:1 F5:2 A5:2 Bb5:3 A5:1 F5:4 Eb5:2 D5:1 Eb5:1 F5:3 D5:1 A4:8'
KIS_1_CH = ['Dm', 'Dm', 'Bb', 'Dm', 'Eb', 'Bb', 'A', 'A']
KIS_2 = 'A5:2 Bb5:2 A5:2 F5:2 Eb5:3 D5:1 Eb5:4 F5:2 A5:1 F5:1 Eb5:2 D5:2 D5:8'
KIS_2_CH = ['Bb', 'Dm', 'Eb', 'Eb', 'Dm', 'Eb', 'Dm', 'Dm']


def kisah():
    s = Score(56, 24)
    s.gam('gong', 0, m('D1'), .9)
    for i in range(24):
        b = bar(1 + i)
        sym = 'Dm' if i < 4 else KIS_1_CH[i - 4] if i < 12 else KIS_2_CH[i - 12] if i < 20 else ['Dm', 'Eb', 'Dm', 'Dm'][i - 20]
        if i < 4:
            s.note('cb', b, 4, m('D1'), .28 + .03 * i); s.note('vc', b, 4, m('A2'), .22 + .03 * i)
        elif i < 12:
            s.chord('vla', b, 4, sym, *R['vla'], 2, .3); s.note('vc', b, 4, bass_of(sym, *R['vc']), .32); s.note('cb', b, 4, bass_of(sym, *R['cb']), .28)
            if i % 2: harp_arp(s, b + 2, 2, sym, .3, .333, 50, 79, False)
        elif i < 16:
            strings(s, b, 4, sym, .4 + .03 * (i - 12), top=False)
            s.chord('hrn', b, 4, sym, *R['hrn'], 3, .32)
        elif i < 20:
            strings(s, b, 4, sym, .66 + .04 * (i - 16), top=False)
            brass(s, b, 4, sym, .55 + .04 * (i - 16), tpt=False)
            winds(s, b, 4, sym, .4)
            if i == 16: s.hit('sus', b, .6); s.gam('gong', b, m('D1'), .9)
        else:
            s.chord('vla', b, 4, sym, *R['vla'], 2, .26); s.note('cb', b, 4, bass_of(sym, *R['cb']), .25)
        s.gam('gender', b, m('A5') if i % 2 else m('D5'), .26, pan=.3); s.gam('gender', b + 1.5, m('F5') if i % 2 else m('Eb5'), .22, pan=.35)
        if i % 8 == 0 and i: s.gam('gong', b, m('D1'), .7)
    s.line('solo', bar(5), KIS_1, .55, legato=1.05)
    s.line('fl', bar(13), KIS_2[:KIS_2.index('Eb5:4') + 5], .5)
    s.line(['vln1', 'vln1+12'], bar(17), KIS_2[KIS_2.index('F5:2 A5'):], .82, legato=1.05)
    s.line('hrn', bar(17), 'D4:4 Eb4:4 D4:4 D4:4', .55)
    s.roll(bar(15), 8, m('D2'), .2, .75)
    s.line('solo', bar(21), 'D5:3 Eb5:1 F5:4 A4:8', .42)
    s.gam('gong', bar(24), m('D1'), .85)
    return s, -20.0, True


# ---------------------------------------------------------------- 6. Kemenangan (victory)
def menang():
    s = Score(96, 12)
    s.roll(0, 6, m('G2'), .3, 1.0)
    for k in range(12): s.hit('snare', 2 + k * .333, .45 + .04 * k)
    s.swell_into('swell', bar(3), .9)
    fan = 'C5:1 E5:.5 G5:.5 C6:2 B5:1 A5:1 G5:2 E5:1 G5:1 C6:4 D6:1 C6:.5 B5:.5 A5:2 G5:2 C6:4'
    fan_ch = ['C', 'F', 'C', 'G', 'C', 'C']
    for i, sym in enumerate(['C', 'F', 'C', 'G']):
        b = bar(3 + i)
        strings(s, b, 4, sym, .9); brass(s, b, 4, sym, .85, tpt=False); winds(s, b, 4, sym, .7)
        s.note('timp', b, 1, bass_of(sym, 40, 52), .95); s.hit('bd', b, .8)
    s.line(['tpt', 'tpt+-12', 'vln1'], bar(3), fan, 1.0, legato=1.0)
    s.hit('crash', bar(3), 1.0); s.gam('gong', bar(3), m('C1'), .9)
    for k in range(16): s.note('vln1', bar(4) + 2 + k * .125, .125, m('C5') + [0, 2, 4, 5, 7, 9, 11, 12][k % 8] + 12 * (k // 8), .7, jitter=.003)
    theme = 'C5:2 E5:1 G5:1 A5:3 G5:1 F5:2 E5:2 G5:4 C6:8'
    for i, sym in enumerate(['C', 'F', 'Dm', 'G', 'C', 'C']):
        b = bar(7 + i)
        strings(s, b, 4, sym, .95); brass(s, b, 4, sym, .95); winds(s, b, 4, sym, .75)
        s.note('timp', b, 1, bass_of(sym, 40, 52), 1.0)
    s.line(['hrn+-12', 'tpt', 'vln1', 'fl+12'], bar(7), theme, 1.0)
    s.hit('crash', bar(7), 1.0); s.hit('crash', bar(11), 1.0); s.hit('tamtam', bar(11), .9); s.gam('gong', bar(11), m('C1'), 1.0)
    s.roll(bar(10), 8, m('C2'), .5, 1.0)
    harp_gliss(s, bar(11), 'C', 1.5)
    return s, -16.0, False


# ---------------------------------------------------------------- 7. Gugur (defeat)
def gugur():
    s = Score(54, 10)
    s.hit('tamtam', 0, .45); s.gam('gong', 0, m('E1'), .85)
    chords = ['Em', 'C', 'Am', 'B', 'Em', 'Am', 'C', 'B', 'Em', 'Em']
    for i, sym in enumerate(chords):
        b = bar(1 + i)
        strings(s, b, 4, sym, .45 + (.12 if 3 <= i <= 6 else 0), top=i >= 2)
        if 2 <= i <= 7: s.chord('hrn', b, 4, sym, *R['hrn'], 3, .4); s.chord('tbn', b, 4, sym, *R['tbn'], 3, .35)
    s.line('ob', bar(2), 'B4:2 C5:1 B4:1 G4:4 F#4:2 E4:2 F#4:4 G4:2 F#4:1 E4:1 E4:4', .55)
    s.line(['vln1', 'vln1+12'], bar(6), 'C5:2 B4:1 A4:1 G4:4 F#4:4 E4:8', .62, legato=1.05)
    s.roll(bar(8), 6, m('E2'), .15, .45)
    s.gam('gong', bar(9), m('E1'), .8); s.hit('tamtam', bar(9), .3)
    return s, -19.0, False


PIECES = {'wilwatikta': wilwatikta, 'desa': desa, 'brantas': brantas, 'perang': perang, 'kisah': kisah, 'menang': menang, 'gugur': gugur}

if __name__ == '__main__':
    for name in sys.argv[1:] or list(PIECES):
        t0 = time.time()
        s, loud, loops = PIECES[name]()
        x = s.render()
        x = x[:int((s.end + s.tail) * SR)]
        x = fade(master(x, loud), 0.0, 3.5 if loops else 3.0)
        write_mp3(x, f'{OUT}/{name}.mp3', 160)
        print(f'{name}: {len(x) / SR:.1f}s peak {np.abs(x).max():.2f} rms {20 * np.log10(np.sqrt((x ** 2).mean())):.1f} dB in {time.time() - t0:.0f}s', flush=True)
