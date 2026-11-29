import { app, board, hooks, migrate, newBoard, saveBoards, SCHEMA, uid } from './store';
import { t } from './i18n';
import { loadBoard } from './canvas';
import type { BoardsData } from './types';

const tabs = document.getElementById('tabs') as HTMLElement;

export function renderTabs(): void {
  tabs.innerHTML = '';
  for (const b of app.data.boards) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'tab' + (b.id === app.data.active ? ' on' : '');
    const name = document.createElement('span');
    name.textContent = b.name;
    name.dir = 'auto';
    el.appendChild(name);
    el.onclick = () => switchBoard(b.id);
    el.ondblclick = () => rename(b.id, name);
    if (b.id === app.data.active && app.data.boards.length > 1) {
      const x = document.createElement('span');
      x.className = 'x';
      x.textContent = '×';
      x.title = t('deleteBoardTitle');
      x.onclick = (ev) => {
        ev.stopPropagation();
        if (confirm(t('delBoardConfirm', { name: b.name }))) deleteBoard(b.id);
      };
      el.appendChild(x);
    }
    tabs.appendChild(el);
  }
}
hooks.renderTabs = renderTabs;

function rename(id: string, name: HTMLElement): void {
  const b = app.data.boards.find((x) => x.id === id);
  if (!b) return;
  const input = document.createElement('input');
  input.value = b.name;
  name.replaceWith(input);
  input.focus();
  input.select();
  input.onblur = () => {
    b.name = input.value.trim() || b.name;
    renderTabs();
    saveBoards();
  };
  input.onkeydown = (e) => {
    if (e.key === 'Enter') input.blur();
    if (e.key === 'Escape') {
      input.value = b.name;
      input.blur();
    }
  };
  input.onclick = (e) => e.stopPropagation();
}

export function switchBoard(id: string): void {
  if (id === app.data.active) return;
  app.data.active = id;
  loadBoard();
  saveBoards();
}
export function addBoard(): void {
  const b = newBoard(t('boardDefault') + ' ' + (app.data.boards.length + 1));
  app.data.boards.push(b);
  app.data.active = b.id;
  loadBoard();
  saveBoards();
}
function deleteBoard(id: string): void {
  app.data.boards = app.data.boards.filter((b) => b.id !== id);
  app.data.active = app.data.boards[0].id;
  loadBoard();
  saveBoards();
}

/* ---------- export / import ---------- */
export async function exportBoards(all: boolean): Promise<boolean> {
  const cur = board();
  const data: BoardsData = all ? app.data : { v: SCHEMA, boards: [cur], active: cur.id };
  const name = all ? 'waraqa-dabbous-all.json' : cur.name.replace(/[\\/:*?"<>|]/g, '_') + '.json';
  return window.pinvas.exportFile(name, JSON.stringify(data, null, 2));
}
/** returns the number of boards imported, 0 if cancelled, -1 if the file is invalid */
export async function importBoards(): Promise<number> {
  const text = await window.pinvas.importFile();
  if (text === null) return 0;
  try {
    const d = migrate(JSON.parse(text));
    if (!d) return -1;
    const fresh = d.boards.map((b) => ({ ...b, id: uid() }));
    app.data.boards.push(...fresh);
    app.data.active = fresh[0].id;
    loadBoard();
    saveBoards();
    return fresh.length;
  } catch {
    return -1;
  }
}
