/** Malla facial 3D decorativa dibujada en canvas. No usa la cámara. */
interface Point {
  x: number;
  y: number;
  z: number;
}

const ROWS = 17;
const COLS = 15;

const bump = (x: number, y: number, cx: number, cy: number, sx: number, sy: number): number =>
  Math.exp(-(((x - cx) / sx) ** 2 + ((y - cy) / sy) ** 2));

// Contorno: óvalo que se afina hacia el mentón.
const widthAt = (v: number): number =>
  0.78 * Math.sqrt(1 - v * v * 0.93) * (v > 0 ? 1 - 0.36 * v ** 3 : 1);

function depthAt(x: number, v: number): number {
  const width = widthAt(v);
  return (
    0.72 * width * Math.sqrt(Math.max(0, 1 - (x / width) ** 2)) +
    0.3 * bump(x, v, 0, 0.12, 0.11, 0.2) +
    0.1 * bump(x, v, 0, -0.1, 0.09, 0.22) -
    0.14 * (bump(x, v, -0.3, -0.18, 0.15, 0.1) + bump(x, v, 0.3, -0.18, 0.15, 0.1)) +
    0.07 * bump(x, v, 0, 0.46, 0.22, 0.07)
  );
}

function buildFace(): Point[] {
  const points: Point[] = [];
  for (let row = 0; row < ROWS; row++) {
    const v = -0.96 + (1.92 * row) / (ROWS - 1);
    const width = widthAt(v);
    for (let col = 0; col < COLS; col++) {
      const x = width * Math.sin(-1.45 + (2.9 * col) / (COLS - 1));
      points.push({ x, y: v, z: depthAt(x, v) });
    }
  }
  return points;
}

type Outline = [number, number][];

const eye = (cx: number): Outline => [
  [cx - 0.15, -0.17], [cx - 0.07, -0.23], [cx + 0.05, -0.23], [cx + 0.15, -0.17],
  [cx + 0.05, -0.12], [cx - 0.07, -0.12], [cx - 0.15, -0.17],
];

const iris = (cx: number): Outline => [
  [cx - 0.035, -0.175], [cx, -0.205], [cx + 0.035, -0.175], [cx, -0.145], [cx - 0.035, -0.175],
];

/** Cejas, ojos, iris, nariz y labios. */
const FEATURES: Outline[] = [
  [[-0.5, -0.31], [-0.36, -0.37], [-0.22, -0.36], [-0.11, -0.31]],
  [[0.11, -0.31], [0.22, -0.36], [0.36, -0.37], [0.5, -0.31]],
  eye(-0.29),
  eye(0.29),
  iris(-0.29),
  iris(0.29),
  [[-0.05, -0.24], [-0.06, -0.02], [-0.13, 0.17], [-0.06, 0.21], [0, 0.19], [0.06, 0.21], [0.13, 0.17], [0.06, -0.02], [0.05, -0.24]],
  [[-0.24, 0.45], [-0.09, 0.39], [0, 0.41], [0.09, 0.39], [0.24, 0.45], [0.1, 0.55], [-0.1, 0.55], [-0.24, 0.45]],
  [[-0.24, 0.45], [-0.08, 0.46], [0.08, 0.46], [0.24, 0.45]],
];

function init(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const face = buildFace();
  const features = FEATURES.map((outline) =>
    outline.map(([x, y]) => ({ x, y, z: depthAt(x, y) + 0.02 })),
  );
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const pointer = { x: 0, y: 0 };
  let yaw = 0.35;
  let pitch = 0;
  let frame = 0;

  let accent = "";
  let signal = "";
  const readColors = (): void => {
    const styles = getComputedStyle(canvas);
    accent = styles.getPropertyValue("--accent").trim();
    signal = styles.getPropertyValue("--signal").trim();
  };
  readColors();

  const draw = (time: number): void => {
    const size = canvas.clientWidth;
    const height = canvas.clientHeight;
    const ratio = Math.min(window.devicePixelRatio, 1.5);
    if (canvas.width !== Math.round(size * ratio) || canvas.height !== Math.round(height * ratio)) {
      canvas.width = Math.round(size * ratio);
      canvas.height = Math.round(height * ratio);
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, size, height);

    const scan = reducedMotion ? 0 : Math.sin(time / 1100) * 1.05;
    const scale = Math.min(size, height) * 0.43;

    const project = (p: Point) => {
      const x = p.x * Math.cos(yaw) + p.z * Math.sin(yaw);
      const z = p.z * Math.cos(yaw) - p.x * Math.sin(yaw);
      const y = p.y * Math.cos(pitch) - z * Math.sin(pitch);
      const depth = z * Math.cos(pitch) + p.y * Math.sin(pitch);
      const perspective = 3 / (3 - depth);
      return {
        x: size / 2 + x * scale * perspective,
        y: height / 2 + y * scale * perspective,
        depth,
        glow: Math.max(0, 1 - Math.abs(p.y - scan) / 0.22),
      };
    };
    const projected = face.map(project);

    const line = (a: number, b: number): void => {
      const p = projected[a];
      const q = projected[b];
      const glow = Math.max(p.glow, q.glow);
      ctx.strokeStyle = glow > 0 ? signal : accent;
      ctx.globalAlpha = Math.min(1, 0.08 + Math.max(0, p.depth) * 0.2 + glow * 0.55);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(q.x, q.y);
      ctx.stroke();
    };

    ctx.lineWidth = 1;
    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        const i = row * COLS + col;
        if (col < COLS - 1) line(i, i + 1);
        if (row < ROWS - 1) line(i, i + COLS);
        if (row < ROWS - 1 && col < COLS - 1) {
          if ((row + col) % 2 === 0) line(i, i + COLS + 1);
          else line(i + 1, i + COLS);
        }
      }
    }

    for (const p of projected) {
      ctx.fillStyle = p.glow > 0.3 ? signal : accent;
      ctx.globalAlpha = Math.min(1, 0.2 + Math.max(0, p.depth) * 0.5 + p.glow);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 1.1 + p.glow * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = signal;
    ctx.fillStyle = signal;
    ctx.lineWidth = 1.8;
    ctx.lineJoin = "round";
    ctx.globalAlpha = 0.95;
    for (const outline of features) {
      const points = outline.map(project);
      ctx.beginPath();
      points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.stroke();
      for (const p of points) ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
    }
    ctx.globalAlpha = 1;
  };

  let last = 0;
  const loop = (time: number): void => {
    if (time - last >= 32) {
      yaw += (Math.sin(time / 2300) * 0.45 + pointer.x * 0.7 - yaw) * 0.06;
      pitch += (pointer.y * 0.35 - pitch) * 0.06;
      draw(time);
      last = time;
    }
    frame = requestAnimationFrame(loop);
  };

  window.addEventListener(
    "pointermove",
    (event) => {
      pointer.x = event.clientX / window.innerWidth - 0.5;
      pointer.y = event.clientY / window.innerHeight - 0.5;
    },
    { passive: true },
  );

  new MutationObserver(() => {
    readColors();
    if (reducedMotion) draw(0);
  }).observe(document.documentElement, { attributeFilter: ["data-theme"] });
  canvas.classList.add("ready");

  if (reducedMotion) {
    const redraw = (): void => draw(0);
    redraw();
    window.addEventListener("resize", redraw);
    return;
  }

  // Solo anima mientras está en pantalla.
  new IntersectionObserver(([entry]) => {
    cancelAnimationFrame(frame);
    if (entry.isIntersecting) frame = requestAnimationFrame(loop);
  }).observe(canvas);
}

const canvas = document.querySelector<HTMLCanvasElement>("#face-mesh");
if (canvas) {
  const start = (): void => {
    if ("requestIdleCallback" in window) window.requestIdleCallback(() => init(canvas), { timeout: 1000 });
    else globalThis.setTimeout(() => init(canvas), 200);
  };
  if (document.readyState === "complete") start();
  else window.addEventListener("load", start, { once: true });
}
