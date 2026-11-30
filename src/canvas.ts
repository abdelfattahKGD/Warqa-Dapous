import { app, board, hooks, newTextFields, saveBoards, uid } from './store';
import { t } from './i18n';
import { edgePoint } from './shapes';
import { fontCss } from './fonts';
import { commitText, editingId, fixPendingSize, startEdit, stopEdit } from './editor';
import type { ImageItem, Item, NoteItem, TextItem, TextLike } from './types';

const NS = 'http://www.w3.org/2000/svg';
const GRID = 24;
const $ = (s: string): HTMLElement => document.querySelector(s) as HTMLElement;
const vp = $('#viewport');
const world = $('#world');
const layer = document.getElementById('linkLayer') as unknown as SVGGElement;

export const sel: { id: string | null; link: string | null } = { id: null, link: null };
export const mode: { linking: boolean; from: string | null } = { linking: false, from: null };
let zTop = 1;
let justLinked: string | null = null;

const motionOK = (): boolean => app.settings.animations && !matchMedia('(prefers-reduced-motion: reduce)').matches;
const snap = (v: number): number => (app.settings.snap ? Math.round(v / GRID) * GRID : v);
export const itemById = (id: string): Item | undefined => board().items.find((i) => i.id === id);
const elOf = (id: string): HTMLElement | null => world.querySelector<HTMLElement>(`.item[data-id="${id}"]:not(.leaving)`);
export const isTextLike = (it: Item): it is TextLike => it.kind !== 'image';

export function label(it: Item): string {
  if (it.kind === 'image') return t('image');
  return it.text.split('\n').find((l) => l.trim())?.trim().slice(0, 24) || t('emptyNote');
}

/* ---------- view (pan / zoom) ---------- */
export function applyView(): void {
  const v = board().view;
  world.style.transform = `translate(${v.x}px,${v.y}px) scale(${v.z})`;
  vp.style.backgroundPosition = `${v.x}px ${v.y}px`;
  vp.style.backgroundSize = `${GRID * v.z}px ${GRID * v.z}px`;
  $('#zLabel').textContent = Math.round(v.z * 100) + '%';
}
export function zoomAt(mx: number, my: number, factor: number): void {
  const v = board().view;
  const z = Math.min(3, Math.max(0.2, v.z * factor));
  v.x = mx - (mx - v.x) * (z / v.z);
  v.y = my - (my - v.y) * (z / v.z);
  v.z = z;
  applyView();
  saveBoards();
}
export const zoomCenter = (factor: number): void => zoomAt(vp.clientWidth / 2, vp.clientHeight / 2, factor);
export function resetView(): void {
  Object.assign(board().view, { x: 0, y: 0, z: 1 });
  applyView();
  saveBoards();
}
function toWorld(cx: number, cy: number): { x: number; y: number } {
  const r = vp.getBoundingClientRect();
  const v = board().view;
  return { x: (cx - r.left - v.x) / v.z, y: (cy - r.top - v.y) / v.z };
}
function viewCenter(): { x: number; y: number } {
  const r = vp.getBoundingClientRect();
  return toWorld(r.left + r.width / 2, r.top + r.height / 2);
}

vp.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    const r = vp.getBoundingClientRect();
    zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * 0.0015));
  },
  { passive: false }
);

vp.addEventListener('pointerdown', (e) => {
  if (e.target !== vp && e.target !== world) return;
  if (mode.linking) {
    setLinkMode(false);
    return;
  }
  select(null);
  const v = board().view;
  const s = { x: e.clientX, y: e.clientY, vx: v.x, vy: v.y };
  vp.setPointerCapture(e.pointerId);
  vp.classList.add('panning');
  const mv = (ev: PointerEvent): void => {
    v.x = s.vx + ev.clientX - s.x;
    v.y = s.vy + ev.clientY - s.y;
    applyView();
  };
  const up = (): void => {
    vp.removeEventListener('pointermove', mv);
    vp.removeEventListener('pointerup', up);
    vp.classList.remove('panning');
    saveBoards();
  };
  vp.addEventListener('pointermove', mv);
  vp.addEventListener('pointerup', up);
});
vp.addEventListener('dblclick', (e) => {
  if (mode.linking || (e.target !== vp && e.target !== world)) return;
  const p = toWorld(e.clientX, e.clientY);
  addNote(p.x - 100, p.y - 14);
});

/* ---------- painting ---------- */
function paintGeometry(it: Item, el: HTMLElement): void {
  Object.assign(el.style, { left: it.x + 'px', top: it.y + 'px', width: it.w + 'px', height: it.h + 'px', zIndex: String(it.zi || 1) });
}
function paint(it: Item, el: HTMLElement): void {
  paintGeometry(it, el);
  el.classList.toggle('pinned', it.pinned);
  el.classList.toggle('selected', it.id === sel.id);
  el.classList.toggle('src', mode.linking && it.id === mode.from);
  const pin = el.querySelector('.pin') as HTMLElement;
  pin.setAttribute('aria-pressed', String(it.pinned));
  pin.title = it.pinned ? t('unpin') : t('pin');
  if (it.kind === 'image') return;

  const rt = el.querySelector('.rt') as HTMLElement;
  const body = el.querySelector('.body') as HTMLElement;
  rt.style.fontSize = it.fs + 'px';
  rt.style.fontFamily = fontCss(it.ff);
  rt.style.color = it.tc;
  rt.style.textAlign = it.ta;
  rt.style.fontWeight = it.bold ? '700' : '';
  rt.style.fontStyle = it.italic ? 'italic' : '';
  rt.style.textDecoration = [it.underline ? 'underline' : '', it.strike ? 'line-through' : ''].filter(Boolean).join(' ');
  body.style.alignContent = { top: 'start', middle: 'center', bottom: 'end' }[it.va];
  if (it.kind === 'note') {
    el.dataset.shape = it.shape;
    (el.querySelector('.shape') as HTMLElement).style.background = it.color;
  }
}
export function repaintAll(): void {
  board().items.forEach((i) => {
    const el = elOf(i.id);
    if (el) paint(i, el);
  });
}
export function repaintItem(id: string): void {
  const it = itemById(id);
  const el = elOf(id);
  if (it && el) paint(it, el);
}
hooks.repaintItem = repaintItem;

export function relabel(): void {
  repaintAll();
  world.querySelectorAll<HTMLElement>('.rt').forEach((rt) => {
    rt.dataset.ph = rt.closest('.note') ? t('placeholder') : t('textPlaceholder');
  });
}

/* ---------- items ---------- */
function drag(e: PointerEvent, el: HTMLElement, onMove: (dx: number, dy: number) => void): void {
  const sx = e.clientX;
  const sy = e.clientY;
  const z = board().view.z;
  el.setPointerCapture(e.pointerId);
  el.classList.add('dragging');
  const mv = (ev: PointerEvent): void => onMove((ev.clientX - sx) / z, (ev.clientY - sy) / z);
  const up = (): void => {
    el.removeEventListener('pointermove', mv);
    el.removeEventListener('pointerup', up);
    el.classList.remove('dragging');
    saveBoards();
  };
  el.addEventListener('pointermove', mv);
  el.addEventListener('pointerup', up);
}

function createItemEl(it: Item, animate = false): HTMLElement {
  const el = document.createElement('div');
  el.className = 'item ' + it.kind;
  el.dataset.id = it.id;
  if (it.kind === 'image') {
    el.innerHTML = '<button class="pin" type="button"></button><img draggable="false" alt=""><div class="grip"></div>';
    (el.querySelector('img') as HTMLImageElement).src = it.src;
  } else {
    el.innerHTML =
      (it.kind === 'note' ? '<div class="shape"></div>' : '') +
      '<button class="pin" type="button"></button><div class="body"><div class="rt" contenteditable="false" spellcheck="false" dir="auto"></div></div><div class="grip"></div>';
    const rt = el.querySelector('.rt') as HTMLElement;
    rt.innerHTML = it.html;
    rt.dataset.ph = it.kind === 'note' ? t('placeholder') : t('textPlaceholder');
    const item = it;
    rt.addEventListener('input', () => {
      if (rt.textContent === '') rt.innerHTML = '';
      fixPendingSize(rt);
      commitText(item, rt);
    });
    rt.addEventListener('paste', (e) => {
      e.preventDefault(); // plain text only, so pasted web pages can't bring their own styles
      document.execCommand('insertText', false, e.clipboardData?.getData('text/plain') ?? '');
    });
    (el.querySelector('.body') as HTMLElement).addEventListener('pointerdown', () => {
      if (editingId() === item.id) rt.focus({ preventScroll: true });
    });
    el.addEventListener('dblclick', () => {
      if (!mode.linking) startEdit(item.id);
    });
  }

  const pin = el.querySelector('.pin') as HTMLElement;
  pin.addEventListener('animationend', () => pin.classList.remove('stamp'));
  pin.addEventListener('click', () => togglePin(it.id));

  el.addEventListener('pointerdown', (e) => {
    if (mode.linking) return;
    select(it.id);
    const target = e.target as HTMLElement;
    if (it.pinned || target.closest('.pin') || target.closest('.grip') || editingId() === it.id) return;
    const o = { x: it.x, y: it.y };
    drag(e, el, (dx, dy) => {
      it.x = snap(o.x + dx);
      it.y = snap(o.y + dy);
      paintGeometry(it, el);
      renderLinks();
    });
  });
  (el.querySelector('.grip') as HTMLElement).addEventListener('pointerdown', (e) => {
    if (it.pinned) return;
    e.stopPropagation();
    select(it.id);
    const o = { w: it.w, h: it.h };
    drag(e, el, (dx, dy) => {
      if (it.kind === 'image') {
        it.w = Math.max(80, snap(o.w + dx));
        it.h = it.w * it.ar;
      } else {
        it.w = Math.max(it.kind === 'text' ? 60 : 120, snap(o.w + dx));
        it.h = Math.max(it.kind === 'text' ? 32 : 90, snap(o.h + dy));
      }
      paintGeometry(it, el);
      renderLinks();
    });
  });

  paint(it, el);
  if (animate && motionOK()) {
    el.classList.add('enter');
    el.addEventListener('animationend', () => el.classList.remove('enter'), { once: true });
  }
  world.appendChild(el);
  return el;
}

function place(x: number | undefined, y: number | undefined, w: number, h: number): { x: number; y: number } {
  if (x !== undefined && y !== undefined) return { x: snap(x), y: snap(y) };
  const c = viewCenter();
  return { x: snap(c.x - w / 2), y: snap(c.y - h / 2) };
}

export function addNote(x?: number, y?: number): void {
  const p = place(x, y, 200, 170);
  const it: NoteItem = {
    id: uid(), kind: 'note', ...p, w: 200, h: 170, pinned: false, zi: ++zTop,
    color: app.settings.noteColor, shape: 'rect',
    ...newTextFields(app.settings.fontSize)
  };
  board().items.push(it);
  createItemEl(it, true);
  select(it.id);
  startEdit(it.id);
  saveBoards();
}
export function addTextBox(x?: number, y?: number): void {
  const p = place(x, y, 240, 56);
  const it: TextItem = {
    id: uid(), kind: 'text', ...p, w: 240, h: 56, pinned: false, zi: ++zTop,
    ...newTextFields(Math.max(app.settings.fontSize + 6, 20))
  };
  board().items.push(it);
  createItemEl(it, true);
  select(it.id);
  startEdit(it.id);
  saveBoards();
}

const readDataUrl = (f: File): Promise<string> =>
  new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result as string);
    r.onerror = () => rej(r.error);
    r.readAsDataURL(f);
  });
const loadImg = (src: string): Promise<HTMLImageElement> =>
  new Promise((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = () => rej(new Error('bad image'));
    i.src = src;
  });

export async function addImageFile(file: File, at?: { x: number; y: number }): Promise<void> {
  if (!file.type.startsWith('image/')) return;
  try {
    const img = await loadImg(await readDataUrl(file));
    if (!img.naturalWidth) return;
    const s = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * s);
    c.height = Math.round(img.naturalHeight * s);
    (c.getContext('2d') as CanvasRenderingContext2D).drawImage(img, 0, 0, c.width, c.height);
    const w = Math.min(320, c.width);
    const ar = c.height / c.width;
    const p = at ?? viewCenter();
    const it: ImageItem = { id: uid(), kind: 'image', x: snap(p.x - w / 2), y: snap(p.y - (w * ar) / 2), w, h: w * ar, ar, src: c.toDataURL('image/webp', 0.88), pinned: false, zi: ++zTop };
    board().items.push(it);
    createItemEl(it, true);
    select(it.id);
    saveBoards();
  } catch {
    /* unreadable image: ignore */
  }
}
document.addEventListener('paste', async (e) => {
  const files = [...(e.clipboardData?.files ?? [])].filter((f) => f.type.startsWith('image/'));
  if (!files.length) return;
  e.preventDefault();
  for (const f of files) await addImageFile(f);
});
vp.addEventListener('dragover', (e) => e.preventDefault());
vp.addEventListener('drop', async (e) => {
  e.preventDefault();
  let p = toWorld(e.clientX, e.clientY);
  for (const f of [...(e.dataTransfer?.files ?? [])]) {
    await addImageFile(f, { ...p });
    p = { x: p.x + 30, y: p.y + 30 };
  }
});

export function togglePin(id: string): void {
  const it = itemById(id);
  const el = elOf(id);
  if (!it || !el) return;
  it.pinned = !it.pinned;
  paint(it, el);
  if (it.pinned && motionOK()) {
    const pin = el.querySelector('.pin') as HTMLElement;
    pin.classList.remove('stamp');
    void pin.offsetWidth; // restart the animation
    pin.classList.add('stamp');
  }
  hooks.renderPanel();
  saveBoards();
}
export function removeItem(id: string): void {
  if (editingId() === id) stopEdit();
  const b = board();
  b.items = b.items.filter((i) => i.id !== id);
  b.links = b.links.filter((l) => l.from !== id && l.to !== id);
  const el = elOf(id);
  if (el) {
    if (motionOK()) {
      el.classList.add('leaving');
      window.setTimeout(() => el.remove(), 170);
    } else el.remove();
  }
  select(null);
  saveBoards();
}

export function select(id: string | null): void {
  if (sel.id === id && sel.link === null) return;
  if (editingId() && editingId() !== id) stopEdit();
  sel.id = id;
  sel.link = null;
  if (id) {
    const it = itemById(id);
    if (it) it.zi = ++zTop;
  }
  repaintAll();
  renderLinks();
  hooks.renderPanel();
}
export function selectLink(id: string | null): void {
  stopEdit();
  sel.id = null;
  sel.link = id;
  repaintAll();
  renderLinks();
  hooks.renderPanel();
}

/* ---------- connections ---------- */
export function renderLinks(): void {
  layer.innerHTML = '';
  for (const l of board().links) {
    const a = itemById(l.from);
    const b = itemById(l.to);
    if (!a || !b) continue;
    const p1 = edgePoint(a, b.x + b.w / 2, b.y + b.h / 2);
    const p2 = edgePoint(b, a.x + a.w / 2, a.y + a.h / 2);
    const d = `M${p1.x} ${p1.y}L${p2.x} ${p2.y}`;
    const on = l.id === sel.link;
    const line = document.createElementNS(NS, 'path');
    line.setAttribute('d', d);
    line.setAttribute('fill', 'none');
    line.setAttribute('stroke', on ? '#F43F5E' : '#4F46E5');
    line.setAttribute('stroke-width', on ? '3.5' : '2.5');
    line.setAttribute('marker-end', on ? 'url(#arrowSel)' : 'url(#arrow)');
    const hit = document.createElementNS(NS, 'path');
    hit.setAttribute('d', d);
    hit.setAttribute('fill', 'none');
    hit.setAttribute('stroke', 'transparent');
    hit.setAttribute('stroke-width', '16');
    hit.setAttribute('class', 'hit');
    hit.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      if (mode.linking) setLinkMode(false);
      selectLink(l.id);
    });
    layer.append(line, hit);
    if (justLinked === l.id) {
      justLinked = null;
      if (motionOK()) {
        line.setAttribute('pathLength', '1');
        line.style.strokeDasharray = '1';
        line.style.strokeDashoffset = '1';
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            line.style.transition = 'stroke-dashoffset .35s ease-out';
            line.style.strokeDashoffset = '0';
          })
        );
        line.addEventListener('transitionend', () => {
          line.style.strokeDasharray = '';
        }, { once: true });
      }
    }
  }
}
export function deleteLink(id: string): void {
  const b = board();
  b.links = b.links.filter((l) => l.id !== id);
  selectLink(null);
  saveBoards();
}
export function reverseLink(id: string): void {
  const l = board().links.find((x) => x.id === id);
  if (!l) return;
  [l.from, l.to] = [l.to, l.from];
  renderLinks();
  hooks.renderPanel();
  saveBoards();
}

export function setLinkMode(on: boolean, from: string | null = null): void {
  if (on) stopEdit();
  mode.linking = on;
  mode.from = on ? from : null;
  document.body.classList.toggle('linking', on);
  const btn = $('#linkTool');
  btn.classList.toggle('on', on);
  btn.setAttribute('aria-pressed', String(on));
  repaintAll();
  hooks.renderPanel();
}
function linkClick(id: string): void {
  if (!mode.from) {
    mode.from = id;
    repaintAll();
    hooks.renderPanel();
    return;
  }
  if (id === mode.from) {
    setLinkMode(false);
    return;
  }
  const b = board();
  let l = b.links.find((x) => x.from === mode.from && x.to === id);
  if (!l) {
    l = { id: uid(), from: mode.from, to: id };
    b.links.push(l);
    justLinked = l.id;
    saveBoards();
  }
  setLinkMode(false);
  selectLink(l.id);
}
// capture phase: a click on an item while linking must never edit or drag it
for (const type of ['pointerdown', 'mousedown']) {
  world.addEventListener(
    type,
    (e) => {
      if (!mode.linking) return;
      const el = (e.target as HTMLElement).closest<HTMLElement>('.item');
      if (!el) return;
      e.preventDefault();
      e.stopPropagation();
      if (type === 'pointerdown') linkClick(el.dataset.id as string);
    },
    true
  );
}

/* ---------- board loading ---------- */
export function loadBoard(): void {
  stopEdit();
  world.querySelectorAll('.item').forEach((el) => el.remove());
  sel.id = null;
  sel.link = null;
  mode.linking = false;
  mode.from = null;
  document.body.classList.remove('linking');
  $('#linkTool').classList.remove('on');
  zTop = Math.max(1, ...board().items.map((i) => i.zi || 1));
  board().items.forEach((it) => createItemEl(it));
  applyView();
  renderLinks();
  hooks.renderTabs();
  hooks.renderPanel();
  if (motionOK()) {
    world.classList.remove('board-enter');
    void world.offsetWidth;
    world.classList.add('board-enter');
  }
}
