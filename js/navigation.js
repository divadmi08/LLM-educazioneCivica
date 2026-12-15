/* ==========================================================================
   navigation.js
   Responsive menu, active link, scroll progress, page pager, back to top.
   Classic script (no modules) so the site also works from file://.
   ========================================================================== */
(function () {
  "use strict";

  // Enable JS-only reveal styles as early as possible.
  document.documentElement.classList.add("js");

  const Site = (window.Site = window.Site || {});

  /* Order used by the previous/next page navigation. */
  const PAGE_ORDER = [
    { id: "home", title: "Home" },
    { id: "architecture", title: "Architettura" },
    { id: "training", title: "Addestramento" },
    { id: "hardware", title: "Hardware" },
    { id: "limitations", title: "Limiti" },
    { id: "security", title: "Sicurezza" },
    { id: "civics", title: "Educazione civica" },
    { id: "future", title: "Futuro" },
    { id: "behind", title: "Dietro le quinte" }
  ];

  const ARROW_LEFT =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>';
  const ARROW_RIGHT =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg>';

  /* ------------------------------------------------------------------------
     Mobile / responsive navigation
     ------------------------------------------------------------------------ */
  function initMenu() {
    const toggle = document.querySelector("[data-nav-toggle]");
    const nav = document.getElementById("site-nav");
    if (!toggle || !nav) return;

    const isOpen = () => document.body.classList.contains("nav-open");

    function setOpen(open) {
      document.body.classList.toggle("nav-open", open);
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute(
        "aria-label",
        open ? "Chiudi il menu di navigazione" : "Apri il menu di navigazione"
      );
    }

    toggle.addEventListener("click", () => setOpen(!isOpen()));

    // Close after choosing a destination.
    nav.addEventListener("click", (event) => {
      if (event.target.closest("a")) setOpen(false);
    });

    // Escape closes and returns focus to the toggle.
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && isOpen()) {
        setOpen(false);
        toggle.focus();
      }

      // Keep keyboard focus inside the header while the panel is open.
      if (event.key === "Tab" && isOpen()) {
        const focusable = Array.from(
          document.querySelectorAll(
            ".site-header a[href], .site-header button:not(:disabled)"
          )
        ).filter((el) => el.offsetParent !== null);
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    });

    // Reset when the desktop layout returns.
    const desktop = window.matchMedia("(min-width: 1120px)");
    const handleBreakpoint = (event) => {
      if (event.matches) setOpen(false);
    };
    if (typeof desktop.addEventListener === "function") {
      desktop.addEventListener("change", handleBreakpoint);
    } else if (typeof desktop.addListener === "function") {
      desktop.addListener(handleBreakpoint);
    }
  }

  /* ------------------------------------------------------------------------
     Active navigation link
     ------------------------------------------------------------------------ */
  function initActiveLink() {
    const page = document.body.dataset.page;
    if (!page) return;

    document.querySelectorAll(".nav-link[data-nav]").forEach((link) => {
      const matches = link.dataset.nav === page;
      link.classList.toggle("is-active", matches);
      if (matches) {
        link.setAttribute("aria-current", "page");
      } else {
        link.removeAttribute("aria-current");
      }
    });
  }

  /* ------------------------------------------------------------------------
     Scroll progress, sticky header state, back-to-top
     ------------------------------------------------------------------------ */
  function initScrollUi() {
    const header = document.querySelector(".site-header");
    const progress = document.querySelector("[data-progress]");
    const toTop = document.querySelector("[data-to-top]");
    let ticking = false;

    function update() {
      const scrollTop = window.scrollY || document.documentElement.scrollTop;
      const scrollable =
        document.documentElement.scrollHeight - window.innerHeight;

      if (header) header.classList.toggle("is-scrolled", scrollTop > 8);

      if (progress) {
        const ratio = scrollable > 0 ? scrollTop / scrollable : 0;
        progress.style.width = `${Math.min(100, Math.max(0, ratio * 100))}%`;
      }

      if (toTop) toTop.classList.toggle("is-visible", scrollTop > 600);
      ticking = false;
    }

    function requestUpdate() {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(update);
    }

    window.addEventListener("scroll", requestUpdate, { passive: true });
    window.addEventListener("resize", requestUpdate, { passive: true });
    update();

    if (toTop) {
      toTop.addEventListener("click", () => {
        const reduce = window.matchMedia(
          "(prefers-reduced-motion: reduce)"
        ).matches;
        window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
      });
    }
  }

  /* ------------------------------------------------------------------------
     Previous / next page navigation
     ------------------------------------------------------------------------ */
  function initPager() {
    const pager = document.querySelector("[data-pager]");
    if (!pager) return;

    const current = document.body.dataset.page;
    const index = PAGE_ORDER.findIndex((page) => page.id === current);
    if (index < 1) return;

    const prev = PAGE_ORDER[index - 1];
    const next =
      index === PAGE_ORDER.length - 1 ? PAGE_ORDER[0] : PAGE_ORDER[index + 1];

    // The pager only appears on /pages, so links are relative to that folder.
    const hrefFor = (page) =>
      page.id === "home" ? "../index.html" : `${page.id}.html`;

    const total = PAGE_ORDER.length;
    const pad = (value) => String(value).padStart(2, "0");
    const chapter = (page) => PAGE_ORDER.indexOf(page) + 1;

    const prevMarkup = prev
      ? `<a class="pager-link pager-link--prev" href="${hrefFor(prev)}" rel="prev">
           <span class="pager-link__index" aria-hidden="true">${pad(chapter(prev))}</span>
           <span class="pager-link__top">
             <span class="pager-link__icon">${ARROW_LEFT}</span>
             <span class="pager-link__label">Precedente</span>
           </span>
           <span class="pager-link__title">${prev.title}</span>
         </a>`
      : "";

    const nextMarkup = next
      ? `<a class="pager-link pager-link--next" href="${hrefFor(next)}" rel="next">
           <span class="pager-link__index" aria-hidden="true">${pad(chapter(next))}</span>
           <span class="pager-link__top">
             <span class="pager-link__icon">${ARROW_RIGHT}</span>
             <span class="pager-link__label">Successiva</span>
           </span>
           <span class="pager-link__title">${next.title}</span>
         </a>`
      : "";

    const progress = ((index + 1) / total) * 100;
    const headMarkup = `<div class="pager-head" aria-hidden="true">
         <span class="pager-head__label">Percorso</span>
         <span class="pager-head__track"><i style="--pager-progress: ${progress.toFixed(2)}%"></i></span>
         <span class="pager-head__count"><b>${pad(index + 1)}</b> / ${pad(total)}</span>
       </div>`;

    pager.innerHTML = headMarkup + prevMarkup + nextMarkup;
  }

  /* ------------------------------------------------------------------------
     Public API
     ------------------------------------------------------------------------ */
  Site.navigation = {
    init() {
      initMenu();
      initActiveLink();
      initScrollUi();
      initPager();
    }
  };
})();
