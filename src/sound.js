// ---------- Sound: orchestral music, ambience beds and recorded effects, with synthesised stand-ins.
// Music and ambience stream from <audio> elements; each pair of elements crossfades, so loops never click.
// Everything is routed through Web Audio gain nodes (the only volume control iOS honours).
const Sound = (() => {
  const RATE = 22050, noise = () => Math.random() * 2 - 1, sine = (f, t) => Math.sin(Math.PI * 2 * f * t), decay = (t, k) => Math.exp(-t * k);
  const tone = (f, t) => t < 0 ? 0 : (sine(f, t) + sine(f * 2.76, t) * .3 * decay(t, 12)) * .22 * decay(t, 5);
  /** Synthesised effects: used until the recordings arrive, or if they cannot be fetched. */
  const WAVES = {
    place: [.16, t => (sine(150 - 400 * t, t) * .8 + noise() * .25) * decay(t, 28)],
    remove: [.22, t => (noise() * .5 + sine(90, t) * .5) * decay(t, 18)],
    arrow: [.1, t => (noise() * .4 + sine(900 - 4000 * t, t) * .2) * decay(t, 45)],
    cannon: [.8, t => (sine(62, t) * .9 + noise() * .5 * decay(t, 9)) * decay(t, 5)],
    collapse: [.55, t => (noise() * .7 + sine(70, t) * .4) * decay(t, 8) * (.6 + .4 * sine(17, t))],
    gong: [3, t => (sine(82, t) + sine(84.5, t) * .8 + sine(139, t) * .5 * decay(t, 1.4) + sine(221, t) * .25 * decay(t, 2.5)) * .35 * decay(t, 1.1)],
    knock: [1.5, t => [0, .2, .4, .6, .75, .9, 1.05].reduce((sum, at) => sum + (t < at ? 0 : (sine(540, t - at) * .5 + sine(1270, t - at) * .25 + noise() * .12) * decay(t - at, 34)), 0)],
    clash: [.14, t => (sine(1900, t) * .3 + sine(2730, t) * .25 + noise() * .2) * decay(t, 32)],
    chime: [1.5, t => tone(523, t) + tone(622, t - .16) + tone(784, t - .32) + tone(1046, t - .48)]
  };
  /** Recorded effects: each name picks one of its takes at random. */
  const TAKES = {
    place: ['place', 'wood'], remove: ['stone'], arrow: ['arrow'], collapse: ['collapse'], gong: ['gong'], knock: ['kentongan'],
    clash: ['clash1', 'clash2', 'clash3', 'clash4'], chime: ['chime'], coin: ['coin'], horse: ['horse'], cheer: ['cheer'],
    cry: ['cry1', 'cry2', 'cry3', 'cry4'], chop: ['chop1', 'chop2', 'chop3'], anvil: ['anvil1', 'anvil2'], swing: ['swing1', 'swing2', 'swing3'],
    fire: ['fire'], tokek: ['tokek'], horn: ['sangkakala']
  };
  /** Music: the playlist of each mood. */
  const MOODS = { title: ['wilwatikta'], peace: ['desa', 'brantas', 'desa', 'wilwatikta'], battle: ['perang'], story: ['kisah'] };
  const BEDS = ['siang', 'malam', 'angin', 'sungai', 'laut', 'hujan', 'warga', 'perang'];
  const FADE = 2.6;

  let context = null, master = null;
  const bus = {}, volume = { master: .9, music: .7, ambience: .75, effects: .85, voice: .9 }, buffers = {}, files = {}, last = {};
  /** Recorded advisor lines: the ids listed in audio/voice/voices.json, each fetched the first time it is wanted. */
  let voices = null, speaking = null;
  /** Where the camera looks, for sounds placed on the map: x, y on the ground, yaw in degrees, size (zoom). */
  const ear = { x: 0, y: 0, yaw: 0, size: 12 };
  const lines = {}, said = {};
  let mood = null, wanted = null, stinging = false, track = 0, music = null;
  const beds = {};

  /** Two elements that take turns, crossfading at the seams. */
  class Deck {
    constructor(out, loop = true) { this.out = out; this.loop = loop; this.players = [0, 1].map(() => this.player()); this.on = 0; this.src = ''; this.level = 0; }
    player() {
      const el = new Audio(); el.preload = 'auto'; el.crossOrigin = 'anonymous';
      const gain = context.createGain(); gain.gain.value = 0;
      try { context.createMediaElementSource(el).connect(gain); } catch { /* an element can only be connected once */ }
      gain.connect(this.out);
      el.addEventListener('timeupdate', () => this.watch(el));
      el.addEventListener('error', () => { el.dataset.failed = '1'; });
      return { el, gain };
    }
    /** Starts `src` on the idle player and fades the other one out. */
    play(src, level = 1, fade = FADE) {
      const now = context.currentTime, next = this.players[1 - this.on], old = this.players[this.on];
      old.gain.gain.cancelScheduledValues(now); old.gain.gain.setValueAtTime(old.gain.gain.value, now); old.gain.gain.linearRampToValueAtTime(0, now + fade);
      setTimeout(() => { if (old !== this.players[this.on]) old.el.pause(); }, fade * 1000 + 100);
      this.on = 1 - this.on; this.src = src; this.level = level;
      if (!src) return;
      if (!next.el.src.endsWith(src)) next.el.src = src;
      next.el.currentTime = 0;
      next.gain.gain.cancelScheduledValues(now); next.gain.gain.setValueAtTime(0, now); next.gain.gain.linearRampToValueAtTime(level, now + fade);
      next.el.play().catch(() => {});
    }
    /** Near the end of a looping file, the other player takes over. */
    watch(el) {
      const p = this.players[this.on];
      if (p.el !== el || !this.src || !el.duration || el.duration - el.currentTime > FADE + .4) return;
      if (this.loop) this.play(this.next ? this.next() : this.src, this.level);
      else if (el.duration - el.currentTime < .3) this.done?.();
    }
    /** Changes the level of what is playing, gently. */
    set(level, seconds = 1.2) {
      if (Math.abs(level - this.level) < .005) return;
      this.level = level;
      const g = this.players[this.on].gain.gain, now = context.currentTime;
      g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.setTargetAtTime(level, now, seconds / 3);
      const el = this.players[this.on].el;
      if (level > .001 && el.paused && this.src) el.play().catch(() => {});
    }
    stop(fade = FADE) { this.play('', 0, fade); }
  }

  const url = (kind, name) => `${Sound.base}${kind}/${name}.mp3`;
  function load(name) {
    if (files[name] !== undefined) return;
    files[name] = null;
    fetch(url('sfx', name)).then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status)).then(b => context.decodeAudioData(b)).then(b => { files[name] = b; }).catch(() => { files[name] = false; });
  }
  function synth(name) {
    if (!buffers[name]) {
      const [seconds, wave] = WAVES[name], b = buffers[name] = context.createBuffer(1, seconds * RATE, RATE), d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = clamp(wave(i / RATE) * Math.min(1, (seconds - i / RATE) * 100), -1, 1);
    }
    return buffers[name];
  }
  function apply() {
    if (!context) return;
    const now = context.currentTime;
    master.gain.setTargetAtTime(Sound.muted ? 0 : volume.master, now, .05);
    bus.music.gain.setTargetAtTime(volume.music, now, .05);
    bus.ambience.gain.setTargetAtTime(volume.ambience, now, .05);
    bus.effects.gain.setTargetAtTime(volume.effects, now, .05);
    bus.voice.gain.setTargetAtTime(volume.voice, now, .05);
  }
  /** Music steps back while someone speaks. */
  function duck(on) {
    if (!context) return;
    const now = context.currentTime;
    bus.music.gain.cancelScheduledValues(now);
    bus.music.gain.setTargetAtTime(volume.music * (on ? .45 : 1), now, on ? .12 : .6);
  }

  return {
    muted: false,
    /** Where the recordings live, relative to the page. */
    base: 'audio/',
    /** Browsers only allow sound after the player has clicked or pressed something. */
    unlock() {
      if (context) { if (context.state === 'suspended') context.resume().catch(() => {}); return; }
      try { context = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; /* the game works without sound */ }
      master = context.createGain(); master.connect(context.destination);
      for (const k of ['music', 'ambience', 'effects', 'voice']) { bus[k] = context.createGain(); bus[k].connect(master); }
      apply();
      // Which advisor lines have been recorded; with no list (or an empty one) the game stays silent and shows the text.
      fetch(this.base + 'voice/voices.json').then(r => (r.ok ? r.json() : null)).then(j => { voices = new Set(Array.isArray(j?.lines) ? j.lines.filter(id => typeof id === 'string') : []); }).catch(() => { voices = new Set(); });
      // A hidden tab goes quiet, and picks up where it was when it comes back.
      document.addEventListener('visibilitychange', () => { if (document.hidden) context.suspend().catch(() => {}); else context.resume().catch(() => {}); });
      for (const takes of Object.values(TAKES)) for (const t of takes) load(t);
      music = new Deck(bus.music);
      music.next = () => { const list = MOODS[mood]; track = (track + 1) % list.length; return url('music', list[track]); };
      for (const b of BEDS) beds[b] = null;
      if (wanted) this.music(wanted);
    },
    get ready() { return !!context && context.state === 'running'; },
    /**
     * Speaks a recorded line (audio/voice/<id>.mp3) if it has been recorded; returns whether it will be heard.
     * One voice at a time; the same line is not repeated within `gap` seconds.
     */
    voice(id, gap = 90) {
      if (this.muted || !context || context.state !== 'running' || !voices?.has(id)) return false;
      const now = context.currentTime;
      if (speaking || now - (said[id] ?? -1e9) < gap) return false;
      said[id] = now;
      const start = buffer => {
        if (!buffer || speaking) return;
        const source = context.createBufferSource();
        source.buffer = buffer; source.connect(bus.voice);
        speaking = source; duck(true);
        source.onended = () => { if (speaking === source) { speaking = null; duck(false); } };
        source.start();
      };
      if (lines[id]) start(lines[id]);
      else if (lines[id] !== false) fetch(url('voice', id)).then(r => (r.ok ? r.arrayBuffer() : Promise.reject(r.status))).then(b => context.decodeAudioData(b)).then(b => { lines[id] = b; start(b); }).catch(() => { lines[id] = false; });
      return true;
    },
    /** Stops a line that is being spoken (when its text is dismissed). */
    hush() { if (speaking) { try { speaking.stop(); } catch {} speaking = null; duck(false); } },
    /** For checks: the recorded lines the game knows about. */
    get voices() { return voices ? [...voices] : null; },
    /** Volume of one bus (master, music, ambience, effects, voice), 0 to 1. */
    volume(kind, value) { if (value === undefined) return volume[kind]; volume[kind] = clamp(value, 0, 1); apply(); },
    setMuted(value) { this.muted = value; apply(); },
    /** Moves the listener with the camera. */
    listen(x, y, yaw, size) { Object.assign(ear, { x, y, yaw, size }); },
    /** at: [x, y] on the map makes the sound come from there: panned left or right, and quieter the further it is. */
    play(name, level = .6, at = null) {
      if (this.muted || !context || context.state !== 'running') return;
      const now = context.currentTime;
      // A crowd of identical sounds at once only adds loudness, so they are thinned out.
      if (now - (last[name] ?? -1) < .06) return;
      last[name] = now;
      const takes = (TAKES[name] || []).map(t => files[t]).filter(Boolean);
      const buffer = takes.length ? takes[Math.floor(Math.random() * takes.length)] : WAVES[name] ? synth(name) : null;
      if (!buffer) return;
      const source = context.createBufferSource(), gain = context.createGain();
      source.buffer = buffer; gain.gain.value = level * (takes.length ? .8 : 1);
      let out = gain;
      if (at) {
        const dx = at[0] - ear.x, dy = at[1] - ear.y, a = ear.yaw * Math.PI / 180, right = dx * Math.cos(a) - dy * Math.sin(a);
        const far = Math.hypot(dx, dy) / Math.max(4, ear.size * 1.5);
        if (far > 1.6) return;
        gain.gain.value *= clamp(1.3 - far, .12, 1);
        if (context.createStereoPanner) { const pan = context.createStereoPanner(); pan.pan.value = clamp(right / Math.max(4, ear.size * 1.2), -.85, .85); gain.connect(pan); out = pan; }
      }
      // Recordings vary a little in pitch, so repeats do not sound mechanical.
      if (takes.length) source.playbackRate.value = .94 + Math.random() * .12;
      source.connect(gain); out.connect(bus.effects);
      source.start();
    },
    /** Switches the music to a mood: title, peace, battle or story. A sting that is playing finishes first. */
    music(name) {
      wanted = name;
      if (name === mood || !context || !music || stinging) return;
      mood = name;
      const list = MOODS[name];
      if (!list) { music.stop(); return; }
      track = 0;
      music.play(url('music', list[0]), 1);
    },
    /** A short piece played once (menang, gugur); the mood music returns after it. */
    sting(name) {
      if (!context || !music) return;
      stinging = true; mood = null;
      music.loop = false;
      const done = music.done = () => { if (music.done !== done) return; music.done = null; music.loop = true; stinging = false; this.music(wanted); };
      music.play(url('music', name), 1, 1.2);
      // If the file never plays to its end (not fetched, or the tab sleeps), the mood music still returns.
      setTimeout(done, 45000);
    },
    get mood() { return mood; },
    /** For checks: what is audible now (file names of playing elements). */
    playing() {
      const decks = [music, ...Object.values(beds)].filter(Boolean);
      return decks.flatMap(d => d.players.filter(p => !p.el.paused && p.gain.gain.value > .001).map(p => p.el.src.split('/').pop()));
    },
    /** Sets the level of each ambience bed (0 to 1); beds left out fade away. */
    ambience(levels) {
      if (!context || context.state !== 'running') return;
      for (const b of BEDS) {
        const want = clamp(levels[b] || 0, 0, 1);
        if (!beds[b]) { if (want < .02) continue; beds[b] = new Deck(bus.ambience); beds[b].play(url('amb', b), 0, .1); }
        beds[b].set(want);
      }
    }
  };
})();
