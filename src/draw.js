// Draws the cursors on a canvas. All coordinates are on a 32x32 grid.

// Two sets of measurements, picked so that straight edges land on whole pixels:
// SMALL for 32px, BIG for 48px and up.
const BIG = {
  inset: 0.45,      // shapes are drawn this much smaller, then stroked back out to round the corners
  line: 8 / 3,      // stroke of the arrows
  thinLine: 4 / 3,  // stroke of text and precise
  border: 4 / 3,

  // normal
  arrowTop: 7 / 3,
  arrowLength: 14.2,
  arrowTail: 18.3,

  // resize, move and up arrows
  headBase: 14 / 3,  // from the middle line to the corner of the arrowhead
  moveHeadBase: 16 / 3,
  halfLength: 28 / 3,
  halfDiagonal: 20 / 3 * Math.SQRT2,

  // text and precise
  centre: 16,
  crossArm: 26 / 3,
  textTop: 8,
  serif: 4,
  curl: 0.8,
  crossbar: 2,

  // busy and no
  radius: 7.7,

  // hand
  finger: 2,
  fingerGap: 4 / 3,
  wrist: 58 / 3,
  knuckle: 32 / 3,
  handX: 26 / 3,  // when there is a badge next to it
  creases: { x: 4 / 3, step: 8 / 3, length: 4 },
};

const SMALL = {
  inset: 0,  // less than a pixel of rounding would only blur the black
  line: 2,
  thinLine: 1,
  border: 1.2,

  arrowTop: 2,
  arrowLength: 14,
  arrowTail: 19,

  headBase: 5,
  moveHeadBase: 5,
  halfLength: 9,
  halfDiagonal: 7 * Math.SQRT2,

  centre: 16.5,
  crossArm: 8.5,
  textTop: 8,
  serif: 3.5,
  curl: 0.55,
  crossbar: 1.5,

  radius: 7.6,

  finger: 2,
  fingerGap: 1,
  wrist: 19,
  knuckle: 10,
  handX: 9,
  creases: { x: 0, step: 3, length: 4 },
};

const RING_WIDTH = 2.6;
const BADGE_X = 23.4;
const BADGE_Y = 22.5;
const BLACK = '#000';
const WHITE = '#fff';

// A shape with a width is stroked, one without is filled.
const filled = path => ({ path: new Path2D(path) });
const stroked = (path, width) => ({ path: new Path2D(path), width });

function rect(x, y, width, height) {
  return `M${x} ${y}H${x + width}V${y + height}H${x}Z`;
}

function circle(x, y, r) {
  return `M${x} ${y - r}A${r} ${r} 0 1 1 ${x - 0.01} ${y - r}Z`;
}

// Three quarters of a ring, turned by the animation.
function spinner(x, y, r, halfWidth) {
  const outer = r + halfWidth;
  const inner = r - halfWidth;
  return {
    ...filled(`M${x} ${y - outer}A${outer} ${outer} 0 1 1 ${x - outer} ${y}H${x - inner}`
      + `A${inner} ${inner} 0 1 0 ${x} ${y - inner}Z`),
    spinAround: [x, y],
  };
}

function doubleArrow(halfLength, halfWidth, headBase, inset) {
  const head = halfLength - headBase - inset;
  const top = 16 - halfLength;
  const bottom = 16 + halfLength;
  return filled(`M16 ${top}L${16 + head} ${top + head}H${16 + halfWidth}V${bottom - head}H${16 + head}`
    + `L16 ${bottom}L${16 - head} ${bottom - head}H${16 - halfWidth}V${top + head}H${16 - head}Z`);
}

function upArrow(m) {
  const halfWidth = m.line / 2 - m.inset;
  const halfLength = m.halfLength - m.inset;
  const head = halfLength - m.headBase - m.inset;
  const top = 16 - halfLength;
  return filled(`M16 ${top}L${16 + head} ${top + head}H${16 + halfWidth}V${16 + halfLength}`
    + `H${16 - halfWidth}V${top + head}H${16 - head}Z`);
}

function textBeam(m) {
  const { centre: c, curl } = m;
  const half = m.thinLine / 2 - m.inset;
  const thick = 2 * half;
  const top = m.textTop + m.inset;
  const bottom = 32 - top;
  const serif = m.serif - m.inset;
  return filled(
    // top serifs
    `M${c - serif} ${top}`
    + `C${c - 2.3} ${top} ${c - 0.9} ${top + 0.5 * curl} ${c} ${top + 1.6 * curl}`
    + `C${c + 0.9} ${top + 0.5 * curl} ${c + 2.3} ${top} ${c + serif} ${top}`
    + `V${top + thick}`
    + `C${c + 2} ${top + thick} ${c + half} ${top + 2.8 * curl} ${c + half} ${top + 4.8 * curl}`
    // right side of the stem and the bottom serifs
    + `V${bottom - 4.8 * curl}`
    + `C${c + half} ${bottom - 2.8 * curl} ${c + 2} ${bottom - thick} ${c + serif} ${bottom - thick}`
    + `V${bottom}`
    + `C${c + 2.3} ${bottom} ${c + 0.9} ${bottom - 0.5 * curl} ${c} ${bottom - 1.6 * curl}`
    + `C${c - 0.9} ${bottom - 0.5 * curl} ${c - 2.3} ${bottom} ${c - serif} ${bottom}`
    + `V${bottom - thick}`
    // back up the left side
    + `C${c - 2} ${bottom - thick} ${c - half} ${bottom - 2.8 * curl} ${c - half} ${bottom - 4.8 * curl}`
    + `V${top + 4.8 * curl}`
    + `C${c - half} ${top + 2.8 * curl} ${c - 2} ${top + thick} ${c - serif} ${top + thick}Z`);
}

function textCrossbar(m) {
  const half = m.thinLine / 2 - m.inset;
  const width = m.crossbar - m.inset;
  return filled(rect(m.centre - width, m.centre - half, 2 * width, 2 * half));
}

function crosshair(m) {
  const c = m.centre;
  const half = m.thinLine / 2 - m.inset;
  const arm = m.crossArm - m.inset;
  return filled(`M${c - half} ${c - arm}H${c + half}V${c - half}H${c + arm}V${c + half}H${c + half}`
    + `V${c + arm}H${c - half}V${c + half}H${c - arm}V${c - half}H${c - half}Z`);
}

function noSlash(m) {
  const d = m.radius * 0.71;
  return stroked(`M${16 - d} ${16 - d}L${16 + d} ${16 + d}`, RING_WIDTH);
}

function pen(m) {
  const d = m.inset * Math.SQRT2;
  return filled(`M${4 + d} ${4 + d}L${10.9 - d / 2} ${7.2 + d / 2}L${24.1 - d} 20.4`
    + `L20.4 ${24.1 - d}L${7.2 + d / 2} ${10.9 - d / 2}Z`);
}

function questionMark(x, y) {
  return stroked(`M${x - 1.9} ${y - 1.1}C${x - 1.9} ${y - 3.8} ${x + 1.9} ${y - 3.8} ${x + 1.9} ${y - 1.3}`
    + `C${x + 1.9} ${y + 0.3} ${x} ${y + 0.1} ${x} ${y + 1.7}`, 1.6);
}

function mapPin(x, y, inset) {
  const r = 4.2 - inset;
  const tip = y + 5.5 - inset;
  return filled(`M${x} ${tip}C${x - 2.4} ${y + 2.9} ${x - r} ${y + 1} ${x - r} ${y - 1.4}`
    + `A${r} ${4.1 - inset} 0 1 1 ${x + r} ${y - 1.4}`
    + `C${x + r} ${y + 1} ${x + 2.4} ${y + 2.9} ${x} ${tip}Z`);
}

function shoulders(x, y, inset) {
  const half = 4.2 - inset;
  const top = y + 0.7 + inset;
  const bottom = y + 5.5 - inset;
  return filled(`M${x - half} ${bottom}C${x - half} ${y + 2} ${x - 2.8} ${top} ${x} ${top}`
    + `C${x + 2.8} ${top} ${x + half} ${y + 2} ${x + half} ${bottom}Z`);
}

// base     cursor drawn first, with this one as a badge on top
// rotate   degrees, around the middle
// backing  white, behind everything
// black    the shape itself, with a white border
// white    details on top of the black
function makeShapes(m) {
  const { inset } = m;
  const halfWidth = m.line / 2 - inset;
  const halfLength = m.halfLength - inset;
  const straight = doubleArrow(halfLength, halfWidth, m.headBase, inset);
  const diagonal = doubleArrow(m.halfDiagonal - inset * Math.SQRT2, RING_WIDTH / 2 - inset, m.headBase, inset);
  const moveArrow = doubleArrow(halfLength, halfWidth, m.moveHeadBase, inset);
  const badgeX = BADGE_X + 1.8;  // location and person sit a bit further right

  return {
    text: { black: [textBeam(m), textCrossbar(m)] },
    precise: { black: [crosshair(m)] },
    updown: { black: [straight] },
    sides: { black: [straight], rotate: 90 },
    corner1: { black: [diagonal], rotate: -45 },
    corner2: { black: [diagonal], rotate: 45 },
    move: {
      backing: [filled(rect(11.4, 11.4, 9.2, 9.2))],
      black: [moveArrow, { ...moveArrow, rotate: 90 }],
    },
    up: { black: [upArrow(m)] },
    no: { black: [stroked(circle(16, 16, m.radius), RING_WIDTH), noSlash(m)] },
    pen: {
      black: [pen(m)],
      white: [stroked('M7.2 11.8L11.8 7.2', 1.1), stroked('M15.9 20.5L20.5 15.9', 1.1)],
    },
    busy: { black: [spinner(16, 16, m.radius, RING_WIDTH / 2 - inset)] },
    working: { base: 'normal', black: [spinner(BADGE_X, BADGE_Y, 4.5, 1 - inset)] },
    help: {
      base: 'normal',
      black: [filled(circle(BADGE_X, BADGE_Y, 5.5 - inset))],
      white: [questionMark(BADGE_X, BADGE_Y), filled(circle(BADGE_X, BADGE_Y + 3.3, 0.85))],
    },
    location: {
      base: 'hand',
      black: [mapPin(badgeX, BADGE_Y, inset)],
      white: [filled(circle(badgeX, BADGE_Y - 1.5, 1.7))],
    },
    person: {
      base: 'hand',
      black: [filled(circle(badgeX, BADGE_Y - 3, 2.5 - inset)), shoulders(badgeX, BADGE_Y, inset)],
    },
  };
}

const SHAPES = new Map([[BIG, makeShapes(BIG)], [SMALL, makeShapes(SMALL)]]);

function rotate(g, degrees, x, y) {
  g.translate(x, y);
  g.rotate(degrees * Math.PI / 180);
  g.translate(-x, -y);
}

// Fill, then stroke by the inset to get back to full size with round corners.
function fillRounded(g, path, colour, inset) {
  g.fillStyle = g.strokeStyle = colour;
  g.fill(path);
  if (inset) {
    g.lineWidth = 2 * inset;
    g.stroke(path);
  }
}

function drawNormal(g, m) {
  // The arrow is symmetric around a line that leans 22.5 degrees.
  const lean = Math.PI / 8;
  const sin = Math.sin(lean);
  const cos = Math.cos(lean);
  const small = m === SMALL;

  const left = small ? 1 : m.border + m.inset;
  const halfTail = 1.3 - m.inset;
  const wingX = m.arrowLength * cos;
  const wingY = m.arrowLength * sin;
  const notch = wingX - (wingY - halfTail) * 0.4142;  // tan(22.5)

  // along the centre line, and across it
  const point = (along, across) =>
    `${left + along * sin + across * cos} ${m.arrowTop + along * cos - across * sin}`;
  const path = new Path2D('M' + [
    point(0, 0),
    point(wingX, -wingY),
    point(notch, -halfTail),
    point(m.arrowTail, -halfTail),
    point(m.arrowTail, halfTail),
    point(notch, halfTail),
    point(wingX, wingY),
  ].join('L') + 'Z');

  g.save();
  g.translate(4, 2);
  g.beginPath();
  g.rect(0, 0, 32, 32);
  g.clip();
  g.lineJoin = 'round';
  g.strokeStyle = WHITE;
  g.lineWidth = small ? 2 * Math.SQRT2 : 2 * (m.border + m.inset);
  g.stroke(path);
  fillRounded(g, path, BLACK, m.inset);
  g.restore();
}

function finger(x, width, top) {
  const r = width / 2;
  return filled(`M${x} 13V${top + r}A${r} ${r} 0 0 1 ${x + width} ${top + r}V13Z`);
}

// Palm and thumb.
function palm(left, right, wrist, top) {
  const x = -left;
  return filled(`M${x} ${top}V12.4L${x - 1.1} 10.9`
    + `C${x - 2} 9.6 ${x - 3.7} 10 ${x - 3.7} 11.4C${x - 3.7} 12.2 ${x - 3.2} 12.8 ${x - 2.7} 13.5`
    + `L${x + 0.5} 17.2C${x + 1.1} 17.9 ${x + 1.4} 18.4 ${x + 1.4} ${wrist}`
    + `H${right - 1}C${right - 1} 16.8 ${right} 16 ${right} 13.6V${top}Z`);
}

// x is the right side of the index finger.
function drawHand(g, m, x, y) {
  const { finger: width, fingerGap: gap, knuckle, creases } = m;
  const step = width + gap;
  const parts = [
    stroked('M-2.05 3.45L-.75 11', 2.9),  // index finger
    finger(gap, width, 6),
    finger(gap + step, width, 6.4),
    finger(gap + 2 * step, width, 7.7),
    palm(2.2, 3 * step, m.wrist, knuckle),
  ];

  g.save();
  g.translate(x, y - 2);
  g.lineJoin = g.lineCap = 'round';

  // Outline all the parts before filling any, so they merge into one hand.
  g.strokeStyle = g.fillStyle = BLACK;
  for (const part of parts) {
    g.lineWidth = (part.width || 0) + 2 * m.border;
    g.stroke(part.path);
    if (!part.width) g.fill(part.path);
  }

  g.strokeStyle = g.fillStyle = WHITE;
  for (const part of parts) {
    if (part.width) {
      g.lineWidth = part.width;
      g.stroke(part.path);
    } else {
      g.fill(part.path);
    }
  }

  g.fillStyle = '#b4b4b4';
  for (let i = 0; i < 3; i++) {
    const crease = `M${creases.x + i * creases.step} ${knuckle + 2}h${gap}v${creases.length}h${-gap}Z`;
    g.fill(new Path2D(crease));
  }
  g.restore();
}

function drawCursor(g, m, name, angle) {
  if (name === 'normal') return drawNormal(g, m);
  if (name === 'hand') return drawHand(g, m, 14, 4);

  const shape = SHAPES.get(m)[name];
  if (shape.base === 'normal') drawNormal(g, m);
  if (shape.base === 'hand') drawHand(g, m, m.handX, 4);

  const each = (parts = [], drawPart) => {
    for (const part of parts) {
      g.save();
      if (part.rotate) rotate(g, part.rotate, 16, 16);
      if (part.spinAround && angle) rotate(g, angle, ...part.spinAround);
      drawPart(part);
      g.restore();
    }
  };
  const paint = (parts, colour, inset) => each(parts, part => {
    if (part.width) {
      g.strokeStyle = colour;
      g.lineWidth = part.width;
      g.stroke(part.path);
    } else {
      fillRounded(g, part.path, colour, inset);
    }
  });

  g.save();
  if (shape.rotate) rotate(g, shape.rotate, 16, 16);
  g.lineJoin = g.lineCap = 'round';
  paint(shape.backing, WHITE, 0);
  each(shape.black, part => {
    g.strokeStyle = WHITE;
    g.lineWidth = (part.width || 2 * m.inset) + 2 * m.border;
    g.stroke(part.path);
  });
  paint(shape.black, BLACK, m.inset);
  paint(shape.white, WHITE, 0);
  g.restore();
}

function makeCanvas(size) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  return canvas;
}

// Returns the cursor as a base64 PNG. angle is for the spinning ones, in degrees.
function draw(name, size, angle = 0) {
  const scale = size / 32;
  const cursor = makeCanvas(size);
  const g = cursor.getContext('2d');
  g.scale(scale, scale);
  drawCursor(g, size < 48 ? SMALL : BIG, name, angle);

  const result = makeCanvas(size);
  const shadow = result.getContext('2d');
  shadow.shadowColor = 'rgba(0,0,0,.42)';
  shadow.shadowBlur = 2.6 * scale;
  shadow.shadowOffsetY = 0.9 * scale;
  shadow.drawImage(cursor, 0, 0);
  return result.toDataURL().slice('data:image/png;base64,'.length);
}
