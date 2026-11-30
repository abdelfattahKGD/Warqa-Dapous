/** Small rich-text toolkit built on contenteditable + execCommand (works in WebView2). */

const TAGS = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'S', 'STRIKE', 'SPAN', 'DIV', 'P', 'BR']);
const COLOR = /^(#[0-9a-f]{3,8}|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(,\s*[\d.]+\s*)?\))$/i;
const DECO = /^(none|underline|line-through|underline line-through|line-through underline)$/;
const PROPS: Record<string, RegExp> = {
  color: COLOR,
  'font-size': /^\d{1,3}(\.\d+)?px$/,
  'font-family': /^[\p{L}\p{N}\s,"'-]+$/u,
  'font-weight': /^(normal|bold|[1-9]00)$/,
  'font-style': /^(normal|italic)$/,
  'text-decoration': DECO,
  'text-decoration-line': DECO
};

export const escapeHtml = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function textToHtml(text: string): string {
  return text
    .split('\n')
    .map((l) => '<div>' + (l ? escapeHtml(l) : '<br>') + '</div>')
    .join('');
}

/** Rebuilds HTML from a whitelist of tags and style properties (used for loaded / imported data). */
export function sanitizeHtml(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const out = document.createElement('div');
  const walk = (src: Node, dst: Node): void => {
    src.childNodes.forEach((n) => {
      if (n.nodeType === Node.TEXT_NODE) {
        dst.appendChild(document.createTextNode(n.textContent ?? ''));
      } else if (n.nodeType === Node.ELEMENT_NODE) {
        const e = n as HTMLElement;
        if (!TAGS.has(e.tagName)) {
          walk(e, dst);
          return;
        }
        const c = document.createElement(e.tagName.toLowerCase());
        for (const p of Object.keys(PROPS)) {
          const v = e.style.getPropertyValue(p).trim();
          if (v && PROPS[p].test(v)) c.style.setProperty(p, v);
        }
        walk(e, c);
        dst.appendChild(c);
      }
    });
  };
  walk(doc.body, out);
  return out.innerHTML.slice(0, 200000);
}

export function rgbToHex(c: string): string {
  const m = c.match(/\d+(\.\d+)?/g);
  if (!m || m.length < 3) return '#000000';
  return '#' + m.slice(0, 3).map((v) => Math.round(Number(v)).toString(16).padStart(2, '0')).join('');
}

export function exec(cmd: string, value?: string): void {
  document.execCommand('styleWithCSS', false, 'true');
  document.execCommand(cmd, false, value);
}

/** execCommand only knows sizes 1-7: apply 7, then swap the marker size for the real pixel size. */
export function applyFontSize(rt: HTMLElement, px: number): void {
  exec('fontSize', '7');
  rt.querySelectorAll<HTMLElement>('font[size="7"]').forEach((f) => {
    const s = document.createElement('span');
    s.style.fontSize = px + 'px';
    while (f.firstChild) s.appendChild(f.firstChild);
    f.replaceWith(s);
  });
  fixMarkerSize(rt, px);
}
export function fixMarkerSize(rt: HTMLElement, px: number): boolean {
  let changed = false;
  rt.querySelectorAll<HTMLElement>('span').forEach((s) => {
    if (s.style.fontSize === 'xxx-large') {
      s.style.fontSize = px + 'px';
      changed = true;
    }
  });
  return changed;
}

export function stripInline(rt: HTMLElement, prop: string): void {
  rt.querySelectorAll<HTMLElement>('[style]').forEach((e) => {
    e.style.removeProperty(prop);
    if (!(e.getAttribute('style') ?? '').trim()) e.removeAttribute('style');
  });
}

/* ---------- keep the selection while the user clicks the side panel ---------- */
let saved: Range | null = null;
export function saveRange(rt: HTMLElement): void {
  const s = window.getSelection();
  if (s && s.rangeCount) {
    const r = s.getRangeAt(0);
    if (rt.contains(r.commonAncestorContainer)) saved = r.cloneRange();
  }
}
export function restoreRange(rt: HTMLElement): void {
  if (!(document.activeElement instanceof HTMLInputElement)) rt.focus({ preventScroll: true });
  const s = window.getSelection();
  if (saved && s) {
    s.removeAllRanges();
    s.addRange(saved);
  }
}
export const clearSavedRange = (): void => {
  saved = null;
};
