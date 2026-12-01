import { app, board, hooks, saveBoards } from './store';
import type { Container, FrameItem, Item, TableItem } from './types';

export const HEAD = 30; // title strip of frames and tables
const PAD = 14;
const LABEL_W = 96; // row-label column of a table
const COL_HEAD = 30; // column-label row of a table
const CELL_PAD = 10;
const CELL_GAP = 8;

const motionOK = (): boolean => app.settings.animations && !matchMedia('(prefers-reduced-motion: reduce)').matches;
const byId = (id: string): Item | undefined => board().items.find((i) => i.id === id);

export const isContainer = (it: Item): it is Container => it.kind === 'frame' || it.kind === 'table';
export const childrenOf = (id: string): Item[] => board().items.filter((i) => i.parent === id);
export function isHidden(it: Item): boolean {
  const p = it.parent ? byId(it.parent) : undefined;
  return !!p && p.kind === 'frame' && p.collapsible && !p.open;
}

/* ---------- tweening ---------- */
export interface Target {
  it: Item;
  x: number;
  y: number;
  w?: number;
  h?: number;
}
export function animateTo(targets: Target[], ms = 260): void {
  const start = targets.map((t) => ({ x: t.it.x, y: t.it.y, w: t.it.w, h: t.it.h }));
  const apply = (k: number): void => {
    targets.forEach((t, i) => {
      const s = start[i];
      t.it.x = s.x + (t.x - s.x) * k;
      t.it.y = s.y + (t.y - s.y) * k;
      if (t.w !== undefined) t.it.w = s.w + (t.w - s.w) * k;
      if (t.h !== undefined) t.it.h = s.h + (t.h - s.h) * k;
      hooks.moveItem(t.it.id);
    });
    hooks.renderLinks();
  };
  if (!motionOK() || ms <= 0) {
    apply(1);
    saveBoards();
    return;
  }
  const t0 = performance.now();
  const step = (now: number): void => {
    const k = Math.min(1, (now - t0) / ms);
    apply(1 - Math.pow(1 - k, 3));
    if (k < 1) requestAnimationFrame(step);
    else saveBoards();
  };
  requestAnimationFrame(step);
}

/* ---------- tables ---------- */
export function normalizeTable(t: TableItem): void {
  t.colLabels = Array.from({ length: t.cols }, (_, i) => t.colLabels[i] ?? `Column ${i + 1}`);
  t.rowLabels = Array.from({ length: t.rows }, (_, i) => t.rowLabels[i] ?? `Row ${i + 1}`);
  t.rowH = Array.from({ length: t.rows }, (_, i) => Math.max(t.rh, t.rowH[i] ?? t.rh));
}
export function tableGeom(t: TableItem): { left: number; top: number; w: number; h: number } {
  const left = t.showRowLabels ? LABEL_W : 0;
  const top = HEAD + COL_HEAD;
  return { left, top, w: left + t.cols * t.cw, h: top + t.rowH.reduce((a, b) => a + b, 0) };
}
export const COL_HEAD_H = COL_HEAD;
export const LABEL_COL_W = LABEL_W;
export function cellAt(t: TableItem, cx: number, cy: number): [number, number] | null {
  const g = tableGeom(t);
  const x = cx - (t.x + g.left);
  const y = cy - (t.y + g.top);
  if (x < 0 || y < 0 || x > t.cols * t.cw || y > g.h - g.top) return null;
  const c = Math.min(t.cols - 1, Math.floor(x / t.cw));
  let r = 0;
  let acc = t.rowH[0];
  while (r < t.rows - 1 && y >= acc) {
    r++;
    acc += t.rowH[r];
  }
  return [r, c];
}

/** Stacks the items of every cell inside the cell and grows each row to fit them. */
export function layoutTable(t: TableItem, animate = true): void {
  normalizeTable(t);
  const cells = new Map<string, Item[]>();
  for (const ch of childrenOf(t.id)) {
    const c = ch.cell ?? [0, 0];
    ch.cell = [Math.min(c[0], t.rows - 1), Math.min(c[1], t.cols - 1)];
    const key = ch.cell.join(',');
    cells.set(key, [...(cells.get(key) ?? []), ch]);
  }
  const innerW = t.cw - CELL_PAD * 2;
  const heightOf = (ch: Item): number => (ch.kind === 'image' ? innerW * ch.ar : ch.h);
  for (let r = 0; r < t.rows; r++) {
    let need = t.rh;
    for (let c = 0; c < t.cols; c++) {
      const list = cells.get(`${r},${c}`) ?? [];
      if (list.length) need = Math.max(need, list.reduce((s, ch) => s + heightOf(ch), 0) + CELL_GAP * (list.length - 1) + CELL_PAD * 2);
    }
    t.rowH[r] = need;
  }
  const g = tableGeom(t);
  t.w = g.w;
  t.h = g.h;
  hooks.rebuild(t.id);

  const targets: Target[] = [];
  let rowY = t.y + g.top;
  for (let r = 0; r < t.rows; r++) {
    for (let c = 0; c < t.cols; c++) {
      const list = (cells.get(`${r},${c}`) ?? []).sort((a, b) => a.y - b.y || a.x - b.x);
      let y = rowY + CELL_PAD;
      for (const ch of list) {
        const h = heightOf(ch);
        targets.push({ it: ch, x: t.x + g.left + c * t.cw + CELL_PAD, y, w: innerW, h });
        y += h + CELL_GAP;
      }
    }
    rowY += t.rowH[r];
  }
  animateTo(targets, animate ? 220 : 0);
}

/* ---------- frames ---------- */
export function layoutFrame(f: FrameItem, animate = true): void {
  if (f.layout === 'none' || (f.collapsible && !f.open)) return;
  const kids = childrenOf(f.id);
  if (!kids.length) return;
  const gap = f.gap;
  const x0 = f.x + PAD;
  const y0 = f.y + HEAD + PAD;
  const targets: Target[] = [];
  let w = f.w;
  let h = f.h;

  if (f.layout === 'row') {
    kids.sort((a, b) => a.x - b.x);
    let x = x0;
    for (const k of kids) {
      targets.push({ it: k, x, y: y0 });
      x += k.w + gap;
    }
    w = x - gap - f.x + PAD;
    h = HEAD + PAD * 2 + Math.max(...kids.map((k) => k.h));
  } else if (f.layout === 'column') {
    kids.sort((a, b) => a.y - b.y);
    let y = y0;
    for (const k of kids) {
      targets.push({ it: k, x: x0, y });
      y += k.h + gap;
    }
    h = y - gap - f.y + PAD;
    w = PAD * 2 + Math.max(...kids.map((k) => k.w));
  } else {
    const cellW = Math.max(...kids.map((k) => k.w));
    const avgH = kids.reduce((s, k) => s + k.h, 0) / kids.length;
    const minY = Math.min(...kids.map((k) => k.y));
    kids.sort((a, b) => Math.round((a.y - minY) / avgH) - Math.round((b.y - minY) / avgH) || a.x - b.x);
    const perRow = Math.max(1, Math.floor((f.w - PAD * 2 + gap) / (cellW + gap)));
    let y = y0;
    for (let i = 0; i < kids.length; i += perRow) {
      const line = kids.slice(i, i + perRow);
      line.forEach((k, j) => targets.push({ it: k, x: x0 + j * (cellW + gap), y }));
      y += Math.max(...line.map((k) => k.h)) + gap;
    }
    h = y - gap - f.y + PAD;
    w = Math.max(f.w, cellW + PAD * 2);
  }
  targets.push({ it: f, x: f.x, y: f.y, w, h });
  animateTo(targets, animate ? 240 : 0);
}

/** moves and resizes the frame around its items (free-layout frames) */
export function fitFrame(f: FrameItem): void {
  const kids = childrenOf(f.id);
  if (!kids.length) return;
  const minX = Math.min(...kids.map((k) => k.x));
  const minY = Math.min(...kids.map((k) => k.y));
  const maxX = Math.max(...kids.map((k) => k.x + k.w));
  const maxY = Math.max(...kids.map((k) => k.y + k.h));
  animateTo([{ it: f, x: minX - PAD, y: minY - HEAD - PAD, w: maxX - minX + PAD * 2, h: maxY - minY + HEAD + PAD * 2 }]);
}

export function toggleDrawer(f: FrameItem): void {
  if (f.open) {
    f.openH = f.h;
    f.open = false;
    f.h = HEAD + 6;
  } else {
    f.open = true;
    f.h = Math.max(80, f.openH);
  }
  hooks.moveItem(f.id);
  board().items.forEach((i) => hooks.repaintItem(i.id));
  hooks.renderLinks();
  saveBoards();
}

/* ---------- membership ---------- */
export function containerAt(it: Item): Container | null {
  if (isContainer(it)) return null;
  const cx = it.x + it.w / 2;
  const cy = it.y + it.h / 2;
  let best: Container | null = null;
  let bestArea = Infinity;
  for (const c of board().items) {
    if (!isContainer(c) || c.id === it.id) continue;
    if (c.kind === 'frame' && c.collapsible && !c.open) continue;
    let x = c.x;
    let y = c.y;
    let w = c.w;
    let h = c.h;
    if (c.kind === 'table') {
      const g = tableGeom(c);
      x += g.left;
      y += g.top;
      w = c.cols * c.cw;
      h = g.h - g.top;
    }
    if (cx >= x && cx <= x + w && cy >= y && cy <= y + h && w * h < bestArea) {
      best = c;
      bestArea = w * h;
    }
  }
  return best;
}

export function relayout(id: string | null, animate = true): void {
  if (!id) return;
  const c = byId(id);
  if (!c) return;
  if (c.kind === 'table') layoutTable(c, animate);
  else if (c.kind === 'frame') layoutFrame(c, animate);
}

/** called after an item was dropped or created: join (or leave) the container under it */
export function reparent(it: Item): void {
  if (isContainer(it)) return;
  const oldId = it.parent;
  const c = containerAt(it);
  it.parent = c ? c.id : null;
  it.cell = c && c.kind === 'table' ? cellAt(c, it.x + it.w / 2, it.y + it.h / 2) ?? [0, 0] : null;
  if (oldId && oldId !== it.parent) relayout(oldId);
  if (it.parent) relayout(it.parent);
  hooks.repaintItem(it.id);
  if (c) hooks.repaintItem(c.id);
  if (oldId) hooks.repaintItem(oldId);
  saveBoards();
}

/** a frame or table created on top of existing items takes in the ones that sit inside it */
export function adoptItems(c: Container): void {
  let any = false;
  for (const it of board().items) {
    if (isContainer(it) || containerAt(it)?.id !== c.id) continue;
    it.parent = c.id;
    it.cell = c.kind === 'table' ? cellAt(c, it.x + it.w / 2, it.y + it.h / 2) ?? [0, 0] : null;
    hooks.repaintItem(it.id);
    any = true;
  }
  if (any) relayout(c.id);
  hooks.repaintItem(c.id);
}

/** deleting a frame or table keeps its contents */
export function releaseChildren(id: string): void {
  for (const k of childrenOf(id)) {
    k.parent = null;
    k.cell = null;
    hooks.repaintItem(k.id);
  }
}

/* ---------- tables: structure ---------- */
export function resizeTable(t: TableItem, rows: number, cols: number): void {
  t.rows = Math.min(20, Math.max(1, rows));
  t.cols = Math.min(12, Math.max(1, cols));
  normalizeTable(t);
  layoutTable(t);
  saveBoards();
}

/* ---------- trees (parent -> child links) ---------- */
export function childIds(id: string): string[] {
  const b = board();
  return b.links.filter((l) => l.from === id && l.to !== id && b.items.some((i) => i.id === l.to)).map((l) => l.to);
}
export function rootOf(id: string): string {
  const b = board();
  const seen = new Set<string>([id]);
  let cur = id;
  for (;;) {
    const up = b.links.find((l) => l.to === cur && !seen.has(l.from));
    if (!up) return cur;
    seen.add(up.from);
    cur = up.from;
  }
}

/** Lays the tree below `rootId` out neatly; the root stays where it is. */
export function tidyTree(rootId: string, dir: 'right' | 'down'): void {
  const root = byId(rootId);
  if (!root) return;
  const GAP_MAIN = 80;
  const GAP_CROSS = 28;
  const tree = new Map<string, string[]>();
  const depthOf = new Map<string, number>();
  const build = (id: string, d: number): void => {
    depthOf.set(id, d);
    const kids = childIds(id).filter((k) => !depthOf.has(k));
    tree.set(id, kids);
    kids.forEach((k) => build(k, d + 1));
  };
  build(rootId, 0);

  const mainOf = (it: Item): number => (dir === 'right' ? it.w : it.h);
  const crossOf = (it: Item): number => (dir === 'right' ? it.h : it.w);
  const depthMain: number[] = [];
  for (const [id, d] of depthOf) depthMain[d] = Math.max(depthMain[d] ?? 0, mainOf(byId(id) as Item));
  const mainStart: number[] = [];
  depthMain.reduce((acc, m, d) => {
    mainStart[d] = acc;
    return acc + m + GAP_MAIN;
  }, 0);

  const size = new Map<string, number>();
  const measure = (id: string): number => {
    const kids = tree.get(id) ?? [];
    const own = crossOf(byId(id) as Item);
    const total = kids.length ? kids.reduce((s, k) => s + measure(k), 0) + GAP_CROSS * (kids.length - 1) : 0;
    const v = Math.max(own, total);
    size.set(id, v);
    return v;
  };
  measure(rootId);

  const centre = new Map<string, number>();
  const place = (id: string, start: number): void => {
    const kids = tree.get(id) ?? [];
    if (!kids.length) {
      centre.set(id, start + (size.get(id) as number) / 2);
      return;
    }
    let s = start;
    for (const k of kids) {
      place(k, s);
      s += (size.get(k) as number) + GAP_CROSS;
    }
    centre.set(id, ((centre.get(kids[0]) as number) + (centre.get(kids[kids.length - 1]) as number)) / 2);
  };
  place(rootId, 0);

  const rootCentre = centre.get(rootId) as number;
  const rootCross = dir === 'right' ? root.y + root.h / 2 : root.x + root.w / 2;
  const rootMain = dir === 'right' ? root.x : root.y;
  const targets: Target[] = [];
  for (const [id, d] of depthOf) {
    if (id === rootId) continue;
    const it = byId(id) as Item;
    const cross = rootCross + ((centre.get(id) as number) - rootCentre) - crossOf(it) / 2;
    const main = rootMain + mainStart[d];
    targets.push(dir === 'right' ? { it, x: main, y: cross } : { it, x: cross, y: main });
  }
  animateTo(targets, 320);
}
