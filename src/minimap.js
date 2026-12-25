// ---------- The small round map. Turns with the camera, so up is always up on the screen.
class MiniMap {
  constructor(canvas) {
    this.canvas = canvas; this.ctx = canvas.getContext('2d'); this.clock = 0;
    this.base = document.createElement('canvas');
  }
  /** Terrain and buildings, one pixel per cell. Redrawn only when something was built or lost. */
  paint(map) { MiniMap.image(map, this.base); }
  /** Terrain and buildings, one pixel per cell, into the given canvas. */
  static image(map, base) {
    const n = map.size, c = base.getContext('2d'), image = (base.width = base.height = n, c.createImageData(n, n));
    const hex = name => PALETTE[name];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const t = map.at(x, y), s = map.structure(x, y);
      const e = map.elev?.[y * n + x] || 0;
      let color = t === RIVER ? hex('Water') : t === FORD ? hex('Shallows') : t === PADDY ? hex('PaddyGreen') : t === ROCK ? hex('Rock') : t === SEA ? hex('SeaDeep') : t === SAND ? hex('Sand')
        : t === MARSH ? hex('Marsh') : t === ORE ? hex('Ore') : t === PEAK ? (map.shade[y * n + x] === 3 ? hex('Lava') : e < 1.7 ? hex('GrassAsh') : e < 3.6 ? hex('Rock') : hex('RockLight'))
        : map.tree(x, y) ? (map.tree(x, y) === 3 ? hex('Pine') : hex('Leaf')) : t === DRY ? hex('DryA') : hex('GrassA');
      // A rival's buildings in its lord's colours: the keraton and towers in the first, the rest in the second.
      const lord = s?.owner?.lord;
      if (lord) color = s.kind === 'keraton' || s.def.weapon || s.kind === 'gate' ? hex(`Lord_${lord}_0`) : s.def.village ? hex(`Lord_${lord}_1`) : (hex(`Lord_${lord}_0`) >> 1 & 0x7f7f7f) + 0x202020;
      else if (s) color = s.kind === 'keraton' ? hex('Gold') : s.kind === 'moat' ? hex('MoatWater') : s.kind === 'gate' || s.kind === 'bridge' ? hex('WoodDark') : s.def.weapon ? 0x5e1d12 : s.kind === 'palisade' || s.kind === 'trap' ? hex('BambooDark') : s.def.village ? hex('ClothPale') : hex('BrickDark');
      const i = (y * n + x) * 4;
      image.data.set([color >> 16, color >> 8 & 255, color & 255, 255], i);
    }
    c.putImageData(image, 0, 0);
  }
  /** A still picture of a whole map, turned like the camera's opening view: for choosing a world. */
  /** homes: [x, y, [colour, colour]] for each rival kingdom, marked with its banner colours. */
  static preview(map, canvas, homes = []) {
    const base = document.createElement('canvas'), ctx = canvas.getContext('2d'), half = canvas.width / 2, scale = half / (map.size * .71), a = 315 * RAD, cos = Math.cos(a) * scale, sin = Math.sin(a) * scale, mid = map.size / 2;
    MiniMap.image(map, base);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#24170e'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(cos, -sin, -sin, -cos, half, half); ctx.imageSmoothingEnabled = false; ctx.drawImage(base, -mid, -mid);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.beginPath(); ctx.arc(half, half, canvas.width * .025, 0, 7); ctx.fillStyle = '#e3b341'; ctx.strokeStyle = '#3a2210'; ctx.lineWidth = 2; ctx.fill(); ctx.stroke();
    for (const [x, y, [a, b]] of homes) {
      const px = half + (x - mid) * cos - (y - mid) * sin, py = half - (x - mid) * sin - (y - mid) * cos, r = canvas.width * .045;
      ctx.beginPath(); ctx.arc(px, py, r, Math.PI, 0); ctx.fillStyle = a; ctx.fill();
      ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI); ctx.fillStyle = b; ctx.fill();
      ctx.beginPath(); ctx.arc(px, py, r, 0, 7); ctx.strokeStyle = '#24170e'; ctx.lineWidth = 2.5; ctx.stroke();
    }
  }
  draw(view, session, night, dt) {
    if ((this.clock -= dt) > 0 && this.session === session) return;
    this.clock = .08; this.session = session;
    const { map, siege, army, village } = session, { ctx, canvas } = this, ratio = Math.min(devicePixelRatio || 1, 2), size = canvas.clientWidth;
    if (!size) return;
    if (canvas.width !== Math.round(size * ratio)) canvas.width = canvas.height = Math.round(size * ratio);
    if (view.miniDirty) { view.miniDirty = false; this.paint(map); }
    const half = canvas.width / 2, scale = this.scale = half / (map.size * .71), a = view.yaw * RAD, cos = Math.cos(a) * scale, sin = Math.sin(a) * scale, mid = map.size / 2;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = night ? '#16202f' : '#4c6b34'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    const place = () => ctx.setTransform(cos, -sin, -sin, -cos, half, half);
    place();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.base, -mid, -mid);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (night) { ctx.fillStyle = 'rgb(14 20 44/.42)'; ctx.fillRect(0, 0, canvas.width, canvas.height); }
    const at = (x, y) => [half + (x - mid) * cos - (y - mid) * sin, half - (x - mid) * sin - (y - mid) * cos];
    const dots = (list, r, color, rim) => {
      ctx.beginPath();
      for (const u of list) { if (u.hidden || u.act === 'guard' || u.act === 'home') continue; const [x, y] = at(u.x, u.y); ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, 7); }
      if (rim) { ctx.strokeStyle = rim; ctx.lineWidth = 1.6 * ratio; ctx.stroke(); }
      ctx.fillStyle = color; ctx.fill();
    };
    dots(village.people, 1.2 * ratio, '#fff');
    dots(army.soldiers, 2.1 * ratio, TEAM.dotMine, TEAM.rimMine);
    dots(siege.attackers.filter(a => !a.guard), 2.1 * ratio, TEAM.dotFoe, TEAM.rimFoe);
    for (const r of session.rivals || []) dots(r.folk, 1 * ratio, '#d8c8b0');
    // The part of the map that is on the screen.
    ctx.beginPath();
    for (const [x, y] of [[0, 0], [view.w, 0], [view.w, view.h], [0, view.h]]) ctx.lineTo(...at(...view.ground(x, y)));
    ctx.closePath(); ctx.strokeStyle = 'rgb(255 255 255/.9)'; ctx.lineWidth = 1.5 * ratio; ctx.stroke();
    // Where the next wave comes from.
    if (siege.phase === 'peace') {
      const [dx, dy] = { north: [0, 1], east: [1, 0], south: [0, -1], west: [-1, 0] }[siege.side], [x, y] = at(mid + dx * 30, mid + dy * 30), t = Math.atan2(half - y, half - x);
      const point = (angle, r) => [x + Math.cos(t + angle) * r * ratio, y + Math.sin(t + angle) * r * ratio];
      ctx.beginPath(); ctx.moveTo(...point(0, 9)); ctx.lineTo(...point(2.4, 8)); ctx.lineTo(...point(-2.4, 8)); ctx.closePath();
      ctx.fillStyle = TEAM.alert; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5 * ratio; ctx.stroke(); ctx.fill();
    }
    for (const p of view.alerts) {
      const [x, y] = at(p.x, p.y), k = p.t % 1;
      ctx.beginPath(); ctx.arc(x, y, (3 + k * 11) * ratio, 0, 7); ctx.strokeStyle = `rgb(255 70 40/${1 - k})`; ctx.lineWidth = 2.4 * ratio; ctx.stroke();
    }
  }
  /** The place on the map under a point of the little one. */
  point(x, y, yaw, size) {
    const s = this.scale / (this.canvas.width / this.canvas.clientWidth), r = (x - this.canvas.clientWidth / 2) / s, u = (this.canvas.clientHeight / 2 - y) / s, a = yaw * RAD;
    return [size / 2 + Math.cos(a) * r + Math.sin(a) * u, size / 2 - Math.sin(a) * r + Math.cos(a) * u].map(v => clamp(v, 0, size));
  }
}
