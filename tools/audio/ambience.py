"""Ambience beds and sound effects for Stronghold: Nusantara, from CC0 recordings (OpenGameArt) and synthesis.
Run: python3 ambience.py   Writes out/amb/*.mp3 and out/sfx/*.mp3"""
import os, subprocess, glob
import numpy as np
from scipy import signal
from sampler import write_mp3, Gamelan, hz, impulse

SR = 44100
HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.environ.get('OGA', os.path.join(HERE, 'oga'))
OUT = os.path.join(HERE, 'out')
os.makedirs(OUT + '/amb', exist_ok=True)
os.makedirs(OUT + '/sfx', exist_ok=True)
rng = np.random.default_rng(7)


def load(path, start=0.0, length=None, mono=False):
    """Decode any file to float32 stereo (or mono) at 44.1 kHz with ffmpeg."""
    cmd = ['ffmpeg', '-loglevel', 'error', '-ss', str(start)] + (['-t', str(length)] if length else []) + ['-i', path, '-ac', '1' if mono else '2', '-ar', str(SR), '-f', 'f32le', '-']
    raw = subprocess.run(cmd, capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).copy()
    return x if mono else x.reshape(-1, 2)


def stereo(x):
    return np.stack([x, x], 1) if x.ndim == 1 else x


def rms(x):
    return float(np.sqrt(np.mean(x ** 2)) + 1e-9)


def level(x, db):
    """Scale to an RMS level in dBFS."""
    return x * (10 ** (db / 20) / rms(x))


def loop(x, length, fade=3.0):
    """A seamless loop of `length` seconds: the tail beyond it is crossfaded into the head."""
    n, f = int(length * SR), int(fade * SR)
    x = x[:n + f].copy()
    if len(x) < n + f:
        raise ValueError('source too short for loop')
    ramp = np.sin(np.linspace(0, np.pi / 2, f)) ** 2
    ramp = ramp[:, None] if x.ndim == 2 else ramp
    head = x[:f] * ramp + x[n:n + f] * (1 - ramp)
    return np.concatenate([head, x[f:n]])


def lowpass(x, hz_, order=2):
    b, a = signal.butter(order, hz_ / (SR / 2))
    return signal.lfilter(b, a, x, axis=0)


def highpass(x, hz_, order=2):
    b, a = signal.butter(order, hz_ / (SR / 2), 'high')
    return signal.lfilter(b, a, x, axis=0)


def scatter(bed, clips, count, gains=(.5, 1.0), pan=.6):
    """Place one-shots at random times (wrapping round the loop) with random pan and gain."""
    n = len(bed)
    for _ in range(count):
        c = stereo(clips[rng.integers(len(clips))]) * rng.uniform(*gains)
        p = rng.uniform(-pan, pan)
        c = c * np.array([np.sqrt((1 - p) / 2), np.sqrt((1 + p) / 2)]) * np.sqrt(2)
        at = rng.integers(n)
        end = min(n, at + len(c))
        bed[at:end] += c[:end - at]
        if at + len(c) > n:
            bed[:at + len(c) - n] += c[end - at:]
    return bed


def onsets(x, thresh_db=-30, min_gap=.12, pre=.01, max_len=1.2):
    """Cut a recording of separate hits into clips."""
    m = np.abs(x if x.ndim == 1 else x.mean(1))
    env = np.convolve(m, np.ones(256) / 256, 'same')
    th = 10 ** (thresh_db / 20) * env.max()
    out, i, n = [], 0, len(env)
    while i < n:
        if env[i] > th:
            s = max(0, i - int(pre * SR))
            j = i
            quiet = 0
            while j < n and j - s < max_len * SR:
                quiet = quiet + 1 if env[j] < th * .5 else 0
                if quiet > min_gap * SR: break
                j += 1
            clip = x[s:j]
            fade = min(len(clip) // 4, int(.04 * SR))
            if fade > 0:
                w = np.linspace(1, 0, fade)
                clip = clip.copy(); clip[-fade:] *= w[:, None] if clip.ndim == 2 else w
            if len(clip) > .03 * SR: out.append(clip)
            i = j + 1
        else:
            i += 1
    return out


def master(x, peak=.89):
    return x * (peak / max(1e-6, np.abs(x).max()))


def save(x, name, kind='amb', kbps=96):
    x = np.clip(x, -1, 1).astype(np.float32)
    write_mp3(x if x.ndim == 2 else np.stack([x, x], 1), f"{OUT}/{kind}/{name}.mp3", kbps)
    print(f'{kind}/{name}: {len(x) / SR:.1f}s rms {20 * np.log10(rms(x)):.1f} dB', flush=True)


# ---------------------------------------------------------------- synthesis helpers for creatures and wood
def tokek(n_calls=5):
    """The tokay gecko: a rising croak, then a run of 'to-kek' calls."""
    out = []
    for k in range(n_calls):
        t = np.arange(int(.32 * SR)) / SR
        f0 = 420 + 40 * np.sin(np.pi * t / .32)
        ph = 2 * np.pi * np.cumsum(f0) / SR
        buzz = signal.sawtooth(ph * .25) * .3 + np.sin(ph) * .5 + np.sin(2 * ph) * .3
        env = np.minimum(1, t / .02) * np.exp(-((t - .06) / .09) ** 2) + .8 * np.exp(-((t - .2) / .06) ** 2)
        call = buzz * env * (1 - k * .08)
        out.append(call)
        out.append(np.zeros(int(.48 * SR)))
    x = np.concatenate(out)
    b, a = signal.butter(2, [300 / (SR / 2), 2400 / (SR / 2)], 'band')
    return signal.lfilter(b, a, x)


def frog(f=520):
    t = np.arange(int(.18 * SR)) / SR
    am = (np.sin(2 * np.pi * 38 * t) > 0).astype(float)
    x = np.sin(2 * np.pi * f * t + 3 * np.sin(2 * np.pi * 38 * t)) * am * np.exp(-t * 8)
    return lowpass(x, 2500)


def knock(f=540):
    """One stroke on a bamboo kentongan."""
    t = np.arange(int(.35 * SR)) / SR
    x = (np.sin(2 * np.pi * f * t) * .6 + np.sin(2 * np.pi * f * 2.35 * t) * .25 + rng.normal(0, 1, len(t)) * .15 * np.exp(-t * 90)) * np.exp(-t * 26)
    return x


# ---------------------------------------------------------------- beds
def beds():
    # Day: dawn birds in a garden, the park birds after them for variety.
    morning = load(f'{RAW}/amb_morning.wav')
    park = load(f'{RAW}/park_ambience_birds.wav', 40, 110)
    day = np.concatenate([park[:int(60 * SR)], level(morning, rms(park[:int(60 * SR)]) and 20 * np.log10(rms(park))), park[int(60 * SR):]])
    day = level(highpass(loop(day, 120, 4), 120), -26)
    save(day, 'siang')

    # Night: crickets, frogs in the paddies, now and then a tokek.
    cr = load(f'{RAW}/crickets-oneloop.mp3')
    cr = np.concatenate([cr, cr[::-1], cr])  # the reversed copy hides the repeat; crickets are symmetric
    night = level(loop(cr, 60, 2), -27)
    frogs = [frog(f) for f in (480, 520, 560, 610, 700)]
    night = scatter(night, [level(f_, -30) for f_ in frogs], 70, (.3, 1), .8)
    night = scatter(night, [level(tokek(n), -24) for n in (4, 5, 6)], 2, (.7, 1), .7)
    save(night, 'malam')

    # Wind over open ground, for the high view.
    wind = load(f'{RAW}/park_ambience_wind.wav', 10, 70)
    save(level(loop(wind, 60, 4), -28), 'angin')

    # Running water near a river.
    river = load(f'{RAW}/park_ambience_river.wav', 20, 70)
    save(level(loop(river, 60, 4), -24), 'sungai')

    # Surf on a beach: a low wash under breaking waves.
    waves = [load(f) for f in sorted(glob.glob(f'{RAW}/wave_0*_cc0-18363*.flac'))]
    wash = lowpass(rng.normal(0, 1, (int(46 * SR), 2)), 500) * .5
    slow = .6 + .4 * np.sin(2 * np.pi * np.arange(len(wash)) / SR / 7.5)
    sea = level(wash * slow[:, None], -34)
    t = 0.0
    while t < 42:
        w = waves[rng.integers(len(waves))] * rng.uniform(.6, 1)
        at = int(t * SR)
        sea[at:at + len(w)] += level(w, -24)[:len(sea) - at]
        t += rng.uniform(3.2, 5.5)
    save(level(loop(sea, 42, 3), -25), 'laut')

    # Rain: steady, with thunder from the long recording.
    rain = load(f'{RAW}/amb_rain_loop_1.wav')
    rain = loop(rain, 60, 4)
    storm = load(f'{RAW}/rain-thunder.ogg')
    rain = level(rain, -22)
    rain[int(20 * SR):int(20 * SR) + len(storm)] += level(storm, -24)[:int(40 * SR)]
    save(level(rain, -21), 'hujan')

    # Village bustle: the crowd recording, pushed back and softened, with work sounds around it.
    crowd = load(f'{RAW}/crowd_shouting_0.ogg')
    crowd = np.concatenate([crowd, crowd[int(5 * SR):]])
    bustle = level(lowpass(loop(crowd, 45, 3), 2600), -30)
    chop = onsets(load(f'{RAW}/chopper_0.mp3', mono=True), -26)
    wood = [load(f, mono=True) for f in sorted(glob.glob(f'{RAW}/rpg/wood_0*.ogg'))]
    metal = [load(f, mono=True) for f in sorted(glob.glob(f'{RAW}/rpg/metal_0*.ogg'))]
    bustle = scatter(bustle, [level(lowpass(c, 3000), -38) for c in chop + wood], 26, (.4, 1), .9)
    bustle = scatter(bustle, [level(lowpass(c, 3500), -42) for c in metal], 10, (.4, 1), .9)
    save(bustle, 'warga')

    # Battle: shouting, clashing blades, cries, all at some distance.
    roar = level(lowpass(loop(np.concatenate([crowd, crowd[::-1]]), 50, 3), 3800), -24)
    clash = [load(f, mono=True) for f in sorted(glob.glob(f'{RAW}/swa/*.ogg'))]
    swing = [load(f, mono=True) for f in sorted(glob.glob(f'{RAW}/swb/*/*.ogg'))]
    grunts = onsets(load(f'{RAW}/sls.mp3', mono=True), -28)
    impacts = onsets(load(f'{RAW}/medieval-weapons-impacts.ogg', 0, 60, mono=True), -24)
    roar = scatter(roar, [level(c, -28) for c in clash], 140, (.25, 1), .9)
    roar = scatter(roar, [level(c, -32) for c in swing], 60, (.25, .9), .9)
    roar = scatter(roar, [level(c, -30) for c in impacts[:30]], 50, (.3, .9), .9)
    roar = scatter(roar, [level(c, -30) for c in grunts], 30, (.3, .9), .8)
    save(level(roar, -20), 'perang')
    return dict(clash=clash, swing=swing, grunts=grunts, impacts=impacts, chop=chop, wood=wood, metal=metal, crowd=crowd)


# ---------------------------------------------------------------- one-shots
def one(x, name, db=-14, fade=.02):
    x = x if x.ndim == 1 else x.mean(1)
    f = int(fade * SR)
    if len(x) > 2 * f:
        x = x.copy(); x[-f:] *= np.linspace(1, 0, f)
    x = x / max(1e-6, np.abs(x).max()) * .89
    write_mp3(np.stack([x, x], 1).astype(np.float32), f'{OUT}/sfx/{name}.mp3', 80)


def sfx(src):
    def pick(clips, k, longest=False):
        order = sorted(range(len(clips)), key=lambda i: -len(clips[i])) if longest else range(len(clips))
        return [clips[i] for i in list(order)[:k]]
    for i, c in enumerate(pick(src['clash'], 4)): one(c, f'clash{i + 1}')
    for i, c in enumerate(pick(src['swing'], 3)): one(c, f'swing{i + 1}')
    for i, c in enumerate(pick(src['chop'], 3)): one(c, f'chop{i + 1}')
    for i, c in enumerate(pick(src['grunts'], 4)): one(c, f'cry{i + 1}')
    for i, c in enumerate(src['metal'][:2]): one(c, f'anvil{i + 1}')
    coins = [load(f, mono=True) for f in sorted(glob.glob(f'{RAW}/rpg/item_coins_0*.ogg'))]
    one(coins[0], 'coin')
    stones = [load(f, mono=True) for f in sorted(glob.glob(f'{RAW}/rpg/stones_0*.ogg'))]
    one(stones[0], 'stone')
    one(np.concatenate([stones[1], stones[2] * .8]), 'collapse')
    one(src['wood'][0], 'place')
    one(load(f'{RAW}/rpg/item_wood_01.ogg', mono=True), 'wood')
    one(load(f'{RAW}/Trot.ogg', 0, 3.2, mono=True), 'horse')
    one(load(f'{RAW}/fire-1.wav', mono=True), 'fire')
    one(lowpass(src['crowd'][int(2 * SR):int(6.5 * SR)].mean(1), 4000), 'cheer')
    # Kentongan: the village alarm, a quickening run of strokes.
    k = np.zeros(int(1.9 * SR))
    for at in (0, .22, .42, .6, .76, .9, 1.03, 1.15, 1.26):
        s = knock(540 + rng.normal(0, 6)); i = int(at * SR); k[i:i + len(s)] += s[:len(k) - i]
    one(k, 'kentongan')
    # The conch (sangkakala) that calls the army out: a breathy, wavering horn.
    t = np.arange(int(2.6 * SR)) / SR
    f0 = 233 * (1 + .012 * np.sin(2 * np.pi * 5.2 * t)) * (1 + .03 * np.minimum(1, t / .25))
    ph = 2 * np.pi * np.cumsum(f0) / SR
    tone = sum(np.sin(ph * h) / h ** 1.2 for h in range(1, 9)) + rng.normal(0, 1, len(t)) * .08
    env = np.minimum(1, t / .2) * np.minimum(1, (2.6 - t) / .6)
    conch = lowpass(tone * env, 2200)
    ir = impulse()[:, 0][:int(1.6 * SR)] * .2
    conch = np.convolve(conch, ir)[:int(3.4 * SR)] + np.pad(conch, (0, int(.8 * SR)))[:int(3.4 * SR)]
    one(conch, 'sangkakala')
    # Gong ageng and a chime of bonang, from the same modal models as the score.
    g = Gamelan()
    one(np.asarray(g.gong(hz(40), .9, 0))[:int(5 * SR)], 'gong', fade=.5)
    b = np.zeros(int(2.2 * SR))
    for at, n in ((0, 72), (.16, 75), (.32, 79), (.48, 84)):
        s = np.asarray(g.bonang(hz(n), .8, 0)); s = s if s.ndim == 1 else s.mean(1); i = int(at * SR); b[i:i + len(s)] += s[:len(b) - i]
    one(b, 'chime', fade=.3)
    # Tokek and an arrow, synthesised.
    one(tokek(5), 'tokek')
    t = np.arange(int(.35 * SR)) / SR
    whoosh = highpass(rng.normal(0, 1, len(t)), 900) * np.exp(-((t - .12) / .07) ** 2)
    one(whoosh, 'arrow')
    print('sfx done', len(os.listdir(OUT + '/sfx')))


if __name__ == '__main__':
    src = beds()
    sfx(src)
