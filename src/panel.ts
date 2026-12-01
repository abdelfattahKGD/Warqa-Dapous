import { board, COLORS, hooks, saveBoards } from './store';
import { t } from './i18n';
import { addBranch, deleteLink, isTextLike, itemById, label, mode, removeItem, repaintItem, reverseLink, sel, setLinkMode, tidySelected, togglePin } from './canvas';
import { fitFrame, layoutFrame, layoutTable, resizeTable, toggleDrawer } from './layout';
import { editingId, formatState, setAlign, setColor, setFont, setSize, setVAlign, toggleFormat } from './editor';
import { SHAPES, shapeIcon } from './shapes';
import { openColorPicker } from './colorpicker';
import { fontList } from './fonts';
import type { Key } from './i18n';
import type { FrameItem, HAlign, Layout, NoteItem, TableItem, TextLike, VAlign } from './types';

const panel = document.getElementById('panel') as HTMLElement;
const isolate = (s: string): string => '\u2068' + s + '\u2069'; // keep mixed-direction names from scrambling a sentence
const SIZES = [10, 12, 14, 16, 18, 20, 24, 28, 32, 40, 48, 64, 72, 96];

function mk<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = '', onclick?: () => void): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  if (onclick) {
    (e as HTMLElement).onclick = onclick;
    if (tag === 'button') (e as unknown as HTMLButtonElement).type = 'button';
  }
  return e;
}
function bdi(s: string): HTMLElement {
  const e = document.createElement('bdi');
  e.textContent = s;
  return e;
}
/** small square tool button; mousedown is cancelled so the text selection in the note survives the click */
function tool(html: string, title: string, onclick: () => void, cls = ''): HTMLButtonElement {
  const b = mk('button', 'tbtn ' + cls);
  b.innerHTML = html;
  b.title = title;
  b.setAttribute('aria-label', title);
  b.onmousedown = (e) => e.preventDefault();
  b.onclick = onclick;
  return b;
}
const field = (title: string, ...kids: HTMLElement[]): HTMLElement => {
  const f = mk('div', 'field');
  f.append(mk('h2', '', title), ...kids);
  return f;
};

const lines = (ys: number[], widths: number[], alignEnd: boolean): string =>
  `<svg width="18" height="18" viewBox="0 0 18 18" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">${ys
    .map((y, i) => {
      const w = widths[i];
      const x1 = alignEnd ? 16 - w : 2;
      return `<path d="M${x1} ${y}h${w}"/>`;
    })
    .join('')}</svg>`;
const ICON_H: Record<HAlign, string> = {
  start: lines([4, 9, 14], [12, 8, 12], false),
  center: `<svg width="18" height="18" viewBox="0 0 18 18" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 4h12M5 9h8M3 14h12"/></svg>`,
  end: lines([4, 9, 14], [12, 8, 12], true)
};
const vIcon = (y: number): string =>
  `<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="2" y="2" width="14" height="14" rx="2"/><path stroke-width="2.4" stroke-linecap="round" d="M5.5 ${y}h7"/></svg>`;
const ICON_V: Record<VAlign, string> = { top: vIcon(5.5), middle: vIcon(9), bottom: vIcon(12.5) };

/* references so the format buttons can follow the caret without rebuilding the panel */
let ui: { id: string; b: HTMLElement; i: HTMLElement; u: HTMLElement; s: HTMLElement; font: HTMLSelectElement; size: HTMLSelectElement; dot: HTMLElement } | null = null;

function ensureOption(select: HTMLSelectElement, value: string): void {
  if (![...select.options].some((o) => o.value === value)) {
    const o = document.createElement('option');
    o.value = value;
    o.textContent = value;
    select.appendChild(o);
  }
}

export function syncFormatUI(): void {
  if (!ui || editingId() !== ui.id) return;
  const it = itemById(ui.id);
  if (!it || !isTextLike(it)) return;
  const st = formatState(it);
  for (const [k, el] of [['b', ui.b], ['i', ui.i], ['u', ui.u], ['s', ui.s]] as const) {
    el.classList.toggle('on', st[k]);
    el.setAttribute('aria-pressed', String(st[k]));
  }
  ensureOption(ui.font, st.font);
  ui.font.value = st.font;
  ensureOption(ui.size, String(st.size));
  ui.size.value = String(st.size);
  ui.dot.style.background = st.color;
}
document.addEventListener('selectionchange', syncFormatUI);

function textControls(it: TextLike): HTMLElement[] {
  const st = formatState(it);

  const font = mk('select', 'sel');
  font.setAttribute('aria-label', t('fontLabel'));
  const add = (v: string, text: string): void => {
    const o = document.createElement('option');
    o.value = v;
    o.textContent = text;
    if (v) o.style.fontFamily = `"${v}"`;
    font.appendChild(o);
  };
  add('', t('defaultFont'));
  fontList.forEach((f) => add(f, f));
  ensureOption(font, st.font);
  font.value = st.font;
  font.onchange = () => setFont(it, font.value);

  const size = mk('select', 'sel size');
  size.setAttribute('aria-label', t('sizeLabel'));
  SIZES.forEach((n) => {
    const o = document.createElement('option');
    o.value = String(n);
    o.textContent = String(n);
    size.appendChild(o);
  });
  ensureOption(size, String(st.size));
  size.value = String(st.size);
  size.onchange = () => setSize(it, Number(size.value));
  const step = (d: number) => (): void => setSize(it, formatState(it).size + d);
  const sizeRow = mk('div', 'btnrow');
  sizeRow.append(tool('A−', t('sizeDown'), step(-2)), size, tool('A+', t('sizeUp'), step(2)));

  const fmt = (k: 'b' | 'i' | 'u' | 's', html: string, title: string): HTMLButtonElement => {
    const b = tool(html, title, () => {
      toggleFormat(it, k);
      syncFormatUI();
      if (editingId() !== it.id) renderPanel();
    });
    b.classList.toggle('on', st[k]);
    b.setAttribute('aria-pressed', String(st[k]));
    return b;
  };
  const bB = fmt('b', '<b>B</b>', t('bold'));
  const bI = fmt('i', '<i>I</i>', t('italic'));
  const bU = fmt('u', '<u>U</u>', t('underline'));
  const bS = fmt('s', '<s>S</s>', t('strike'));

  const dot = mk('i', 'dot');
  dot.style.background = st.color;
  const colorBtn = tool('', t('textColor'), () => openColorPicker(colorBtn, formatState(it).color, (hex) => setColor(it, hex), () => renderPanel()));
  colorBtn.appendChild(dot);

  ui = { id: it.id, b: bB, i: bI, u: bU, s: bS, font, size, dot };

  const fmtRow = mk('div', 'btnrow');
  fmtRow.append(bB, bI, bU, bS, colorBtn);
  const hRow = mk('div', 'btnrow');
  (['start', 'center', 'end'] as HAlign[]).forEach((a) => {
    const b = tool(ICON_H[a], t(a === 'start' ? 'alignStart' : a === 'center' ? 'alignCenter' : 'alignEnd'), () => {
      setAlign(it, a);
      renderPanel();
    });
    b.classList.toggle('on', it.ta === a);
    hRow.appendChild(b);
  });
  (['top', 'middle', 'bottom'] as VAlign[]).forEach((v) => {
    const b = tool(ICON_V[v], t(v === 'top' ? 'vTop' : v === 'middle' ? 'vMiddle' : 'vBottom'), () => {
      setVAlign(it, v);
      renderPanel();
    });
    b.classList.toggle('on', it.va === v);
    hRow.appendChild(b);
  });
  return [field(t('fontLabel'), font), field(t('sizeLabel'), sizeRow), fmtRow, hRow];
}

function noteControls(note: NoteItem): HTMLElement[] {
  const sw = mk('div', 'sw');
  for (const c of COLORS) {
    const b = mk('button', c.toLowerCase() === note.color.toLowerCase() ? 'on' : '', '', () => {
      note.color = c;
      repaintItem(note.id);
      renderPanel();
      saveBoards();
    });
    b.style.background = c;
    b.setAttribute('aria-label', t('colour', { c }));
    sw.appendChild(b);
  }
  const custom = mk('button', 'sw-custom', '+', () =>
    openColorPicker(custom, note.color, (hex) => {
      note.color = hex;
      repaintItem(note.id);
      saveBoards();
    }, () => renderPanel())
  );
  custom.title = t('customColor');
  custom.setAttribute('aria-label', t('customColor'));
  sw.appendChild(custom);

  const shapes = mk('div', 'shapes');
  for (const s of SHAPES) {
    const b = mk('button', 'tbtn' + (note.shape === s ? ' on' : ''));
    b.type = 'button';
    b.innerHTML = shapeIcon(s);
    const title = t(('shape_' + s) as Key);
    b.title = title;
    b.setAttribute('aria-label', title);
    b.onclick = () => {
      note.shape = s;
      repaintItem(note.id);
      renderPanel();
      saveBoards();
    };
    shapes.appendChild(b);
  }
  return [field(t('fill'), sw), field(t('shape'), shapes)];
}

const PALETTE = ['#4F46E5', '#F43F5E', '#16A34A', '#F59E0B', '#0EA5E9', '#64748B'];

function swatchRow(palette: string[], current: string, set: (hex: string) => void): HTMLElement {
  const sw = mk('div', 'sw');
  for (const c of palette) {
    const b = mk('button', c.toLowerCase() === current.toLowerCase() ? 'on' : '', '', () => {
      set(c);
      renderPanel();
    });
    b.style.background = c;
    b.setAttribute('aria-label', t('colour', { c }));
    sw.appendChild(b);
  }
  const custom = mk('button', 'sw-custom', '+', () => openColorPicker(custom, current, set, () => renderPanel()));
  custom.title = t('customColor');
  custom.setAttribute('aria-label', t('customColor'));
  sw.appendChild(custom);
  return sw;
}
const chip = (text: string, on: boolean, onclick: () => void): HTMLButtonElement => tool(text, text, onclick, 'wide' + (on ? ' on' : ''));
function stepper(value: number, min: number, max: number, onChange: (n: number) => void): HTMLElement {
  const row = mk('div', 'btnrow');
  row.append(
    tool('−', t('dec'), () => value > min && onChange(value - 1)),
    mk('span', 'stepval', String(value)),
    tool('+', t('inc'), () => value < max && onChange(value + 1))
  );
  return row;
}
function numberSelect(values: number[], current: number, onChange: (n: number) => void): HTMLSelectElement {
  const sel = mk('select', 'sel');
  for (const v of [...new Set([...values, current])].sort((a, b) => a - b)) {
    const o = document.createElement('option');
    o.value = String(v);
    o.textContent = String(v);
    sel.appendChild(o);
  }
  sel.value = String(current);
  sel.onchange = () => onChange(Number(sel.value));
  return sel;
}

function frameControls(f: FrameItem): HTMLElement[] {
  const out: HTMLElement[] = [];
  const touch = (): void => {
    repaintItem(f.id);
    saveBoards();
    renderPanel();
  };
  out.push(field(t('fill'), swatchRow(PALETTE, f.color, (hex) => {
    f.color = hex;
    repaintItem(f.id);
    saveBoards();
  })));
  const border = mk('div', 'btnrow');
  border.append(chip(t('borderSolid'), !f.dashed, () => { f.dashed = false; touch(); }), chip(t('borderDashed'), f.dashed, () => { f.dashed = true; touch(); }));
  out.push(field(t('border'), border));
  const layout = mk('div', 'btnrow');
  const modes: [Layout, Key][] = [['none', 'layoutNone'], ['row', 'layoutRow'], ['column', 'layoutColumn'], ['grid', 'layoutGrid']];
  for (const [l, k] of modes) {
    layout.appendChild(chip(t(k), f.layout === l, () => {
      f.layout = l;
      layoutFrame(f);
      touch();
    }));
  }
  out.push(field(t('layoutLabel'), layout));
  if (f.layout !== 'none') {
    out.push(field(t('gapLabel'), numberSelect([0, 8, 12, 16, 24, 32, 48], f.gap, (n) => {
      f.gap = n;
      layoutFrame(f);
      saveBoards();
    })));
  } else {
    out.push(mk('button', 'btn', t('fitContent'), () => fitFrame(f)));
  }
  if (f.collapsible) out.push(mk('button', 'btn', t(f.open ? 'closeDrawer' : 'openDrawer'), () => {
    toggleDrawer(f);
    renderPanel();
  }));
  return out;
}

function tableControls(tb: TableItem): HTMLElement[] {
  const out: HTMLElement[] = [];
  out.push(field(t('rowsLabel'), stepper(tb.rows, 1, 20, (n) => { resizeTable(tb, n, tb.cols); renderPanel(); })));
  out.push(field(t('colsLabel'), stepper(tb.cols, 1, 12, (n) => { resizeTable(tb, tb.rows, n); renderPanel(); })));
  out.push(field(t('cellWidth'), numberSelect([160, 200, 230, 260, 300, 360], tb.cw, (n) => {
    tb.cw = n;
    layoutTable(tb);
    saveBoards();
  })));
  out.push(chip(t('rowLabelsOn'), tb.showRowLabels, () => {
    tb.showRowLabels = !tb.showRowLabels;
    layoutTable(tb);
    saveBoards();
    renderPanel();
  }));
  out.push(field(t('fill'), swatchRow(PALETTE, tb.color, (hex) => {
    tb.color = hex;
    repaintItem(tb.id);
    saveBoards();
  })));
  return out;
}

function treeControls(id: string): HTMLElement {
  const row = mk('div', 'field');
  row.append(
    mk('h2', '', t('treeLabel')),
    mk('button', 'btn', t('addBranch'), () => addBranch(id)),
    mk('button', 'btn', t('tidyRight'), () => tidySelected('right')),
    mk('button', 'btn', t('tidyDown'), () => tidySelected('down'))
  );
  return row;
}

export function renderPanel(): void {
  panel.innerHTML = '';
  ui = null;
  const h = mk('h2');
  const p = mk('p');

  if (mode.linking) {
    h.textContent = t('connectItems');
    const from = mode.from ? itemById(mode.from) : undefined;
    p.textContent = from ? t('connectFrom', { name: isolate(label(from)) }) : t('connectPick');
    panel.append(h, p, mk('button', 'btn', t('cancel'), () => setLinkMode(false)));
    return;
  }

  const link = sel.link ? board().links.find((x) => x.id === sel.link) : undefined;
  if (link) {
    const a = itemById(link.from);
    const b = itemById(link.to);
    h.textContent = t('connection');
    p.dir = 'ltr';
    p.append(bdi(a ? label(a) : '?'), ' → ', bdi(b ? label(b) : '?'));
    panel.append(h, p, mk('button', 'btn', t('reverse'), () => reverseLink(link.id)), mk('button', 'btn danger', t('deleteConn'), () => deleteLink(link.id)));
    return;
  }

  const it = sel.id ? itemById(sel.id) : undefined;
  if (!it) {
    h.textContent = t('nothingSelected');
    p.textContent = t('hint');
    panel.append(h, p);
    return;
  }

  h.textContent =
    it.kind === 'image' ? t('image')
    : it.kind === 'text' ? t('freeText')
    : it.kind === 'frame' ? t(it.collapsible ? 'drawerDefault' : 'frameDefault')
    : it.kind === 'table' ? t('tableDefault')
    : t('stickyNote');
  panel.append(h);
  if (it.kind === 'note') panel.append(...noteControls(it));
  if (isTextLike(it)) panel.append(...textControls(it), treeControls(it.id));
  if (it.kind === 'frame') panel.append(...frameControls(it));
  if (it.kind === 'table') panel.append(...tableControls(it));
  panel.append(
    mk('button', 'btn', it.pinned ? t('unpin') : t('pin'), () => togglePin(it.id)),
    mk('button', 'btn', t('connectTo'), () => setLinkMode(true, it.id)),
    mk('button', 'btn danger', it.kind === 'image' ? t('deleteImage') : it.kind === 'text' ? t('deleteText') : it.kind === 'frame' ? t('deleteFrame') : it.kind === 'table' ? t('deleteTable') : t('deleteNote'), () => removeItem(it.id))
  );
}
hooks.renderPanel = renderPanel;
