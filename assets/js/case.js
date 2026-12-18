// Estudos de caso: tour sincronizado com a rolagem e vídeo carregado só no clique.

// Tour: ao rolar pelos passos, o print da página no ar desliza até a seção comentada.
const walk = document.querySelector("[data-walk]");

if (walk && "IntersectionObserver" in window) {
  const desktop = matchMedia("(min-width: 960px)");
  const viewport = walk.querySelector(".walk-viewport");
  const img = viewport.querySelector("img");
  const steps = [...walk.querySelectorAll("[data-frac]")];
  let observer = null;

  const activate = (step) => {
    steps.forEach((s) => s.classList.toggle("is-active", s === step));
    const max = img.clientHeight ? 1 - viewport.clientHeight / img.clientHeight : 1;
    const frac = Math.min(Number(step.dataset.frac) || 0, Math.max(0, max));
    img.style.setProperty("--frac", frac.toFixed(4));
  };

  const enable = () => {
    walk.classList.add("is-synced");
    viewport.scrollTop = 0;
    // Sincronizado, o quadro não rola sozinho: sai da ordem de foco.
    viewport.removeAttribute("tabindex");
    // A cada mudança na faixa do meio da tela, ativa o passo que está sobre a linha central agora.
    // Medir na hora (em vez de usar só as entradas do observer) acerta também em saltos de rolagem,
    // como links para o meio da página ou as teclas Home e End.
    observer = new IntersectionObserver(
      () => {
        const line = innerHeight * 0.475;
        const step = steps.find((s) => {
          const r = s.getBoundingClientRect();
          return r.top <= line && r.bottom >= line;
        });
        if (step) activate(step);
      },
      { rootMargin: "-45% 0px -50% 0px" }
    );
    steps.forEach((s) => observer.observe(s));
    activate(steps[0]);
  };

  const disable = () => {
    walk.classList.remove("is-synced");
    viewport.setAttribute("tabindex", "0");
    if (observer) observer.disconnect();
    observer = null;
    img.style.removeProperty("--frac");
    steps.forEach((s) => s.classList.remove("is-active"));
  };

  const apply = () => (desktop.matches ? enable() : disable());
  desktop.addEventListener("change", () => {
    disable();
    apply();
  });
  if (img.complete) apply();
  else img.addEventListener("load", apply, { once: true });
}

// Vídeo: só carrega o player do YouTube quando a pessoa pede.
document.querySelectorAll("[data-video]").forEach((box) => {
  const link = box.querySelector("a");
  if (!link) return;
  link.addEventListener("click", (event) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const iframe = document.createElement("iframe");
    iframe.src = `https://www.youtube-nocookie.com/embed/${box.dataset.video}?autoplay=1&rel=0`;
    iframe.title = box.dataset.title || "Vídeo";
    iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture";
    iframe.allowFullscreen = true;
    iframe.referrerPolicy = "strict-origin-when-cross-origin";
    link.replaceWith(iframe);
    iframe.focus();
  });
});
