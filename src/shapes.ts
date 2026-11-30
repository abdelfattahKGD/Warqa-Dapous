import type { Item, Shape } from './types';

export const SHAPES: Shape[] = ['rect', 'rounded', 'circle', 'cloud', 'bubble', 'diamond', 'hexagon', 'fold'];
export const isShape = (v: unknown): v is Shape => SHAPES.includes(v as Shape);

// objectBoundingBox paths (0..1). The same strings are used by the clipPaths in index.html.
export const CLOUD_PATH =
  'M0.24 0.86 C0.08 0.86 0.01 0.66 0.13 0.55 C0.05 0.36 0.24 0.22 0.36 0.32 C0.40 0.10 0.68 0.08 0.72 0.30 C0.90 0.22 1.00 0.44 0.90 0.58 C1.02 0.74 0.90 0.88 0.76 0.86 Z';
export const BUBBLE_PATH =
  'M0.08 0 H0.92 Q1 0 1 0.1 V0.72 Q1 0.82 0.92 0.82 H0.36 L0.12 1 L0.2 0.82 H0.08 Q0 0.82 0 0.72 V0.1 Q0 0 0.08 0 Z';

const POLY: Partial<Record<Shape, [number, number][]>> = {
  diamond: [[0.5, 0], [1, 0.5], [0.5, 1], [0, 0.5]],
  hexagon: [[0.25, 0], [0.75, 0], [1, 0.5], [0.75, 1], [0.25, 1], [0, 0.5]],
  fold: [[0, 0], [1, 0], [1, 0.72], [0.72, 1], [0, 1]]
};
const ELLIPSE: Shape[] = ['circle', 'cloud'];

/** distance factor along (dx, dy) from the centre to the polygon edge */
function rayPoly(pts: [number, number][], w: number, h: number, dx: number, dy: number): number {
  const P = pts.map(([u, v]) => [(u - 0.5) * w, (v - 0.5) * h]);
  let best = Infinity;
  for (let i = 0; i < P.length; i++) {
    const [x1, y1] = P[i];
    const [x2, y2] = P[(i + 1) % P.length];
    const ex = x2 - x1;
    const ey = y2 - y1;
    const den = dx * ey - dy * ex;
    if (Math.abs(den) < 1e-9) continue;
    const tt = (x1 * ey - y1 * ex) / den;
    const uu = (x1 * dy - y1 * dx) / den;
    if (tt > 0 && uu >= 0 && uu <= 1 && tt < best) best = tt;
  }
  return best === Infinity ? 1 : best;
}

/** Point where a line from the item's centre toward (tx, ty) leaves the item's outline. */
export function edgePoint(it: Item, tx: number, ty: number): { x: number; y: number } {
  const cx = it.x + it.w / 2;
  const cy = it.y + it.h / 2;
  const dx = tx - cx;
  const dy = ty - cy;
  const len = Math.hypot(dx, dy);
  if (!len) return { x: cx, y: cy };
  const shape: Shape = it.kind === 'note' ? it.shape : 'rect';
  const poly = POLY[shape];
  let k: number;
  if (ELLIPSE.includes(shape)) k = 1 / Math.hypot(dx / (it.w / 2), dy / (it.h / 2));
  else if (poly) k = rayPoly(poly, it.w, it.h, dx, dy);
  else k = Math.min(dx ? it.w / 2 / Math.abs(dx) : Infinity, dy ? it.h / 2 / Math.abs(dy) : Infinity);
  return { x: cx + dx * k + (dx / len) * 6, y: cy + dy * k + (dy / len) * 6 };
}

export function shapeIcon(s: Shape): string {
  const wrap = (inner: string): string =>
    `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
  switch (s) {
    case 'rect': return wrap('<rect x="3" y="5" width="18" height="14"/>');
    case 'rounded': return wrap('<rect x="3" y="5" width="18" height="14" rx="6"/>');
    case 'circle': return wrap('<ellipse cx="12" cy="12" rx="9" ry="7"/>');
    case 'cloud': return wrap(`<path transform="translate(2 2) scale(20)" vector-effect="non-scaling-stroke" d="${CLOUD_PATH}"/>`);
    case 'bubble': return wrap(`<path transform="translate(2 2) scale(20)" vector-effect="non-scaling-stroke" d="${BUBBLE_PATH}"/>`);
    case 'diamond': return wrap('<polygon points="12,3 21,12 12,21 3,12"/>');
    case 'hexagon': return wrap('<polygon points="7,4 17,4 22,12 17,20 7,20 2,12"/>');
    case 'fold': return wrap('<polygon points="3,4 21,4 21,15 15,20 3,20"/>');
  }
}
