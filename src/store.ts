import type { Board, BoardsData, HAlign, Item, Link, Settings, TextFields, VAlign } from './types';
import { isShape } from './shapes';
import { sanitizeHtml, textToHtml } from './richtext';

export const SCHEMA = 4;
export const COLORS = ['#FFE680', '#FFB8C6', '#B8F0D0', '#BBD7FF', '#E3D1FF', '#FFD3A8'];
export const uid = (): string => Math.random().toString(36).slice(2, 10);

export const app: { data: BoardsData; settings: Settings } = {
  data: { v: SCHEMA, boards: [], active: '' },
  settings: defaultSettings()
};

// late-bound callbacks so modules never import each other in a cycle
export const hooks = {
  renderPanel: (): void => {},
  renderTabs: (): void => {},
  repaintItem: (_id: string): void => {},
  moveItem: (_id: string): void => {},
  renderLinks: (): void => {},
  rebuild: (_id: string): void => {}
};

export const board = (): Board => app.data.boards.find((b) => b.id === app.data.active) as Board;
export const newBoard = (name: string): Board => ({ id: uid(), name, view: { x: 0, y: 0, z: 1 }, items: [], links: [] });

/* ---------- saving ---------- */
let timer: number | undefined;
export function saveBoards(): void {
  window.clearTimeout(timer);
  timer = window.setTimeout(flushBoards, 300);
}
export function flushBoards(): void {
  if (timer === undefined) return;
  window.clearTimeout(timer);
  timer = undefined;
  void window.pinvas.save('boards', app.data);
}
window.addEventListener('beforeunload', flushBoards);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') flushBoards();
});
export function saveSettings(): void {
  void window.pinvas.save('settings', app.settings);
}

/* ---------- settings ---------- */
export function defaultSettings(): Settings {
  return {
    lang: navigator.language.toLowerCase().startsWith('ar') ? 'ar' : 'en',
    theme: 'system',
    grid: 'dots',
    snap: false,
    animations: true,
    noteColor: COLORS[0],
    fontFamily: '',
    fontSize: 14,
    recent: []
  };
}
export function mergeSettings(raw: unknown): Settings {
  const d = defaultSettings();
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const pick = <T extends string>(v: unknown, allowed: readonly T[], fallback: T): T =>
    allowed.includes(v as T) ? (v as T) : fallback;
  return {
    lang: pick(r.lang, ['ar', 'en'] as const, d.lang),
    theme: pick(r.theme, ['system', 'light', 'dark'] as const, d.theme),
    grid: pick(r.grid, ['dots', 'lines', 'none'] as const, d.grid),
    snap: typeof r.snap === 'boolean' ? r.snap : d.snap,
    animations: typeof r.animations === 'boolean' ? r.animations : d.animations,
    noteColor: typeof r.noteColor === 'string' && /^#[0-9a-f]{6}$/i.test(r.noteColor) ? r.noteColor : d.noteColor,
    fontFamily: safeFont(r.fontFamily),
    fontSize: Math.min(96, Math.max(8, num(r.fontSize, d.fontSize))),
    recent: Array.isArray(r.recent) ? r.recent.filter((c): c is string => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)).slice(0, 8) : []
  };
}

/* ---------- data migration / validation ---------- */
const num = (v: unknown, d: number): number => (typeof v === 'number' && isFinite(v) ? v : d);
const safeFont = (v: unknown): string => (typeof v === 'string' && /^[\p{L}\p{N}\s-]{0,60}$/u.test(v) ? v : '');
const hex6 = (v: unknown): string => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : '');

export function newTextFields(fs: number, text = ''): TextFields {
  return { html: textToHtml(text), text, fs, ff: app.settings.fontFamily, tc: '', ta: 'start', va: 'top', bold: false, italic: false, underline: false, strike: false };
}

function cleanText(r: Record<string, unknown>, fs: number): TextFields {
  const text = String(r.text ?? '');
  const pick = <T extends string>(v: unknown, allowed: readonly T[], d: T): T => (allowed.includes(v as T) ? (v as T) : d);
  return {
    html: typeof r.html === 'string' ? sanitizeHtml(r.html) : textToHtml(text),
    text,
    fs: Math.min(200, Math.max(8, num(r.fs, fs))),
    ff: safeFont(r.ff),
    tc: hex6(r.tc),
    ta: pick<HAlign>(r.ta, ['start', 'center', 'end'], 'start'),
    va: pick<VAlign>(r.va, ['top', 'middle', 'bottom'], 'top'),
    bold: !!r.bold,
    italic: !!r.italic,
    underline: !!r.underline,
    strike: !!r.strike
  };
}

function cleanItem(raw: unknown): Item | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const base = {
    id: String(r.id ?? uid()),
    x: num(r.x, 0),
    y: num(r.y, 0),
    w: Math.max(40, num(r.w, 200)),
    h: Math.max(40, num(r.h, 150)),
    pinned: !!r.pinned,
    zi: num(r.zi, 1),
    parent: typeof r.parent === 'string' ? r.parent : null,
    cell: Array.isArray(r.cell) && r.cell.length === 2 && r.cell.every((n) => Number.isInteger(n) && n >= 0) ? ([r.cell[0], r.cell[1]] as [number, number]) : null
  };
  if (r.kind === 'image') {
    if (typeof r.src !== 'string' || !r.src.startsWith('data:image/')) return null;
    return { ...base, kind: 'image', src: r.src, ar: num(r.ar, base.h / base.w) };
  }
  if (r.kind === 'frame') {
    const open = r.open !== false;
    return {
      ...base, kind: 'frame', title: String(r.title ?? '').slice(0, 80), color: hex6(r.color) || '#4F46E5', dashed: !!r.dashed,
      layout: (['none', 'row', 'column', 'grid'] as const).includes(r.layout as never) ? (r.layout as 'none') : 'none',
      gap: Math.min(80, Math.max(0, num(r.gap, 16))), collapsible: !!r.collapsible, open, openH: Math.max(80, num(r.openH, base.h))
    };
  }
  if (r.kind === 'table') {
    const rows = Math.min(20, Math.max(1, Math.round(num(r.rows, 1))));
    const cols = Math.min(12, Math.max(1, Math.round(num(r.cols, 3))));
    const labels = (v: unknown, n: number, prefix: string): string[] =>
      Array.from({ length: n }, (_, i) => (Array.isArray(v) && typeof v[i] === 'string' ? (v[i] as string).slice(0, 60) : `${prefix} ${i + 1}`));
    const rh = Math.min(600, Math.max(60, num(r.rh, 140)));
    return {
      ...base, kind: 'table', title: String(r.title ?? '').slice(0, 80), color: hex6(r.color) || '#64748B', rows, cols,
      cw: Math.min(600, Math.max(120, num(r.cw, 230))), rh,
      colLabels: labels(r.colLabels, cols, 'Column'), rowLabels: labels(r.rowLabels, rows, 'Row'),
      showRowLabels: !!r.showRowLabels,
      rowH: Array.from({ length: rows }, (_, i) => (Array.isArray(r.rowH) && typeof r.rowH[i] === 'number' ? Math.max(rh, r.rowH[i] as number) : rh))
    };
  }
  if (r.kind === 'text') return { ...base, kind: 'text', ...cleanText(r, 20) };
  if (r.kind === 'note' || r.kind === undefined) {
    return { ...base, kind: 'note', color: hex6(r.color) || COLORS[0], shape: isShape(r.shape) ? r.shape : 'rect', ...cleanText(r, 14) };
  }
  return null;
}

/** Accepts data from v0.1 (notes only), v0.2 (items + links) and the current schema. */
export function migrate(raw: unknown): BoardsData | null {
  const r = raw as { boards?: unknown; active?: unknown } | null;
  if (!r || !Array.isArray(r.boards) || r.boards.length === 0) return null;
  const boards: Board[] = [];
  for (const b of r.boards as Record<string, unknown>[]) {
    if (!b || typeof b !== 'object') continue;
    const rawItems = Array.isArray(b.items) ? b.items : Array.isArray(b.notes) ? (b.notes as unknown[]).map((n) => ({ kind: 'note', ...(n as object) })) : [];
    const items = rawItems.map(cleanItem).filter((i): i is Item => i !== null);
    const ids = new Set(items.map((i) => i.id));
    const holders = new Map(items.filter((i) => i.kind === 'frame' || i.kind === 'table').map((i) => [i.id, i]));
    for (const it of items) {
      const p = it.parent ? holders.get(it.parent) : undefined;
      if (!p || it.kind === 'frame' || it.kind === 'table') {
        it.parent = null;
        it.cell = null;
      } else if (p.kind === 'table') {
        const c = it.cell ?? [0, 0];
        it.cell = [Math.min(c[0], p.rows - 1), Math.min(c[1], p.cols - 1)];
      } else it.cell = null;
    }
    const links: Link[] = (Array.isArray(b.links) ? b.links : [])
      .map((l: Record<string, unknown>) => ({ id: String(l?.id ?? uid()), from: String(l?.from), to: String(l?.to) }))
      .filter((l: Link) => ids.has(l.from) && ids.has(l.to));
    const v = (b.view ?? {}) as Record<string, unknown>;
    boards.push({
      id: String(b.id ?? uid()),
      name: String(b.name ?? 'Board'),
      view: { x: num(v.x, 0), y: num(v.y, 0), z: Math.min(3, Math.max(0.2, num(v.z, 1))) },
      items,
      links
    });
  }
  if (boards.length === 0) return null;
  const active = boards.some((b) => b.id === r.active) ? (r.active as string) : boards[0].id;
  return { v: SCHEMA, boards, active };
}
