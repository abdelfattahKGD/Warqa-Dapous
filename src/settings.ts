import { app, COLORS, hooks, saveSettings } from './store';
import { setLang, t, translateStatic } from './i18n';
import { relabel } from './canvas';
import { fontList } from './fonts';
import { openColorPicker } from './colorpicker';
import { exportBoards, importBoards } from './boards';
import type { Settings } from './types';

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const mq = window.matchMedia('(prefers-color-scheme: dark)');

export const effectiveTheme = (): 'light' | 'dark' => (app.settings.theme === 'system' ? (mq.matches ? 'dark' : 'light') : app.settings.theme);

export function applySettings(): void {
  const root = document.documentElement;
  const theme = effectiveTheme();
  setLang(app.settings.lang);
  root.lang = app.settings.lang;
  root.dataset.theme = theme;
  root.dataset.grid = app.settings.grid;
  root.dataset.anim = app.settings.animations ? 'on' : 'off';
  const dir = app.settings.lang === 'ar' ? 'rtl' : 'ltr';
  $('panel').dir = dir;
  $('settings').dir = dir;
  translateStatic();
  relabel();
  hooks.renderPanel();
  hooks.renderTabs();
}
mq.addEventListener('change', () => {
  if (app.settings.theme === 'system') applySettings();
});

function commit(): void {
  saveSettings();
  applySettings();
  fillForm();
}

function fillForm(): void {
  const s = app.settings;
  $<HTMLSelectElement>('sLang').value = s.lang;
  $<HTMLSelectElement>('sTheme').value = s.theme;
  $<HTMLSelectElement>('sGrid').value = s.grid;
  $<HTMLInputElement>('sSnap').checked = s.snap;
  $<HTMLInputElement>('sAnim').checked = s.animations;
  const box = $('sColors');
  box.innerHTML = '';
  for (const c of COLORS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.style.background = c;
    b.setAttribute('aria-label', t('colour', { c }));
    if (c.toLowerCase() === s.noteColor.toLowerCase()) b.className = 'on';
    b.onclick = () => {
      app.settings.noteColor = c;
      commit();
    };
    box.appendChild(b);
  }
  const custom = document.createElement('button');
  custom.type = 'button';
  custom.className = 'sw-custom';
  custom.textContent = '+';
  custom.title = t('customColor');
  custom.setAttribute('aria-label', t('customColor'));
  custom.onclick = () =>
    openColorPicker(custom, app.settings.noteColor, (hex) => {
      app.settings.noteColor = hex;
      saveSettings();
    }, () => fillForm());
  box.appendChild(custom);

  const font = $<HTMLSelectElement>('sFont');
  font.innerHTML = '';
  for (const [v, label] of [['', t('defaultFont')], ...fontList.map((f) => [f, f])]) {
    const o = document.createElement('option');
    o.value = v;
    o.textContent = label;
    font.appendChild(o);
  }
  font.value = s.fontFamily;
  const size = $<HTMLSelectElement>('sFontSize');
  size.innerHTML = '';
  for (const n of [10, 12, 14, 16, 18, 20, 24, 28, 32]) {
    const o = document.createElement('option');
    o.value = String(n);
    o.textContent = String(n);
    size.appendChild(o);
  }
  size.value = String(s.fontSize);
}

export function initSettingsUI(): void {
  const dlg = $<HTMLDialogElement>('settings');
  const msg = $('sMsg');
  $('openSettings').onclick = async () => {
    msg.textContent = '';
    fillForm();
    $('sPath').textContent = await window.pinvas.dataPath();
    $('sVersion').textContent = await window.pinvas.getVersion();
    dlg.showModal();
  };
  $('sClose').onclick = () => dlg.close();
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) dlg.close();
  });

  $<HTMLSelectElement>('sLang').onchange = (e) => {
    app.settings.lang = (e.target as HTMLSelectElement).value as Settings['lang'];
    commit();
  };
  $<HTMLSelectElement>('sTheme').onchange = (e) => {
    app.settings.theme = (e.target as HTMLSelectElement).value as Settings['theme'];
    commit();
  };
  $<HTMLSelectElement>('sGrid').onchange = (e) => {
    app.settings.grid = (e.target as HTMLSelectElement).value as Settings['grid'];
    commit();
  };
  $<HTMLInputElement>('sSnap').onchange = (e) => {
    app.settings.snap = (e.target as HTMLInputElement).checked;
    commit();
  };
  $<HTMLInputElement>('sAnim').onchange = (e) => {
    app.settings.animations = (e.target as HTMLInputElement).checked;
    commit();
  };

  $<HTMLSelectElement>('sFont').onchange = (e) => {
    app.settings.fontFamily = (e.target as HTMLSelectElement).value;
    commit();
  };
  $<HTMLSelectElement>('sFontSize').onchange = (e) => {
    app.settings.fontSize = Number((e.target as HTMLSelectElement).value);
    commit();
  };

  $('sOpen').onclick = () => void window.pinvas.openDataFolder();
  $('sExportBoard').onclick = async () => {
    msg.textContent = (await exportBoards(false)) ? t('exportOk') : '';
  };
  $('sExportAll').onclick = async () => {
    msg.textContent = (await exportBoards(true)) ? t('exportOk') : '';
  };
  $('sImport').onclick = async () => {
    const n = await importBoards();
    msg.textContent = n > 0 ? t('importOk', { n }) : n < 0 ? t('importBad') : '';
  };
}
