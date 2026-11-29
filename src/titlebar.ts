import { tauri } from './platform';

const el = (id: string): HTMLElement => document.getElementById(id) as HTMLElement;

/** Window buttons live inside our header because the native title bar is turned off. */
export function initTitlebar(): void {
  const box = el('winctl');
  if (!tauri) {
    box.hidden = true;
    return;
  }
  const win = tauri.window.getCurrentWindow();
  const max = el('wMax');
  const refresh = async (): Promise<void> => {
    max.classList.toggle('maxed', await win.isMaximized());
  };
  el('wMin').onclick = () => void win.minimize();
  max.onclick = () => void win.toggleMaximize();
  el('wClose').onclick = () => void win.close();
  void refresh();
  void win.onResized(() => void refresh());
}
