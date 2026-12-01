import './platform';
import { app, hooks, mergeSettings, migrate, newBoard, uid, COLORS } from './store';
import { setLang, t } from './i18n';
import { addBranch, addFrame, addImageFile, addNote, addTable, addTextBox, addTree, loadBoard, mode, removeItem, resetView, sel, deleteLink, setLinkMode, zoomCenter } from './canvas';
import { editingId, stopEdit } from './editor';
import { detectFonts } from './fonts';
import { renderPanel } from './panel';
import { addBoard, renderTabs } from './boards';
import { applySettings, initSettingsUI } from './settings';
import { initTitlebar } from './titlebar';
import type { BoardsData } from './types';

const $ = (id: string): HTMLElement => document.getElementById(id) as HTMLElement;

function firstRun(): BoardsData {
  const b = newBoard(t('boardDefault') + ' 1');
  const a = { id: uid(), kind: 'note' as const, x: 120, y: 100, w: 240, h: 190, color: COLORS[0], pinned: false, zi: 1, text: t('welcome1') };
  const c = { id: uid(), kind: 'note' as const, x: 480, y: 160, w: 240, h: 170, color: COLORS[3], pinned: false, zi: 1, text: t('welcome2') };
  b.items.push(a, c);
  b.links.push({ id: uid(), from: a.id, to: c.id });
  return { v: 3, boards: [b], active: b.id };
}

async function main(): Promise<void> {
  document.documentElement.dataset.platform = window.pinvas.platform;
  app.settings = mergeSettings(await window.pinvas.load('settings'));
  setLang(app.settings.lang);
  app.data = migrate(await window.pinvas.load('boards')) ?? firstRun();

  await detectFonts();
  hooks.renderPanel = renderPanel;
  hooks.renderTabs = renderTabs;
  initTitlebar();
  initSettingsUI();
  applySettings();
  loadBoard();

  $('addNote').onclick = () => addNote();
  $('addText').onclick = () => addTextBox();
  $('addFrame').onclick = () => addFrame(false);
  $('addDrawer').onclick = () => addFrame(true);
  $('addTable').onclick = () => addTable();
  $('addTree').onclick = () => addTree();
  $('addImage').onclick = () => $('imgInput').click();
  ($('imgInput') as HTMLInputElement).onchange = async (e) => {
    const input = e.target as HTMLInputElement;
    for (const f of [...(input.files ?? [])]) await addImageFile(f);
    input.value = '';
  };
  $('linkTool').onclick = () => setLinkMode(!mode.linking, sel.id);
  $('resetView').onclick = () => resetView();
  $('zIn').onclick = () => zoomCenter(1.2);
  $('zOut').onclick = () => zoomCenter(1 / 1.2);
  $('addBoard').onclick = () => addBoard();

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (editingId()) stopEdit();
      else if (mode.linking) setLinkMode(false);
      return;
    }
    const active = document.activeElement as HTMLElement | null;
    const tag = active?.tagName ?? '';
    if (tag === 'TEXTAREA' || tag === 'INPUT' || tag === 'SELECT' || active?.isContentEditable) return;
    if (($('settings') as HTMLDialogElement).open) return;
    const k = e.key.toLowerCase();
    if (k === 'n') {
      e.preventDefault();
      addNote();
    } else if (e.key === 'Tab' && sel.id) {
      e.preventDefault();
      addBranch(sel.id);
    } else if (k === 't') {
      e.preventDefault();
      addTextBox();
    } else if (k === 'i') {
      e.preventDefault();
      $('imgInput').click();
    } else if (k === 'l') {
      e.preventDefault();
      setLinkMode(!mode.linking, sel.id);
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      if (sel.link) deleteLink(sel.link);
      else if (sel.id) removeItem(sel.id);
    }
  });
}

void main();
