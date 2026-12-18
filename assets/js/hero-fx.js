// Efeito do topo da home: constelação no fundo preto e profundidade com o mouse.
// A constelação é desenhada num Web Worker (OffscreenCanvas), fora da thread principal,
// para não pesar no carregamento nem na resposta aos cliques.
// Decorativo e opcional: sem JavaScript, com movimento reduzido ou fora da tela, nada roda.

const hero = document.querySelector(".hero");
const canvas = hero && hero.querySelector(".hero-canvas");
const orbit = hero && hero.querySelector("[data-orbit]");
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const finePointer = matchMedia("(hover: hover) and (pointer: fine)");

if (hero && canvas && !reduce.matches) {
  // Liga o efeito quando a página assentar (~1,8 s depois da carga) ou na primeira interação,
  // o que vier antes. Assim o carregamento fica livre para o conteúdo.
  let started = false;
  const go = () => {
    if (started) return;
    started = true;
    ["pointermove", "touchstart", "scroll", "keydown"].forEach((t) => removeEventListener(t, go));
    init();
  };
  const arm = () => {
    const later = () => setTimeout(go, 1800);
    window.requestIdleCallback ? requestIdleCallback(later, { timeout: 2000 }) : later();
    ["pointermove", "touchstart", "scroll", "keydown"].forEach((t) => addEventListener(t, go, { once: true, passive: true }));
  };
  if (document.readyState === "complete") arm();
  else addEventListener("load", arm, { once: true });
}

function metrics() {
  const rect = hero.getBoundingClientRect();
  const mobile = !finePointer.matches;
  const dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2);
  const count = Math.round(Math.min(mobile ? 30 : 80, Math.max(24, (rect.width * rect.height) / (mobile ? 18000 : 15000))));
  return { w: rect.width, h: rect.height, dpr, count, fps: mobile ? 30 : 60, fade: rect.width > 860 ? "x" : "y" };
}

function init() {
  hero.classList.add("fx-live");
  const offscreen = "transferControlToOffscreen" in canvas && "Worker" in window;
  if (!offscreen) {
    drawStatic();
    canvas.classList.add("is-on");
    setupTilt(null);
    return;
  }

  const worker = new Worker("/assets/js/hero-fx-worker.js");
  const off = canvas.transferControlToOffscreen();
  worker.postMessage({ type: "init", canvas: off, ...metrics() }, [off]);
  canvas.classList.add("is-on");

  let visible = true;
  const run = () => worker.postMessage({ type: "run", on: visible && !document.hidden });
  run();

  // Pausa fora da tela e com a aba em segundo plano (economiza bateria).
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    hero.classList.toggle("is-paused", !visible);
    run();
  }).observe(hero);
  document.addEventListener("visibilitychange", run);

  let resizeTimer = 0;
  new ResizeObserver(() => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => worker.postMessage({ type: "resize", ...metrics() }), 150);
  }).observe(hero);

  setupTilt(worker);
}

// Mouse: a rede se liga ao cursor e a foto ganha profundidade (só com mouse de verdade).
function setupTilt(worker) {
  if (!finePointer.matches) return;
  const far = orbit && orbit.querySelector(".layer-far");
  const near = orbit && orbit.querySelector(".layer-near");
  const target = { x: 0, y: 0 };
  const current = { x: 0, y: 0 };
  const pointer = { x: 0, y: 0, active: false };
  let tilt = 0;
  let pending = false;

  const frame = () => {
    current.x += (target.x - current.x) * 0.08;
    current.y += (target.y - current.y) * 0.08;
    if (far) far.style.transform = `translate3d(${(current.x * 16).toFixed(2)}px, ${(current.y * 16).toFixed(2)}px, 0)`;
    if (near) near.style.transform = `translate3d(${(current.x * 6).toFixed(2)}px, ${(current.y * 6).toFixed(2)}px, 0)`;
    if (pending && worker) {
      worker.postMessage({ type: "mouse", ...pointer });
      pending = false;
    }
    const moving = Math.abs(target.x - current.x) > 0.001 || Math.abs(target.y - current.y) > 0.001;
    tilt = moving || pending ? requestAnimationFrame(frame) : 0;
  };
  const kick = () => {
    if (!tilt) tilt = requestAnimationFrame(frame);
  };

  hero.addEventListener("pointermove", (event) => {
    const rect = hero.getBoundingClientRect();
    pointer.x = event.clientX - rect.left;
    pointer.y = event.clientY - rect.top;
    pointer.active = true;
    pending = true;
    target.x = (event.clientX / window.innerWidth - 0.5) * 2;
    target.y = (event.clientY / window.innerHeight - 0.5) * 2;
    kick();
  });
  hero.addEventListener("pointerleave", () => {
    pointer.active = false;
    pending = true;
    target.x = 0;
    target.y = 0;
    kick();
  });
}

// Navegadores sem OffscreenCanvas: uma constelação parada, desenhada uma vez.
function drawStatic() {
  const { w, h, dpr, count, fade } = metrics();
  const ctx = canvas.getContext("2d");
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const smooth = (a, b, v) => {
    const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  const falloff = (x, y) => (fade === "x" ? 0.35 + 0.65 * smooth(w * 0.3, w * 0.7, x) : 0.25 + 0.75 * (1 - smooth(h * 0.28, h * 0.55, y)));
  const colors = ["97,218,251", "168,85,247", "236,72,153"];
  const pts = Array.from({ length: count }, () => {
    const x = Math.random() * w;
    const y = Math.random() * h;
    return { x, y, c: colors[(Math.random() * 3) | 0], f: falloff(x, y) };
  });
  ctx.lineWidth = 1;
  for (let i = 0; i < pts.length; i++) {
    for (let j = i + 1; j < pts.length; j++) {
      const d = Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y);
      if (d < 120) {
        ctx.strokeStyle = `rgba(${pts[i].c},${((1 - d / 120) * 0.26 * Math.min(pts[i].f, pts[j].f)).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(pts[i].x, pts[i].y);
        ctx.lineTo(pts[j].x, pts[j].y);
        ctx.stroke();
      }
    }
  }
  for (const p of pts) {
    ctx.fillStyle = `rgba(${p.c},${(0.85 * p.f).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
}
