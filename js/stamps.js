// Vector doodles ("stamps"). Each one is painted inside a 100 × 100 box so it can be
// scaled to any sticker size. A soft white halo is baked in so the doodle pops on top
// of the photo, the way chat emoticon stickers do.

const INK = '#111114';

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

const PAINTERS = {
  sunglasses(ctx) {
    // lenses
    ctx.fillStyle = INK;
    roundRect(ctx, 2, 36, 44, 33, 15); ctx.fill();
    roundRect(ctx, 54, 36, 44, 33, 15); ctx.fill();
    // bridge + arms
    roundRect(ctx, 44, 44, 12, 8, 4); ctx.fill();
    roundRect(ctx, -4, 40, 10, 7, 3.5); ctx.fill();
    roundRect(ctx, 94, 40, 10, 7, 3.5); ctx.fill();
    // gloss
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 3.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(13, 45); ctx.lineTo(27, 45);
    ctx.moveTo(65, 45); ctx.lineTo(79, 45);
    ctx.stroke();
  },

  crown(ctx) {
    ctx.fillStyle = '#f5c518';
    ctx.beginPath();
    ctx.moveTo(10, 74);
    ctx.lineTo(12, 32);
    ctx.lineTo(32, 50);
    ctx.lineTo(50, 22);
    ctx.lineTo(68, 50);
    ctx.lineTo(88, 32);
    ctx.lineTo(90, 74);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e2ad00';
    roundRect(ctx, 10, 68, 80, 14, 5); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(50, 75, 4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(28, 75, 3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(72, 75, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff5c7a';
    ctx.beginPath(); ctx.arc(50, 22, 4.5, 0, Math.PI * 2); ctx.fill();
  },

  heart(ctx) {
    ctx.fillStyle = '#ff4d6d';
    ctx.beginPath();
    ctx.moveTo(50, 86);
    ctx.bezierCurveTo(20, 64, 10, 45, 22, 32);
    ctx.bezierCurveTo(32, 21, 46, 25, 50, 36);
    ctx.bezierCurveTo(54, 25, 68, 21, 78, 32);
    ctx.bezierCurveTo(90, 45, 80, 64, 50, 86);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.ellipse(34, 40, 7, 5, -0.5, 0, Math.PI * 2);
    ctx.fill();
  },

  sweat(ctx) {
    ctx.fillStyle = '#4da3ff';
    ctx.beginPath();
    ctx.moveTo(50, 12);
    ctx.bezierCurveTo(50, 12, 78, 46, 78, 64);
    ctx.bezierCurveTo(78, 79, 65, 90, 50, 90);
    ctx.bezierCurveTo(35, 90, 22, 79, 22, 64);
    ctx.bezierCurveTo(22, 46, 50, 12, 50, 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath();
    ctx.ellipse(38, 62, 5.5, 8, 0.2, 0, Math.PI * 2);
    ctx.fill();
  },

  anger(ctx) {
    ctx.strokeStyle = '#ff3b30';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(26, 28); ctx.lineTo(45, 47);
    ctx.moveTo(45, 28); ctx.lineTo(26, 47);
    ctx.moveTo(55, 28); ctx.lineTo(74, 47);
    ctx.moveTo(74, 28); ctx.lineTo(55, 47);
    ctx.moveTo(26, 53); ctx.lineTo(45, 72);
    ctx.moveTo(45, 53); ctx.lineTo(26, 72);
    ctx.moveTo(55, 53); ctx.lineTo(74, 72);
    ctx.moveTo(74, 53); ctx.lineTo(55, 72);
    ctx.stroke();
  },

  ribbon(ctx) {
    ctx.fillStyle = '#ff7aa2';
    ctx.beginPath();
    ctx.moveTo(50, 50);
    ctx.bezierCurveTo(30, 26, 8, 30, 12, 50);
    ctx.bezierCurveTo(8, 70, 30, 74, 50, 50);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(50, 50);
    ctx.bezierCurveTo(70, 26, 92, 30, 88, 50);
    ctx.bezierCurveTo(92, 70, 70, 74, 50, 50);
    ctx.closePath();
    ctx.fill();
    // tails
    ctx.beginPath();
    ctx.moveTo(44, 56); ctx.lineTo(30, 84); ctx.lineTo(46, 78); ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(56, 56); ctx.lineTo(70, 84); ctx.lineTo(54, 78); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ff96b4';
    ctx.beginPath(); ctx.arc(50, 50, 9, 0, Math.PI * 2); ctx.fill();
  },

  sparkle(ctx) {
    const star = (cx, cy, r, color) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(cx, cy - r);
      ctx.bezierCurveTo(cx + r * 0.12, cy - r * 0.28, cx + r * 0.28, cy - r * 0.12, cx + r, cy);
      ctx.bezierCurveTo(cx + r * 0.28, cy + r * 0.12, cx + r * 0.12, cy + r * 0.28, cx, cy + r);
      ctx.bezierCurveTo(cx - r * 0.12, cy + r * 0.28, cx - r * 0.28, cy + r * 0.12, cx - r, cy);
      ctx.bezierCurveTo(cx - r * 0.28, cy - r * 0.12, cx - r * 0.12, cy - r * 0.28, cx, cy - r);
      ctx.closePath();
      ctx.fill();
    };
    star(46, 52, 36, '#ffd43b');
    star(82, 22, 14, '#ffd43b');
    star(20, 80, 11, '#ffd43b');
  },
};

export const STAMPS = [
  { id: 'sunglasses', defaultX: 0.5, defaultY: 0.3, defaultSize: 0.62 },
  { id: 'crown', defaultX: 0.5, defaultY: 0.14, defaultSize: 0.42 },
  { id: 'heart', defaultX: 0.76, defaultY: 0.24, defaultSize: 0.3 },
  { id: 'sweat', defaultX: 0.78, defaultY: 0.22, defaultSize: 0.26 },
  { id: 'anger', defaultX: 0.24, defaultY: 0.2, defaultSize: 0.26 },
  { id: 'ribbon', defaultX: 0.5, defaultY: 0.86, defaultSize: 0.36 },
  { id: 'sparkle', defaultX: 0.82, defaultY: 0.7, defaultSize: 0.3 },
];

function paint(ctx, id) {
  const painter = PAINTERS[id];
  if (painter) painter(ctx);
}

const cache = new Map();

/** Stamp rendered with a baked white halo, at `px` square pixels. */
export function stampCanvas(id, px = 256) {
  const key = id + ':' + px;
  if (cache.has(key)) return cache.get(key);

  const c = document.createElement('canvas');
  c.width = px;
  c.height = px;
  const ctx = c.getContext('2d');
  // shrink the 100-unit box a little so the white halo is not clipped at the edges
  const inner = 0.9;
  const s = (px * inner) / 100;
  ctx.translate((px - px * inner) / 2, (px - px * inner) / 2);
  ctx.scale(s, s);
  ctx.lineJoin = 'round';

  // white halo, two passes so it reads on busy photos
  ctx.shadowColor = '#ffffff';
  ctx.shadowBlur = Math.max(6, px * 0.05);
  paint(ctx, id);
  paint(ctx, id);
  paint(ctx, id);

  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  paint(ctx, id);

  cache.set(key, c);
  return c;
}
