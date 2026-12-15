/* ==========================================================================
   glossary.js
   Search and category filtering for the civic glossary.
   ========================================================================== */
(function () {
  "use strict";

  const Site = (window.Site = window.Site || {});

  function normalize(value) {
    return (value || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function initGlossary(glossary) {
    const search = glossary.querySelector("[data-glossary-search]");
    const clearButton = glossary.querySelector("[data-glossary-clear]");
    const filters = Array.from(
      glossary.querySelectorAll("[data-glossary-filter]")
    );
    const items = Array.from(
      glossary.querySelectorAll("[data-glossary-item]")
    );
    const status = glossary.querySelector("[data-glossary-status]");
    const empty = glossary.querySelector("[data-glossary-empty]");
    const totalBadges = glossary.querySelectorAll("[data-glossary-total]");

    if (!search || !items.length) return;

    let activeCategory = "all";

    // Pre-compute searchable text once.
    items.forEach((item) => {
      item.dataset.search = normalize(item.textContent);
    });

    // Category counts.
    filters.forEach((button) => {
      const category = button.dataset.glossaryFilter;
      const count =
        category === "all"
          ? items.length
          : items.filter((item) => item.dataset.category === category).length;
      const badge = button.querySelector("[data-filter-count]");
      if (badge) badge.textContent = String(count);
    });

    totalBadges.forEach((badge) => {
      badge.textContent = String(items.length);
    });

    function apply() {
      const query = normalize(search.value);
      let visible = 0;

      items.forEach((item) => {
        const matchesCategory =
          activeCategory === "all" ||
          item.dataset.category === activeCategory;
        const matchesQuery =
          !query || (item.dataset.search || "").includes(query);
        const show = matchesCategory && matchesQuery;
        item.hidden = !show;
        if (show) visible += 1;
      });

      if (status) {
        status.textContent =
          visible === items.length
            ? `${items.length} termini nel glossario`
            : `${visible} di ${items.length} termini`;
      }

      if (empty) empty.hidden = visible !== 0;
      if (clearButton) clearButton.hidden = search.value.length === 0;
    }

    search.addEventListener("input", apply);

    if (clearButton) {
      clearButton.addEventListener("click", () => {
        search.value = "";
        apply();
        search.focus();
      });
    }

    filters.forEach((button) => {
      button.addEventListener("click", () => {
        activeCategory = button.dataset.glossaryFilter || "all";
        filters.forEach((candidate) => {
          const active = candidate === button;
          candidate.classList.toggle("is-active", active);
          candidate.setAttribute("aria-pressed", String(active));
        });
        apply();
      });
    });

    // Keyboard shortcut: "/" focuses the search field.
    document.addEventListener("keydown", (event) => {
      if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }
      const tag = (document.activeElement && document.activeElement.tagName) || "";
      const isTyping =
        /^(INPUT|TEXTAREA|SELECT)$/.test(tag) ||
        (document.activeElement && document.activeElement.isContentEditable);
      if (isTyping) return;

      event.preventDefault();
      search.focus();
      search.select();
    });

    search.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && search.value) {
        search.value = "";
        apply();
      }
    });

    apply();
  }

  Site.glossary = {
    init() {
      document.querySelectorAll("[data-glossary]").forEach(initGlossary);
    }
  };
})();
