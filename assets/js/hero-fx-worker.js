// Desenha a constelação do topo num OffscreenCanvas, fora da thread principal.
// Mensagens: init { canvas, w, h, dpr, count, fps, fade }, resize { w, h, dpr, count, fade },
//            mouse { x, y, active }, run { on }.
// fade "x": mais suave à esquerda (onde fica o texto); fade "y": mais suave embaixo (celular).

const COLORS = ["97,218,251", "168,85,247", "236,72,153"];
const LINK = 120;
const MOUSE_LINK = 180;
const LEVELS = 5; // níveis de transparência: desenha tudo com poucas chamadas por quadro

let ctx = null;
let w = 0;
let h = 0;
let fade = "x";
let points = [];
let running = false;
let frameInterval = 1000 / 60;
let last = 0;
const mouse = { x: 0, y: 0, active: false };

const raf = self.requestAnimationFrame ? (cb) => self.requestAnimationFrame(cb) : (cb) => setTimeout(() => cb(performance.now()), 16);
const smooth = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const falloff = (x, y) => (fade === "x" ? 0.35 + 0.65 * smooth(w * 0.3, w * 0.7, x) : 0.25 + 0.75 * (1 - smooth(h * 0.28, h * 0.55, y)));

function setup(data) {
  w = data.w;
  h = data.h;
  fade = data.fade || "x";
  ctx.canvas.width = Math.round(w * data.dpr);
  ctx.canvas.height = Math.round(h * data.dpr);
  ctx.setTransform(data.dpr, 0, 0, data.dpr, 0, 0);
  points = Array.from({ length: data.count }, () => ({
    x: Math.random() * w,
    y: Math.random() * h,
    vx: (Math.random() - 0.5) * 0.28,
    vy: (Math.random() - 0.5) * 0.28,
    r: Math.random() * 1.3 + 0.7,
    c: (Math.random() * COLORS.length) | 0,
    f: 1,
  }));
}

const level = (v) => Math.min(LEVELS - 1, (v * LEVELS) | 0);

function draw() {
  ctx.clearRect(0, 0, w, h);

  for (const p of points) {
    if (mouse.active) {
      const dx = mouse.x - p.x;
      const dy = mouse.y - p.y;
      if (dx * dx + dy * dy < MOUSE_LINK * MOUSE_LINK) {
        p.vx += dx * 0.00002;
        p.vy += dy * 0.00002;
      }
    }
    p.vx = Math.max(-0.5, Math.min(0.5, p.vx));
    p.vy = Math.max(-0.5, Math.min(0.5, p.vy));
    p.x += p.vx;
    p.y += p.vy;
    if (p.x < 0 || p.x > w) p.vx *= -1;
    if (p.y < 0 || p.y > h) p.vy *= -1;
    p.f = falloff(p.x, p.y);
  }

  const lines = COLORS.map(() => Array.from({ length: LEVELS }, () => new Path2D()));
  const toMouse = Array.from({ length: LEVELS }, () => new Path2D());
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    for (let j = i + 1; j < points.length; j++) {
      const b = points[j];
      const dx = a.x - b.x;
      const dy = a.y - b.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < LINK * LINK) {
        const v = (1 - Math.sqrt(d2) / LINK) * Math.min(a.f, b.f);
        if (v < 0.04) continue;
        const path = lines[a.c][level(v)];
        path.moveTo(a.x, a.y);
        path.lineTo(b.x, b.y);
      }
    }
    if (mouse.active) {
      const dx = a.x - mouse.x;
      const dy = a.y - mouse.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < MOUSE_LINK * MOUSE_LINK) {
        const v = 1 - Math.sqrt(d2) / MOUSE_LINK;
        toMouse[level(v)].moveTo(a.x, a.y);
        toMouse[level(v)].lineTo(mouse.x, mouse.y);
      }
    }
  }

  ctx.lineWidth = 1;
  for (let c = 0; c < COLORS.length; c++) {
    for (let k = 0; k < LEVELS; k++) {
      ctx.strokeStyle = `rgba(${COLORS[c]},${(0.26 * ((k + 0.5) / LEVELS)).toFixed(3)})`;
      ctx.stroke(lines[c][k]);
    }
  }
  for (let k = 0; k < LEVELS; k++) {
    ctx.strokeStyle = `rgba(97,218,251,${(0.8 * ((k + 0.5) / LEVELS)).toFixed(3)})`;
    ctx.stroke(toMouse[k]);
  }

  // Pontos: agrupados por cor e nível de transparência.
  for (let c = 0; c < COLORS.length; c++) {
    const dots = Array.from({ length: LEVELS }, () => new Path2D());
    for (const p of points) {
      if (p.c !== c) continue;
      const path = dots[level(p.f)];
      path.moveTo(p.x + p.r, p.y);
      path.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    }
    for (let k = 0; k < LEVELS; k++) {
      ctx.fillStyle = `rgba(${COLORS[c]},${(0.85 * ((k + 0.5) / LEVELS)).toFixed(3)})`;
      ctx.fill(dots[k]);
    }
  }
}

function loop(now) {
  if (!running) return;
  if (now - last >= frameInterval - 1) {
    last = now;
    draw();
  }
  raf(loop);
}

self.onmessage = ({ data }) => {
  switch (data.type) {
    case "init":
      ctx = data.canvas.getContext("2d");
      frameInterval = 1000 / (data.fps || 60);
      setup(data);
      draw();
      break;
    case "resize":
      if (ctx) {
        setup(data);
        draw();
      }
      break;
    case "mouse":
      mouse.x = data.x;
      mouse.y = data.y;
      mouse.active = data.active;
      break;
    case "run":
      if (data.on && !running) {
        running = true;
        raf(loop);
      } else if (!data.on) {
        running = false;
      }
      break;
  }
};
