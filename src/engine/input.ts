import { clamp } from './math';

const LEFT = ['ArrowLeft', 'KeyA'];
const RIGHT = ['ArrowRight', 'KeyD'];
const UP = ['ArrowUp', 'KeyW'];
const DOWN = ['ArrowDown', 'KeyS'];
const ACTION = ['Space', 'Enter', 'KeyE'];

const LINE = 16;
const [WHEEL, SQUEEZE] = [0.0016, 0.012];

const typing = (target: EventTarget | null): boolean => target instanceof HTMLElement && target.closest('input, textarea, button, [role="slider"], dialog') !== null;

function scrolls(target: EventTarget | null): boolean {
  for (let node = target instanceof Element ? target : null; node; node = node.parentElement) {
    if (node.scrollHeight > node.clientHeight && /auto|scroll/.test(getComputedStyle(node).overflowY)) return true;
  }
  return false;
}

export class Input {
  readonly stick = { x: 0, y: 0 };
  private nudged = { x: 0, y: 0 };
  enabled = true;
  onAction: (() => void) | null = null;
  onTap: ((x: number, y: number) => void) | null = null;
  onDrag: ((dx: number, dy: number) => void) | null = null;
  onZoom: ((by: number) => void) | null = null;
  private readonly held = new Set<string>();
  private readonly fresh = new Set<string>();
  private readonly stop = new AbortController();
  private pointer: { id: number; x: number; y: number; far: number; at: number } | null = null;
  private readonly fingers = new Map<number, { x: number; y: number }>();

  constructor(canvas: HTMLCanvasElement) {
    const { signal } = this.stop;
    window.addEventListener('keydown', (e) => this.key(e), { signal });
    window.addEventListener('keyup', (e) => this.held.delete(e.code), { signal });
    window.addEventListener('blur', () => this.held.clear(), { signal });
    canvas.addEventListener('pointerdown', (e) => {
      if (this.onZoom) this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.pointer) {
        if (this.fingers.size > 1) {
          this.pointer.far = Infinity;
          canvas.setPointerCapture(e.pointerId);
        }
        return;
      }
      this.pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, far: 0, at: performance.now() };
      canvas.setPointerCapture(e.pointerId);
    }, { signal });
    canvas.addEventListener('pointermove', (e) => {
      const pinching = this.pinch(e);
      const p = this.pointer;
      if (p?.id !== e.pointerId) return;
      const [dx, dy] = [e.clientX - p.x, e.clientY - p.y];
      p.far += Math.hypot(dx, dy);
      p.x = e.clientX;
      p.y = e.clientY;
      if (this.enabled && !pinching && p.far > 8) this.onDrag?.(dx, dy);
    }, { signal });
    canvas.addEventListener('pointerup', (e) => {
      this.fingers.delete(e.pointerId);
      const p = this.pointer;
      if (p?.id !== e.pointerId) return;
      this.pointer = null;
      if (this.enabled && p.far <= 8 && performance.now() - p.at < 500) this.onTap?.(e.clientX, e.clientY);
    }, { signal });
    canvas.addEventListener('pointercancel', (e) => {
      this.fingers.delete(e.pointerId);
      if (this.pointer?.id === e.pointerId) this.pointer = null;
    }, { signal });
    window.addEventListener('wheel', (e) => this.wheel(e), { signal, passive: false });
    let size = 1;
    const squeeze = (e: Event): void => {
      if (!this.onZoom || !this.enabled) return;
      e.preventDefault();
      const { scale } = e as Event & { scale: number };
      if (e.type === 'gesturechange' && !this.fingers.size) this.onZoom(size / scale);
      size = scale;
    };
    for (const type of ['gesturestart', 'gesturechange']) window.addEventListener(type, squeeze, { signal, passive: false });
  }

  private get spread(): number {
    const [a, b] = [...this.fingers.values()];
    return a && b ? Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) : 0;
  }

  private pinch(e: PointerEvent): boolean {
    const finger = this.fingers.get(e.pointerId);
    const before = this.spread;
    if (!finger || !before) return false;
    finger.x = e.clientX;
    finger.y = e.clientY;
    if (this.enabled) this.onZoom?.(before / this.spread);
    return true;
  }

  private wheel(e: WheelEvent): void {
    if (!this.onZoom || !this.enabled || scrolls(e.target)) return;
    e.preventDefault();
    const far = e.deltaMode === WheelEvent.DOM_DELTA_PIXEL ? e.deltaY : e.deltaY * LINE;
    this.onZoom(Math.exp(clamp(far, -160, 160) * (e.ctrlKey ? SQUEEZE : WHEEL)));
  }

  private key(e: KeyboardEvent): void {
    if (e.metaKey || e.ctrlKey || e.altKey || typing(e.target)) return;
    if (ACTION.includes(e.code) && !e.repeat && this.enabled) {
      e.preventDefault();
      this.onAction?.();
    }
    if ([...LEFT, ...RIGHT, ...UP, ...DOWN].includes(e.code)) e.preventDefault();
    this.held.add(e.code);
    this.fresh.add(e.code);
  }

  hold(x: number, y: number): void {
    this.stick.x = x;
    this.stick.y = y;
    this.nudged = { x, y };
  }

  axis(): { x: number; y: number } {
    const pressed = new Set([...this.held, ...this.fresh]);
    this.fresh.clear();
    const nudged = this.nudged;
    this.nudged = { x: 0, y: 0 };
    if (!this.enabled) return { x: 0, y: 0 };
    const down = (codes: string[]): number => (codes.some((c) => pressed.has(c)) ? 1 : 0);
    const x = clamp(down(RIGHT) - down(LEFT) + (this.stick.x || nudged.x), -1, 1);
    const y = clamp(down(UP) - down(DOWN) + (this.stick.y || nudged.y), -1, 1);
    const size = Math.hypot(x, y);
    return size > 1 ? { x: x / size, y: y / size } : { x, y };
  }

  dispose(): void {
    this.stop.abort();
  }
}
