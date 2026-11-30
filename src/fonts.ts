/** Fonts offered in the font menus. Files placed in renderer/fonts (see fonts.css) show up automatically. */
const BUNDLED = ['Cairo', 'Tajawal', 'IBM Plex Sans Arabic', 'Amiri'];
const SYSTEM = ['Segoe UI', 'Tahoma', 'Arial', 'Verdana', 'Trebuchet MS', 'Georgia', 'Times New Roman', 'Courier New', 'Comic Sans MS'];

export let fontList: string[] = [...SYSTEM];

export async function detectFonts(): Promise<void> {
  const found: string[] = [];
  for (const f of BUNDLED) {
    try {
      const loaded = await document.fonts.load(`16px "${f}"`);
      if (loaded.length) found.push(f);
    } catch {
      /* font file not present */
    }
  }
  fontList = [...found, ...SYSTEM];
}

export const fontCss = (name: string): string => (name ? `"${name}", "Segoe UI", Tahoma, sans-serif` : '');
