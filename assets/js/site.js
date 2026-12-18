// Comportamentos comuns a todas as páginas: cabeçalho, menu no celular, botão flutuante,
// revelação suave ao rolar e "Ver mais projetos". Tudo é melhoria progressiva:
// sem JavaScript, o conteúdo aparece inteiro.

const header = document.querySelector(".site-header");
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const hasIO = "IntersectionObserver" in window;

// Cabeçalho ganha fundo depois que a página rola.
if (header && hasIO) {
  const sentinel = document.createElement("div");
  sentinel.setAttribute("aria-hidden", "true");
  sentinel.style.cssText = "position:absolute;top:0;left:0;width:1px;height:80px;pointer-events:none;";
  document.body.prepend(sentinel);
  new IntersectionObserver(([entry]) => {
    header.classList.toggle("is-scrolled", !entry.isIntersecting);
  }).observe(sentinel);
}

// Menu no celular.
const toggle = document.querySelector(".menu-toggle");
const nav = document.getElementById("site-nav");

if (header && toggle && nav) {
  const label = toggle.querySelector(".visually-hidden");
  const setOpen = (open) => {
    toggle.setAttribute("aria-expanded", String(open));
    header.classList.toggle("menu-open", open);
    document.body.style.overflow = open ? "hidden" : "";
    if (label) label.textContent = open ? "Fechar menu" : "Abrir menu";
  };

  toggle.addEventListener("click", () => setOpen(toggle.getAttribute("aria-expanded") !== "true"));
  nav.addEventListener("click", (event) => {
    if (event.target.closest("a")) setOpen(false);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") {
      setOpen(false);
      toggle.focus();
    }
  });
  matchMedia("(min-width: 961px)").addEventListener("change", (mq) => {
    if (mq.matches) setOpen(false);
  });
}

// Botão flutuante do WhatsApp: aparece depois que a pessoa passa dos botões do topo e some na
// seção de contato, que já tem os próprios botões. Igual no computador e no celular.
const float = document.querySelector(".wa-float");
const topActions = document.querySelector("[data-hide-float] .cta-row");
const contact = document.getElementById("contato");

if (float && hasIO) {
  let passedTop = !topActions;
  let atContact = false;
  const update = () => float.toggleAttribute("data-hidden", !passedTop || atContact);
  if (topActions) {
    new IntersectionObserver(([entry]) => {
      passedTop = !entry.isIntersecting && entry.boundingClientRect.top < 0;
      update();
    }).observe(topActions);
  }
  if (contact) {
    new IntersectionObserver(([entry]) => {
      atContact = entry.isIntersecting;
      update();
    }).observe(contact);
  }
  update();
}

// Revelação ao rolar (como antes, mas sem esconder nada se o script não rodar).
const revealables = document.querySelectorAll("[data-reveal]");

if (revealables.length && hasIO && !reduceMotion) {
  document.documentElement.classList.add("reveal-on");
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-revealed");
          io.unobserve(entry.target);
        }
      }
    },
    { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
  );
  revealables.forEach((el) => io.observe(el));
}

// Portfólio em abas: "Sites no ar" (aberta), "Acadêmicos" e "Estudos", nessa ordem.
// Padrão de abas acessíveis: setas, Home e End trocam de aba. Sem JavaScript, a barra fica
// escondida e os três grupos aparecem empilhados, com todo o conteúdo no HTML.
const tabList = document.querySelector("[data-tabs]");

if (tabList) {
  const tabs = [...tabList.querySelectorAll('[role="tab"]')];
  const panels = tabs.map((tab) => document.getElementById(tab.getAttribute("aria-controls")));

  if (panels.every(Boolean)) {
    tabList.closest("section")?.classList.add("tabs-on");
    tabList.hidden = false;
    panels.forEach((panel, i) => {
      panel.setAttribute("role", "tabpanel");
      panel.setAttribute("aria-labelledby", tabs[i].id);
      panel.tabIndex = 0;
      // A aba já dá o nome do grupo: o título fica só para leitores de tela.
      panel.querySelector(".group-head h3")?.classList.add("visually-hidden");
    });

    const select = (index, { focus = false, byUser = false } = {}) => {
      tabs.forEach((tab, i) => {
        const on = i === index;
        tab.setAttribute("aria-selected", String(on));
        tab.tabIndex = on ? 0 : -1;
        panels[i].hidden = !on;
      });
      // Trocada pela pessoa, a aba aparece na hora (sem esperar a revelação ao rolar).
      if (byUser) panels[index].classList.add("is-revealed");
      if (focus) tabs[index].focus();
    };

    tabs.forEach((tab, i) => {
      tab.addEventListener("click", () => select(i, { byUser: true }));
      tab.addEventListener("keydown", (event) => {
        const last = tabs.length - 1;
        const next = { ArrowRight: i === last ? 0 : i + 1, ArrowLeft: i === 0 ? last : i - 1, Home: 0, End: last }[event.key];
        if (next === undefined) return;
        event.preventDefault();
        select(next, { focus: true, byUser: true });
      });
    });

    // Link direto para um grupo (ex.: /#projetos-estudos) ou para algo dentro dele abre a aba certa.
    const fromHash = () => {
      const id = decodeURIComponent(location.hash.slice(1));
      const target = id && document.getElementById(id);
      const index = target ? panels.findIndex((panel) => panel.contains(target)) : -1;
      if (index >= 0) select(index, { byUser: true });
      return index;
    };
    if (fromHash() < 0) select(0);
    addEventListener("hashchange", fromHash);
  }
}

// "Ver mais estudos": a lista mostra duas linhas completas (6, 4 ou 3 cards, conforme as colunas;
// o CSS decide quais) até a pessoa pedir o resto. Sem JavaScript, aparecem todos.
const moreList = document.querySelector("[data-more-list]");
const moreBtn = document.getElementById("projectsToggle");

if (moreList && moreBtn) {
  const label = moreBtn.querySelector("[data-more-label]");
  const count = moreBtn.querySelector("[data-more-count]");
  const labelMore = label.textContent;
  // Quantos cards a lista recolhida mostra, pelas mesmas larguras do CSS (3, 2 ou 1 coluna).
  // Contar pela largura, e não lendo o estilo de cada card, evita forçar um recálculo de
  // estilo da página na carga (isso custava centenas de ms no celular).
  const tablet = matchMedia("(max-width: 1209px)");
  const phone = matchMedia("(max-width: 799px)");
  const visibleCount = () => (phone.matches ? 3 : tablet.matches ? 4 : 6);
  const hiddenCards = () => [...moreList.children].slice(visibleCount());
  const updateCount = () => {
    if (!moreList.hasAttribute("data-collapsed")) return;
    const n = hiddenCards().length;
    count.textContent = `+${n}`;
    moreBtn.hidden = n === 0;
  };

  moreList.setAttribute("data-collapsed", "");
  moreBtn.hidden = false;
  updateCount();
  [tablet, phone].forEach((mq) => mq.addEventListener("change", updateCount));

  moreBtn.addEventListener("click", () => {
    const revealing = hiddenCards();
    const collapsed = moreList.toggleAttribute("data-collapsed");
    moreBtn.setAttribute("aria-expanded", String(!collapsed));
    label.textContent = collapsed ? labelMore : "Mostrar menos";
    if (collapsed) {
      updateCount();
      // Volta para as abas, para a pessoa não ficar perdida no meio da página.
      const back = document.querySelector(".tabs-on .portfolio-tabs") || moreList;
      back.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    } else {
      // Os cards novos entram um depois do outro.
      revealing.forEach((li, i) => {
        li.style.setProperty("--i", i);
        li.classList.add("is-entering");
        li.addEventListener("animationend", () => li.classList.remove("is-entering"), { once: true });
      });
    }
  });
}
