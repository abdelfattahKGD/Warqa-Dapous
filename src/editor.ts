import { board, hooks, saveBoards } from './store';
import { applyFontSize, clearSavedRange, exec, fixMarkerSize, restoreRange, rgbToHex, saveRange, stripInline } from './richtext';
import type { HAlign, TextLike, VAlign } from './types';

let editing: string | null = null;
let pendingPx: number | null = null;

export const editingId = (): string | null => editing;
const rtOf = (id: string): HTMLElement | null => document.querySelector<HTMLElement>(`.item[data-id="${id}"] .rt`);
const itemOf = (id: string): TextLike | undefined => board().items.find((i): i is TextLike => i.id === id && (i.kind === 'note' || i.kind === 'text'));

export function commitText(it: TextLike, rt: HTMLElement): void {
  it.html = rt.innerHTML;
  it.text = rt.innerText;
  saveBoards();
}

/** typing after choosing a size with a collapsed caret creates the span later, on input */
export function fixPendingSize(rt: HTMLElement): void {
  if (pendingPx !== null && fixMarkerSize(rt, pendingPx)) pendingPx = null;
}

export function startEdit(id: string): void {
  if (editing === id) return;
  stopEdit();
  const el = document.querySelector<HTMLElement>(`.item[data-id="${id}"]`);
  const rt = rtOf(id);
  if (!el || !rt) return;
  editing = id;
  clearSavedRange();
  rt.contentEditable = 'true';
  el.classList.add('editing');
  rt.focus({ preventScroll: true });
  const r = document.createRange();
  r.selectNodeContents(rt);
  r.collapse(false);
  const s = window.getSelection();
  s?.removeAllRanges();
  s?.addRange(r);
  hooks.renderPanel();
}

export function stopEdit(): void {
  if (!editing) return;
  const id = editing;
  editing = null;
  pendingPx = null;
  const rt = rtOf(id);
  if (rt) {
    rt.contentEditable = 'false';
    rt.closest('.item')?.classList.remove('editing');
  }
  window.getSelection()?.removeAllRanges();
  hooks.renderPanel();
}

// remember the last selection inside the editor so side-panel clicks can reuse it
document.addEventListener('selectionchange', () => {
  if (!editing) return;
  const rt = rtOf(editing);
  if (rt) saveRange(rt);
});

function withSelection(it: TextLike, fn: (rt: HTMLElement) => void): void {
  const rt = rtOf(it.id);
  if (!rt) return;
  restoreRange(rt);
  fn(rt);
  saveRange(rt);
  commitText(it, rt);
}

type Toggle = 'b' | 'i' | 'u' | 's';
const CMD: Record<Toggle, string> = { b: 'bold', i: 'italic', u: 'underline', s: 'strikeThrough' };
const FLAG = { b: 'bold', i: 'italic', u: 'underline', s: 'strike' } as const;

export function toggleFormat(it: TextLike, k: Toggle): void {
  if (editing === it.id) {
    withSelection(it, () => exec(CMD[k]));
  } else {
    it[FLAG[k]] = !it[FLAG[k]];
    hooks.repaintItem(it.id);
    saveBoards();
  }
}

export function setSize(it: TextLike, px: number): void {
  px = Math.min(200, Math.max(8, Math.round(px)));
  if (editing === it.id) {
    withSelection(it, (rt) => {
      pendingPx = px;
      applyFontSize(rt, px);
    });
  } else {
    it.fs = px;
    const rt = rtOf(it.id);
    if (rt) {
      stripInline(rt, 'font-size');
      commitText(it, rt);
    }
    hooks.repaintItem(it.id);
    saveBoards();
  }
}

export function setFont(it: TextLike, name: string): void {
  if (editing === it.id && name) {
    withSelection(it, () => exec('fontName', name));
  } else {
    it.ff = name;
    const rt = rtOf(it.id);
    if (rt) {
      stripInline(rt, 'font-family');
      commitText(it, rt);
    }
    hooks.repaintItem(it.id);
    saveBoards();
  }
}

export function setColor(it: TextLike, hex: string): void {
  if (editing === it.id) {
    withSelection(it, () => exec('foreColor', hex));
  } else {
    it.tc = hex;
    const rt = rtOf(it.id);
    if (rt) {
      stripInline(rt, 'color');
      commitText(it, rt);
    }
    hooks.repaintItem(it.id);
    saveBoards();
  }
}

export function setAlign(it: TextLike, a: HAlign): void {
  it.ta = a;
  hooks.repaintItem(it.id);
  saveBoards();
}
export function setVAlign(it: TextLike, v: VAlign): void {
  it.va = v;
  hooks.repaintItem(it.id);
  saveBoards();
}

export interface FormatState {
  b: boolean;
  i: boolean;
  u: boolean;
  s: boolean;
  size: number;
  font: string;
  color: string;
}
const q = (cmd: string): boolean => {
  try {
    return document.queryCommandState(cmd);
  } catch {
    return false;
  }
};

/** What the side panel should show: the selection's formatting while editing, the note's otherwise. */
export function formatState(it: TextLike): FormatState {
  const rt = rtOf(it.id);
  if (editing === it.id && rt) {
    const sel = window.getSelection();
    let node: Node | null = sel && sel.rangeCount ? sel.getRangeAt(0).startContainer : null;
    if (node && node.nodeType === Node.TEXT_NODE) node = node.parentNode;
    const el = node instanceof HTMLElement && rt.contains(node) ? node : rt;
    const cs = getComputedStyle(el);
    return {
      b: q('bold'),
      i: q('italic'),
      u: q('underline'),
      s: q('strikeThrough'),
      size: Math.round(parseFloat(cs.fontSize)) || it.fs,
      font: it.ff && cs.fontFamily.includes(it.ff) ? it.ff : cs.fontFamily.split(',')[0].replace(/["']/g, '').trim(),
      color: rgbToHex(cs.color)
    };
  }
  const color = it.tc || (rt ? rgbToHex(getComputedStyle(rt).color) : '#1B1D22');
  return { b: it.bold, i: it.italic, u: it.underline, s: it.strike, size: it.fs, font: it.ff, color };
}
