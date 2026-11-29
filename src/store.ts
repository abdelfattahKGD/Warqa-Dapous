import type { Board, BoardsData, Item, Link, Settings } from './types';

export const SCHEMA = 3;
export const COLORS = ['#FFE680', '#FFB8C6', '#B8F0D0', '#BBD7FF', '#E3D1FF', '#FFD3A8'];
export const uid = (): string => Math.random().toString(36).slice(2, 10);

export const app: { data: BoardsData; settings: Settings } = {
  data: { v: SCHEMA, boards: [], active: '' },
  settings: defaultSettings()
};

// late-bound callbacks so modules never import each other in a cycle
export const hooks = {
  renderPanel: (): void => {},
  renderTabs: (): void => {}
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
    noteColor: COLORS[0]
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
    noteColor: typeof r.noteColor === 'string' && /^#[0-9a-f]{6}$/i.test(r.noteColor) ? r.noteColor : d.noteColor
  };
}

/* ---------- data migration / validation ---------- */
const num = (v: unknown, d: number): number => (typeof v === 'number' && isFinite(v) ? v : d);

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
    zi: num(r.zi, 1)
  };
  if (r.kind === 'image') {
    if (typeof r.src !== 'string' || !r.src.startsWith('data:image/')) return null;
    return { ...base, kind: 'image', src: r.src, ar: num(r.ar, base.h / base.w) };
  }
  if (r.kind === 'note' || r.kind === undefined) {
    return {
      ...base,
      kind: 'note',
      text: String(r.text ?? ''),
      color: typeof r.color === 'string' && /^#[0-9a-f]{6}$/i.test(r.color) ? r.color : COLORS[0]
    };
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
