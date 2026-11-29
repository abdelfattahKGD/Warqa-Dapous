import type { Lang } from './types';

const en = {
  appName: 'ورقة ودبوس',
  newBoard: 'New board',
  boardDefault: 'Board',
  delBoardConfirm: 'Delete board "{name}" and everything on it?',
  deleteBoardTitle: 'Delete board',
  toolNote: 'Sticky note (N)',
  toolImage: 'Image (I) — or paste / drop one',
  toolLink: 'Connect two items (L)',
  toolReset: 'Reset view',
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
  settings: 'Settings',
  wMin: 'Minimize',
  wMax: 'Maximize / restore',
  wClose: 'Close',
  nothingSelected: 'Nothing selected',
  hint: 'Double-click the canvas or press N for a sticky note, I for an image, L to connect two items. Drag the canvas to move around and scroll to zoom.',
  stickyNote: 'Sticky note',
  image: 'Image',
  pin: 'Pin in place',
  unpin: 'Unpin',
  connectTo: 'Connect to…',
  deleteNote: 'Delete note',
  deleteImage: 'Delete image',
  connection: 'Connection',
  reverse: 'Reverse direction',
  deleteConn: 'Delete connection',
  connectItems: 'Connect items',
  connectFrom: 'From {name} — now click the item to connect to.',
  connectPick: 'Click the first item, then the second. Press Esc to cancel.',
  cancel: 'Cancel',
  emptyNote: 'Empty note',
  placeholder: 'Write something…',
  colour: 'Colour {c}',
  sTitle: 'Settings',
  sClose: 'Close',
  sLanguage: 'Language',
  sTheme: 'Theme',
  themeSystem: 'System',
  themeLight: 'Light',
  themeDark: 'Dark',
  sGrid: 'Grid',
  gridDots: 'Dots',
  gridLines: 'Lines',
  gridNone: 'None',
  sSnap: 'Snap to grid',
  sAnim: 'Animations',
  sNoteColor: 'Default note colour',
  sData: 'Data',
  sDataPath: 'Saved in',
  sOpenFolder: 'Open folder',
  sExportBoard: 'Export this board',
  sExportAll: 'Export all boards',
  sImport: 'Import boards',
  sAbout: 'Version',
  importOk: 'Imported {n} board(s).',
  importBad: 'That file is not a valid board export.',
  exportOk: 'Exported.',
  welcome1: 'Welcome to ورقة ودبوس\n\n• Drag a note by its top edge\n• Click the pin to lock it in place\n• Double-click the canvas for a new note',
  welcome2: 'Connect things\n\nPress L, then click two items. Paste or drop an image onto the canvas too.'
};

export type Key = keyof typeof en;

const ar: Record<Key, string> = {
  appName: 'ورقة ودبوس',
  newBoard: 'لوحة جديدة',
  boardDefault: 'لوحة',
  delBoardConfirm: 'حذف اللوحة "{name}" وكل ما فيها؟',
  deleteBoardTitle: 'حذف اللوحة',
  toolNote: 'ورقة لاصقة (N)',
  toolImage: 'صورة (I) — أو الصقها أو اسحبها',
  toolLink: 'ربط عنصرين (L)',
  toolReset: 'إعادة ضبط العرض',
  zoomIn: 'تكبير',
  zoomOut: 'تصغير',
  settings: 'الإعدادات',
  wMin: 'تصغير',
  wMax: 'تكبير / استعادة',
  wClose: 'إغلاق',
  nothingSelected: 'لا يوجد عنصر محدد',
  hint: 'اضغط مرتين على الكانفس أو اضغط N لورقة لاصقة، وI لصورة، وL لربط عنصرين. اسحب الخلفية للتنقل وعجلة الماوس للتكبير.',
  stickyNote: 'ورقة لاصقة',
  image: 'صورة',
  pin: 'تثبيت بالدبوس',
  unpin: 'إلغاء التثبيت',
  connectTo: 'ربط بـ…',
  deleteNote: 'حذف الورقة',
  deleteImage: 'حذف الصورة',
  connection: 'رابط',
  reverse: 'عكس الاتجاه',
  deleteConn: 'حذف الرابط',
  connectItems: 'ربط العناصر',
  connectFrom: 'من {name} — اضغط الآن على العنصر المراد الربط به.',
  connectPick: 'اضغط على العنصر الأول ثم الثاني. اضغط Esc للإلغاء.',
  cancel: 'إلغاء',
  emptyNote: 'ورقة فارغة',
  placeholder: 'اكتب شيئاً…',
  colour: 'اللون {c}',
  sTitle: 'الإعدادات',
  sClose: 'إغلاق',
  sLanguage: 'اللغة',
  sTheme: 'المظهر',
  themeSystem: 'حسب النظام',
  themeLight: 'فاتح',
  themeDark: 'غامق',
  sGrid: 'الشبكة',
  gridDots: 'نقاط',
  gridLines: 'خطوط',
  gridNone: 'بدون',
  sSnap: 'المحاذاة للشبكة',
  sAnim: 'الحركات',
  sNoteColor: 'لون الورقة الافتراضي',
  sData: 'البيانات',
  sDataPath: 'مكان الحفظ',
  sOpenFolder: 'فتح المجلد',
  sExportBoard: 'تصدير هذه اللوحة',
  sExportAll: 'تصدير كل اللوحات',
  sImport: 'استيراد لوحات',
  sAbout: 'الإصدار',
  importOk: 'تم استيراد {n} لوحة.',
  importBad: 'هذا الملف ليس تصدير لوحات صالحاً.',
  exportOk: 'تم التصدير.',
  welcome1: 'أهلاً بك في ورقة ودبوس\n\n• اسحب الورقة من حافتها العلوية\n• اضغط على الدبوس لتثبيتها\n• اضغط مرتين على الكانفس لورقة جديدة',
  welcome2: 'اربط العناصر\n\nاضغط L ثم اضغط على عنصرين. ويمكنك لصق صورة أو سحبها إلى الكانفس.'
};

let lang: Lang = 'en';
export const setLang = (l: Lang): void => {
  lang = l;
};

export function t(key: Key, vars?: Record<string, string | number>): string {
  let s = (lang === 'ar' ? ar : en)[key];
  if (vars) for (const k of Object.keys(vars)) s = s.split('{' + k + '}').join(String(vars[k]));
  return s;
}

export function translateStatic(): void {
  document.querySelectorAll<HTMLElement>('[data-i18n]').forEach((el) => {
    el.textContent = t(el.dataset.i18n as Key);
  });
  document.querySelectorAll<HTMLElement>('[data-i18n-title]').forEach((el) => {
    el.title = t(el.dataset.i18nTitle as Key);
  });
  document.querySelectorAll<HTMLElement>('[data-i18n-aria]').forEach((el) => {
    el.setAttribute('aria-label', t(el.dataset.i18nAria as Key));
  });
}
