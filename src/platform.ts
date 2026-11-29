import type { PinvasApi } from './types';

export interface TauriWindow {
  minimize(): Promise<void>;
  toggleMaximize(): Promise<void>;
  close(): Promise<void>;
  isMaximized(): Promise<boolean>;
  onResized(handler: () => void): Promise<() => void>;
}
interface TauriGlobal {
  core: { invoke<T>(cmd: string, args?: Record<string, unknown>): Promise<T> };
  window: { getCurrentWindow(): TauriWindow };
}

/** Defined only inside the Tauri app (tauri.conf.json: app.withGlobalTauri). */
export const tauri = (window as unknown as { __TAURI__?: TauriGlobal }).__TAURI__;

const ua = navigator.userAgent;
const platform = /Windows/i.test(ua) ? 'win32' : /Mac/i.test(ua) ? 'darwin' : 'linux';

function parse(text: string | null): unknown {
  if (text === null) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

const desktop = (t: TauriGlobal): PinvasApi => ({
  platform,
  getVersion: () => t.core.invoke<string>('app_version'),
  load: async (name) => parse(await t.core.invoke<string | null>('load', { name })),
  save: (name, data) => t.core.invoke<boolean>('save', { name, data: JSON.stringify(data) }),
  dataPath: () => t.core.invoke<string>('data_path'),
  openDataFolder: async () => {
    await t.core.invoke<void>('open_data_folder');
    return '';
  },
  exportFile: (name, text) => t.core.invoke<boolean>('export_file', { name, text }),
  importFile: () => t.core.invoke<string | null>('import_file')
});

/** Lets the UI run in a normal browser for quick checks: data goes to localStorage. */
const browser: PinvasApi = {
  platform,
  getVersion: async () => 'web',
  load: async (name) => parse(localStorage.getItem('pinvas:' + name)),
  save: async (name, data) => {
    try {
      localStorage.setItem('pinvas:' + name, JSON.stringify(data));
      return true;
    } catch {
      return false;
    }
  },
  dataPath: async () => 'browser storage',
  openDataFolder: async () => '',
  exportFile: async (name, text) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    a.download = name;
    a.click();
    URL.revokeObjectURL(a.href);
    return true;
  },
  importFile: () =>
    new Promise((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.json,application/json';
      input.onchange = async () => resolve(input.files?.[0] ? await input.files[0].text() : null);
      input.click();
    })
};

window.pinvas = tauri ? desktop(tauri) : browser;
