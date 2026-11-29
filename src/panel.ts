import { board, COLORS, hooks, saveBoards } from './store';
import { t } from './i18n';
import { deleteLink, itemById, label, mode, removeItem, repaintAll, reverseLink, sel, setLinkMode, togglePin } from './canvas';
import type { NoteItem } from './types';

const panel = document.getElementById('panel') as HTMLElement;
const isolate = (s: string): string => '\u2068' + s + '\u2069'; // keep mixed-direction names from scrambling the sentence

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

export function renderPanel(): void {
  panel.innerHTML = '';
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

  h.textContent = it.kind === 'image' ? t('image') : t('stickyNote');
  panel.append(h);
  if (it.kind === 'note') {
    const note: NoteItem = it;
    const sw = mk('div', 'sw');
    for (const c of COLORS) {
      const b = mk('button', c === note.color ? 'on' : '', '', () => {
        note.color = c;
        repaintAll();
        renderPanel();
        saveBoards();
      });
      b.style.background = c;
      b.setAttribute('aria-label', t('colour', { c }));
      sw.appendChild(b);
    }
    panel.append(sw);
  }
  panel.append(
    mk('button', 'btn', it.pinned ? t('unpin') : t('pin'), () => togglePin(it.id)),
    mk('button', 'btn', t('connectTo'), () => setLinkMode(true, it.id)),
    mk('button', 'btn danger', it.kind === 'image' ? t('deleteImage') : t('deleteNote'), () => removeItem(it.id))
  );
}
hooks.renderPanel = renderPanel;
