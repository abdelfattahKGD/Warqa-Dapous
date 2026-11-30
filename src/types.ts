export interface BaseItem {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  pinned: boolean;
  zi: number;
}
export type Shape = 'rect' | 'rounded' | 'circle' | 'cloud' | 'bubble' | 'diamond' | 'hexagon' | 'fold';
export type HAlign = 'start' | 'center' | 'end';
export type VAlign = 'top' | 'middle' | 'bottom';

/** Rich text shared by sticky notes and free text boxes. */
export interface TextFields {
  html: string; // sanitized rich text
  text: string; // plain text (labels, search)
  fs: number; // base font size in px
  ff: string; // base font family ('' = default)
  tc: string; // base text colour ('' = automatic)
  ta: HAlign;
  va: VAlign;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strike: boolean;
}
export interface NoteItem extends BaseItem, TextFields {
  kind: 'note';
  color: string;
  shape: Shape;
}
export interface TextItem extends BaseItem, TextFields {
  kind: 'text';
}
export interface ImageItem extends BaseItem {
  kind: 'image';
  ar: number; // height / width
  src: string; // data: URL
}
export type Item = NoteItem | TextItem | ImageItem;
export type TextLike = NoteItem | TextItem;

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
  fontFamily: string;
  fontSize: number;
  recent: string[];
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
