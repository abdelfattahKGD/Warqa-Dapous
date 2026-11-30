import { app, saveSettings } from './store';
import { t } from './i18n';

const SIZE = 180;
let close: (() => void) | null = null;
export const closePicker = (): void => close?.();

type HSV = { h: number; s: number; v: number };

function hsvToRgb({ h, s, v }: HSV): [number, number, number] {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}
const toHex = (c: HSV): string => '#' + hsvToRgb(c).map((n) => n.toString(16).padStart(2, '0')).join('').toUpperCase();
function fromHex(hex: string): HSV {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  let h = 0;
  if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s: max ? d / max : 0, v: max };
}
const validHex = (s: string): boolean => /^#[0-9a-f]{6}$/i.test(s);

/** HSV colour wheel (angle = hue, distance = saturation) with brightness slider, hex field, eyedropper and recent colours. */
export function openColorPicker(anchor: HTMLElement, initial: string, onChange: (hex: string) => void, onClose?: () => void): void {
  closePicker();
  const hsv = validHex(initial) ? fromHex(initial) : { h: 0, s: 0, v: 1 };
  let changed = false;

  const pop = document.createElement('div');
  pop.className = 'picker';
  pop.setAttribute('role', 'dialog');
  pop.dir = (document.getElementById('panel') as HTMLElement).dir;
  const wheel = document.createElement('canvas');
  wheel.width = wheel.height = SIZE;
  const row = (): HTMLDivElement => Object.assign(document.createElement('div'), { className: 'pk-row' });

  const bright = document.createElement('input');
  bright.type = 'range';
  bright.min = '0';
  bright.max = '100';
  bright.setAttribute('aria-label', t('pickBrightness'));
  const r1 = row();
  const l1 = document.createElement('span');
  l1.textContent = t('pickBrightness');
  r1.append(l1, bright);

  const hexIn = document.createElement('input');
  hexIn.className = 'hex';
  hexIn.maxLength = 7;
  hexIn.spellcheck = false;
  hexIn.dir = 'ltr';
  const dot = document.createElement('i');
  dot.className = 'dot';
  const r2 = row();
  r2.append(dot, hexIn);
  const Eye = (window as unknown as { EyeDropper?: new () => { open(): Promise<{ sRGBHex: string }> } }).EyeDropper;
  if (Eye) {
    const eb = document.createElement('button');
    eb.type = 'button';
    eb.className = 'btn';
    eb.textContent = t('pickEyedrop');
    eb.onclick = async () => {
      try {
        const r = await new Eye().open();
        apply(fromHex(r.sRGBHex.toUpperCase()), true);
      } catch {
        /* cancelled */
      }
    };
    r2.append(eb);
  }

  const recentBox = document.createElement('div');
  recentBox.className = 'sw';
  const rl = document.createElement('span');
  rl.className = 'muted';
  rl.textContent = t('pickRecent');
  pop.append(wheel, r1, r2, rl, recentBox);

  const ctx = wheel.getContext('2d') as CanvasRenderingContext2D;
  function draw(): void {
    const img = ctx.createImageData(SIZE, SIZE);
    const R = SIZE / 2;
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const dx = x - R + 0.5;
        const dy = y - R + 0.5;
        const dist = Math.hypot(dx, dy);
        if (dist > R) continue;
        const [r, g, b] = hsvToRgb({ h: ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360, s: dist / R, v: hsv.v });
        const i = (y * SIZE + x) * 4;
        img.data[i] = r;
        img.data[i + 1] = g;
        img.data[i + 2] = b;
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    const a = (hsv.h * Math.PI) / 180;
    const mx = R + Math.cos(a) * hsv.s * R;
    const my = R + Math.sin(a) * hsv.s * R;
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#fff';
    ctx.beginPath();
    ctx.arc(mx, my, 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#000';
    ctx.beginPath();
    ctx.arc(mx, my, 8.5, 0, Math.PI * 2);
    ctx.stroke();
  }
  function apply(next: HSV, notify: boolean): void {
    Object.assign(hsv, next);
    const hex = toHex(hsv);
    draw();
    bright.value = String(Math.round(hsv.v * 100));
    hexIn.value = hex;
    dot.style.background = hex;
    if (notify) {
      changed = true;
      onChange(hex);
    }
  }

  const fromPointer = (e: PointerEvent): void => {
    const rect = wheel.getBoundingClientRect();
    const R = rect.width / 2;
    const dx = e.clientX - rect.left - R;
    const dy = e.clientY - rect.top - R;
    apply({ h: ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360, s: Math.min(1, Math.hypot(dx, dy) / R), v: hsv.v }, true);
  };
  wheel.addEventListener('pointerdown', (e) => {
    e.preventDefault(); // keep the text selection in the note
    wheel.setPointerCapture(e.pointerId);
    fromPointer(e);
    const mv = (ev: PointerEvent): void => fromPointer(ev);
    const up = (): void => {
      wheel.removeEventListener('pointermove', mv);
      wheel.removeEventListener('pointerup', up);
    };
    wheel.addEventListener('pointermove', mv);
    wheel.addEventListener('pointerup', up);
  });
  bright.oninput = () => apply({ ...hsv, v: Number(bright.value) / 100 }, true);
  hexIn.onchange = () => {
    const v = hexIn.value.startsWith('#') ? hexIn.value : '#' + hexIn.value;
    if (validHex(v)) apply(fromHex(v), true);
    else hexIn.value = toHex(hsv);
  };

  function drawRecent(): void {
    recentBox.innerHTML = '';
    for (const c of app.settings.recent) {
      const b = document.createElement('button');
      b.type = 'button';
      b.style.background = c;
      b.setAttribute('aria-label', c);
      b.onmousedown = (e) => e.preventDefault();
      b.onclick = () => apply(fromHex(c), true);
      recentBox.appendChild(b);
    }
  }
  drawRecent();

  document.body.appendChild(pop);
  const a = anchor.getBoundingClientRect();
  const w = 232;
  pop.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, a.right - w)) + 'px';
  pop.style.top = Math.max(8, Math.min(a.bottom + 6, window.innerHeight - pop.offsetHeight - 8)) + 'px';
  apply(hsv, false);

  const outside = (e: PointerEvent): void => {
    if (!pop.contains(e.target as Node)) close?.();
  };
  const esc = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      close?.();
    }
  };
  document.addEventListener('pointerdown', outside, true);
  document.addEventListener('keydown', esc, true);
  close = () => {
    document.removeEventListener('pointerdown', outside, true);
    document.removeEventListener('keydown', esc, true);
    pop.remove();
    close = null;
    if (changed) {
      const hex = toHex(hsv);
      app.settings.recent = [hex, ...app.settings.recent.filter((c) => c.toUpperCase() !== hex)].slice(0, 8);
      saveSettings();
    }
    onClose?.();
  };
}
