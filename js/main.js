/* ==========================================================================
   main.js
   Shared utilities, copy buttons, checklists and boot.
   ========================================================================== */
(function () {
  "use strict";

  const Site = (window.Site = window.Site || {});

  /* ------------------------------------------------------------------------
     Small shared utilities
     ------------------------------------------------------------------------ */
  Site.utils = {
    qs(selector, root = document) {
      return root.querySelector(selector);
    },
    qsa(selector, root = document) {
      return Array.from(root.querySelectorAll(selector));
    },
    clamp(value, min, max) {
      return Math.min(max, Math.max(min, value));
    },
    prefersReducedMotion() {
      return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    },
    debounce(fn, wait = 150) {
      let timer = null;
      return function debounced(...args) {
        window.clearTimeout(timer);
        timer = window.setTimeout(() => fn.apply(this, args), wait);
      };
    }
  };

  /* ------------------------------------------------------------------------
     Copy-to-clipboard for code blocks
     ------------------------------------------------------------------------ */
  function fallbackCopy(text) {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch (error) {
      ok = false;
    }
    area.remove();
    return ok;
  }

  function initCopyButtons() {
    document.querySelectorAll("[data-copy]").forEach((button) => {
      const block = button.closest(".codeblock");
      const code = block ? block.querySelector("code") : null;
      if (!code) return;

      const label = button.querySelector("[data-copy-label]");
      const original = label ? label.textContent : "Copia";

      button.addEventListener("click", async () => {
        const text = code.textContent;

        try {
          if (navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(text);
          } else if (!fallbackCopy(text)) {
            throw new Error("Copia non disponibile");
          }

          button.classList.add("is-copied");
          if (label) label.textContent = "Copiato";

          window.setTimeout(() => {
            button.classList.remove("is-copied");
            if (label) label.textContent = original;
          }, 2000);
        } catch (error) {
          if (label) label.textContent = "Errore";
          window.setTimeout(() => {
            if (label) label.textContent = original;
          }, 1800);
        }
      });
    });
  }

  /* ------------------------------------------------------------------------
     Interactive checklists
     ------------------------------------------------------------------------ */
  function initChecklists() {
    document.querySelectorAll("[data-checklist]").forEach((checklist) => {
      const boxes = Array.from(
        checklist.querySelectorAll('input[type="checkbox"]')
      );
      if (!boxes.length) return;

      const counter = checklist.querySelector("[data-checklist-progress-text]");
      const meter = checklist.querySelector("[data-checklist-meter]");
      const done = checklist.querySelector("[data-checklist-done]");

      function update() {
        const checked = boxes.filter((box) => box.checked).length;
        const percent = Math.round((checked / boxes.length) * 100);

        boxes.forEach((box) => {
          const item = box.closest(".check-item");
          if (item) item.classList.toggle("is-checked", box.checked);
        });

        if (counter) counter.textContent = `${checked} di ${boxes.length}`;
        if (meter) meter.style.width = `${percent}%`;
        if (done) done.hidden = checked !== boxes.length;
      }

      boxes.forEach((box) => box.addEventListener("change", update));
      update();
    });
  }

  /* ------------------------------------------------------------------------
     Hidden chapter: "Dietro le quinte" unlocks after the final chapter.
     ------------------------------------------------------------------------ */
  const BEHIND_KEY = "inside-llms:behind-unlocked";

  function readBehindUnlock() {
    try {
      return window.localStorage.getItem(BEHIND_KEY) === "1";
    } catch (error) {
      return false;
    }
  }

  function saveBehindUnlock() {
    try {
      window.localStorage.setItem(BEHIND_KEY, "1");
    } catch (error) {
      // Storage can be unavailable (private mode, blocked cookies): the page
      // still works, it just cannot remember the unlock between visits.
    }
  }

  function initBehindUnlock() {
    const page = document.body.dataset.page;
    const reachedEnd = page === "future" || page === "behind";

    if (reachedEnd) saveBehindUnlock();
    if (!reachedEnd && !readBehindUnlock()) return;

    document
      .querySelectorAll("[data-behind-lock]")
      .forEach((element) => element.removeAttribute("hidden"));

    document.querySelectorAll("[data-behind-sections]").forEach((element) => {
      element.textContent = "8 sezioni";
    });

    document.querySelectorAll("[data-behind-journey]").forEach((element) => {
      const unlocked = element.dataset.unlocked;
      if (unlocked) element.textContent = unlocked;
    });

    document.querySelectorAll("[data-behind-stat]").forEach((element) => {
      element.dataset.count = "8";
      element.textContent = "8";
    });
  }

  /* ------------------------------------------------------------------------
     Footer year
     ------------------------------------------------------------------------ */
  function initYear() {
    const year = String(new Date().getFullYear());
    document.querySelectorAll("[data-year]").forEach((element) => {
      element.textContent = year;
    });
  }

  /* ------------------------------------------------------------------------
     Boot
     ------------------------------------------------------------------------ */
  function boot() {
    initBehindUnlock();
    Site.navigation?.init();
    Site.animations?.init();
    Site.diagrams?.init();
    Site.quiz?.init();
    Site.glossary?.init();
    initCopyButtons();
    initChecklists();
    initYear();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }

  // A page restored from the back-forward cache may skip DOMContentLoaded:
  // re-check the unlock state so the hidden chapter appears immediately.
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) initBehindUnlock();
  });
})();
