export interface BaseItem {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  pinned: boolean;
  zi: number;
}
export interface NoteItem extends BaseItem {
  kind: 'note';
  text: string;
  color: string;
}
export interface ImageItem extends BaseItem {
  kind: 'image';
  ar: number; // height / width
  src: string; // data: URL
}
export type Item = NoteItem | ImageItem;

export interface Link {
  id: string;
  from: string;
  to: string;
}
export interface View {
  x: number;
  y: number;
  z: number;
}
export interface Board {
  id: string;
  name: string;
  view: View;
  items: Item[];
  links: Link[];
}
export interface BoardsData {
  v: number;
  boards: Board[];
  active: string;
}

export type Lang = 'ar' | 'en';
export interface Settings {
  lang: Lang;
  theme: 'system' | 'light' | 'dark';
  grid: 'dots' | 'lines' | 'none';
  snap: boolean;
  animations: boolean;
  noteColor: string;
}

export interface PinvasApi {
  platform: string;
  getVersion(): Promise<string>;
  load(name: 'boards' | 'settings'): Promise<unknown>;
  save(name: 'boards' | 'settings', data: unknown): Promise<boolean>;
  dataPath(): Promise<string>;
  openDataFolder(): Promise<string>;
  exportFile(name: string, text: string): Promise<boolean>;
  importFile(): Promise<string | null>;
}

declare global {
  interface Window {
    pinvas: PinvasApi;
  }
}
