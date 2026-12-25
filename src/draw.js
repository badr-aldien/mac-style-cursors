// Draws the cursors. Everything is on a 32 by 32 grid and drawn at the size asked for.
// One set of rules for all: W main line, T thin line (text and precise), one arrowhead (it starts at base from the middle), one border, one shadow,
// and rounded corners: a filled part is drawn a little smaller (Q) and outlined by as much with round joins. At 32 pixels only the
// border is rounded, because less than a pixel of rounding would blur the black. The numbers are chosen so that straight edges land on whole pixels: SMALL for 32 pixels, BIG for 48 and its doubles.
// long is half the length of the straight arrows, reach half of the slanted ones, arm and end the size of precise and text,
// round the radius of the ring and of not allowed. All are chosen to come out about as tall as the arrow.
const BIG = { Q: .45, W: 8 / 3, T: 4 / 3, c: 16, base: 14 / 3, moveBase: 16 / 3, b: 4 / 3, y0: 7 / 3, L: 14.2, tail: 18.3, long: 28 / 3, reach: 20 / 3 * Math.SQRT2, arm: 26 / 3, end: 8, serif: 4, curl: .8, bar: 2, round: 7.7, finger: 2, gap: 4 / 3, foot: 58 / 3, side: 26 / 3, knuckle: 32 / 3, lines: [4 / 3, 8 / 3, 4] };
const SMALL = { Q: 0, W: 2, T: 1, c: 16.5, base: 5, moveBase: 5, b: 1.2, y0: 2, L: 14, tail: 19, long: 9, reach: 7 * Math.SQRT2, arm: 8.5, end: 8, serif: 3.5, curl: .55, bar: 1.5, round: 7.6, finger: 2, gap: 1, foot: 19, side: 9, knuckle: 10, lines: [0, 3, 4] };
const LINE = 2.6, CUT = 1.1, BADGE = [23.4, 22.5], AT = [4, 2];
const P = s => new Path2D(s), f = p => ({ p: P(p) }), l = (p, w) => ({ p: P(p), w });

function shapes(k) {
  const { c, Q } = k, w = k.W / 2 - Q, t = k.T / 2 - Q, T = 2 * t, [x, y] = BADGE, e = x + 1.8, top = k.end + Q, low = 32 - top, serif = k.serif - Q, bar = k.bar - Q, arm = k.arm - Q, long = k.long - Q, z = Q * Math.SQRT2;
  const box = (x, y, a, b) => `M${x} ${y}H${x + a}V${y + b}H${x}Z`;
  const circle = (x, y, q) => `M${x} ${y - q}A${q} ${q} 0 1 1 ${x - .01} ${y - q}Z`;
  const ring = (x, y, q, w) => ({ ...f(`M${x} ${y - q - w}A${q + w} ${q + w} 0 1 1 ${x - q - w} ${y}H${x - q + w}A${q - w} ${q - w} 0 1 0 ${x} ${y - q + w}Z`), spin: [x, y] });
  const arrows = (q, w, base) => { const H = q - base - Q; return f(`M16 ${16 - q}L${16 + H} ${16 - q + H}H${16 + w}V${16 + q - H}H${16 + H}L16 ${16 + q}L${16 - H} ${16 + q - H}H${16 - w}V${16 - q + H}H${16 - H}Z`); };
  const two = arrows(long, w, k.base), four = arrows(long, w, k.moveBase), slant = arrows(k.reach - z, LINE / 2 - Q, k.base), H = long - k.base - Q;
  return {
    text: { i: [f(`M${c - serif} ${top}C${c - 2.3} ${top} ${c - .9} ${top + .5 * k.curl} ${c} ${top + 1.6 * k.curl}C${c + .9} ${top + .5 * k.curl} ${c + 2.3} ${top} ${c + serif} ${top}V${top + T}C${c + 2} ${top + T} ${c + t} ${top + 2.8 * k.curl} ${c + t} ${top + 4.8 * k.curl}`
      + `V${low - 4.8 * k.curl}C${c + t} ${low - 2.8 * k.curl} ${c + 2} ${low - T} ${c + serif} ${low - T}V${low}C${c + 2.3} ${low} ${c + .9} ${low - .5 * k.curl} ${c} ${low - 1.6 * k.curl}C${c - .9} ${low - .5 * k.curl} ${c - 2.3} ${low} ${c - serif} ${low}V${low - T}`
      + `C${c - 2} ${low - T} ${c - t} ${low - 2.8 * k.curl} ${c - t} ${low - 4.8 * k.curl}V${top + 4.8 * k.curl}C${c - t} ${top + 2.8 * k.curl} ${c - 2} ${top + T} ${c - serif} ${top + T}Z`), f(box(c - bar, c - t, 2 * bar, T))] },
    precise: { i: [f(`M${c - t} ${c - arm}H${c + t}V${c - t}H${c + arm}V${c + t}H${c + t}V${c + arm}H${c - t}V${c + t}H${c - arm}V${c - t}H${c - t}Z`)] },
    updown: { i: [two] }, sides: { i: [two], r: 90 }, corner1: { i: [slant], r: -45 }, corner2: { i: [slant], r: 45 }, move: { under: [f(box(11.4, 11.4, 9.2, 9.2))], i: [four, { ...four, r: 90 }] },
    up: { i: [f(`M16 ${16 - long}L${16 + H} ${16 - long + H}H${16 + w}V${16 + long}H${16 - w}V${16 - long + H}H${16 - H}Z`)] },
    no: { i: [l(circle(16, 16, k.round), LINE), l(`M${16 - k.round * .71} ${16 - k.round * .71}L${16 + k.round * .71} ${16 + k.round * .71}`, LINE)] },
    pen: { i: [f(`M${4 + z} ${4 + z}L${10.9 - z / 2} ${7.2 + z / 2}L${24.1 - z} 20.4L20.4 ${24.1 - z}L${7.2 + z / 2} ${10.9 - z / 2}Z`)], x: [l('M7.2 11.8L11.8 7.2', CUT), l('M15.9 20.5L20.5 15.9', CUT)] },
    busy: { i: [ring(16, 16, k.round, LINE / 2 - Q)] },
    working: { base: 'normal', i: [ring(x, y, 4.5, 1 - Q)] },
    help: { base: 'normal', i: [f(circle(x, y, 5.5 - Q))], x: [l(`M${x - 1.9} ${y - 1.1}C${x - 1.9} ${y - 3.8} ${x + 1.9} ${y - 3.8} ${x + 1.9} ${y - 1.3}C${x + 1.9} ${y + .3} ${x} ${y + .1} ${x} ${y + 1.7}`, 1.6), f(circle(x, y + 3.3, .85))] },
    location: { base: 'hand', i: [f(`M${e} ${y + 5.5 - Q}C${e - 2.4} ${y + 2.9} ${e - 4.2 + Q} ${y + 1} ${e - 4.2 + Q} ${y - 1.4}A${4.2 - Q} ${4.1 - Q} 0 1 1 ${e + 4.2 - Q} ${y - 1.4}C${e + 4.2 - Q} ${y + 1} ${e + 2.4} ${y + 2.9} ${e} ${y + 5.5 - Q}Z`)], x: [f(circle(e, y - 1.5, 1.7))] },
    person: { base: 'hand', i: [f(circle(e, y - 3, 2.5 - Q)), f(`M${e - 4.2 + Q} ${y + 5.5 - Q}C${e - 4.2 + Q} ${y + 2} ${e - 2.8} ${y + .7 + Q} ${e} ${y + .7 + Q}C${e + 2.8} ${y + .7 + Q} ${e + 4.2 - Q} ${y + 2} ${e + 4.2 - Q} ${y + 5.5 - Q}Z`)] },
  };
}
const SET = new Map([[BIG, shapes(BIG)], [SMALL, shapes(SMALL)]]);

// The Mac arrow: the same on both sides of a line that leans 22.5 degrees.
function normal(g, k) {
  const r = Math.PI / 8, s = Math.sin(r), c = Math.cos(r), h = 1.3 - k.Q, small = k == SMALL, x0 = small ? 1 : k.b + k.Q, n = k.L * c - (k.L * s - h) * .4142;
  const at = (u, v) => `${x0 + u * s + v * c} ${k.y0 + u * c - v * s}`;
  const p = P('M' + [at(0, 0), at(k.L * c, -k.L * s), at(n, -h), at(k.tail, -h), at(k.tail, h), at(n, h), at(k.L * c, k.L * s)].join('L') + 'Z');
  g.save(); g.translate(...AT); g.beginPath(); g.rect(0, 0, 32, 32); g.clip();
  g.lineJoin = 'round'; g.strokeStyle = '#fff'; g.lineWidth = small ? 2 * Math.SQRT2 : 2 * (k.b + k.Q); g.stroke(p); solid(g, p, '#000', k.Q); g.restore();
}
// The hand, as high as the arrow. x is the right side of the pointing finger, y its top.
// Every part is outlined first and then filled, so the parts melt together.
// Like the Mac: a finger that leans, a wide palm and three lines on the back of the hand.
function parts(k) {
    const { finger: w, gap, foot, knuckle, lines: [from, apart, long] } = k, step = w + gap;
    return { up: 2, i: [l('M-2.05 3.45L-.75 11', 2.9), finger(gap, w, 6), finger(gap + step, w, 6.4), finger(gap + 2 * step, w, 7.7), palm(2.2, 3 * step, foot, knuckle)],
      x: [0, 1, 2].map(n => f(`M${from + n * apart} ${knuckle + 2}h${gap}v${long}h${-gap}Z`)) };
}
function finger(x, w, top) { return f(`M${x} 13V${top + w / 2}A${w / 2} ${w / 2} 0 0 1 ${x + w} ${top + w / 2}V13Z`); }
function palm(n, right, foot, top = 10.7) {
  return f(`M${-n} ${top}V12.4L${-n - 1.1} 10.9C${-n - 2} 9.6 ${-n - 3.7} 10 ${-n - 3.7} 11.4C${-n - 3.7} 12.2 ${-n - 3.2} 12.8 ${-n - 2.7} 13.5L${-n + .5} 17.2C${-n + 1.1} 17.9 ${-n + 1.4} 18.4 ${-n + 1.4} ${foot}H${right - 1}C${right - 1} 16.8 ${right} 16 ${right} 13.6V${top}Z`);
}
function hand(g, k, x, y) {
  const h = parts(k);
  g.save(); g.translate(x, y - (h.up || 0)); g.lineJoin = g.lineCap = 'round';
  const lay = (list = [], c, more) => { for (const i of list) { g.strokeStyle = g.fillStyle = c; g.lineWidth = (i.w || 0) + more; if (g.lineWidth && (i.w || more)) g.stroke(i.p); if (!i.w) g.fill(i.p); } };
  lay(h.i, '#000', 2 * k.b); lay(h.i, '#fff', 0); lay(h.x, '#b4b4b4', 0); g.restore();
}
function solid(g, p, colour, q) { g.fillStyle = g.strokeStyle = colour; g.fill(p); if (q) { g.lineWidth = 2 * q; g.stroke(p); } }
function paint(g, k, name, angle) {
  if (name == 'normal') return normal(g, k);
  if (name == 'hand') return hand(g, k, 14, 4);
  const s = SET.get(k)[name]; if (s.base == 'hand') hand(g, k, k.side, 4); else if (s.base) paint(g, k, s.base);
  g.save(); const ink = '#000', edge = '#fff';
  const turn = (d, [x, y] = [16, 16]) => { if (d) { g.translate(x, y); g.rotate(d * Math.PI / 180); g.translate(-x, -y); } };
  turn(s.r); g.lineJoin = g.lineCap = 'round';
  const each = (list = [], how) => { for (const i of list) { g.save(); turn(i.r); if (i.spin) turn(angle, i.spin); how(i); g.restore(); } };
  const lay = (list, c, q) => each(list, i => { if (i.w) { g.strokeStyle = c; g.lineWidth = i.w; g.stroke(i.p); } else solid(g, i.p, c, q); });
  lay(s.under, edge, 0);
  each(s.i, i => { g.strokeStyle = edge; g.lineWidth = (i.w || 2 * k.Q) + 2 * k.b; g.stroke(i.p); });
  lay(s.i, ink, k.Q); lay(s.x, edge, 0); g.restore();
}
function draw(name, px, angle = 0) {
  const make = () => { const c = document.createElement('canvas'); c.width = c.height = px; return c; };
  const c = make(), g = c.getContext('2d'), u = px / 32; g.scale(u, u); paint(g, px < 48 ? SMALL : BIG, name, angle);
  const d = make(), s = d.getContext('2d'); s.shadowColor = 'rgba(0,0,0,.42)'; s.shadowBlur = 2.6 * u; s.shadowOffsetY = .9 * u; s.drawImage(c, 0, 0);
  return d.toDataURL().slice(22);
}
