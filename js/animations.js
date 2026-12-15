/* ==========================================================================
   animations.js — Latent Field motion system
   Scroll reveals, word-split titles, parallax, 3D tilt, magnetic buttons,
   cursor light, scene theming, sticky narratives, section rail, latent field
   canvas and page transitions. Pure vanilla JS.
   IntersectionObserver + requestAnimationFrame only.
   ========================================================================== */
(function () {
  "use strict";

  const Site = (window.Site = window.Site || {});
  const qsa = (selector, root = document) =>
    Array.from(root.querySelectorAll(selector));
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const reducedMotion = () =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = () =>
    window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  /* ------------------------------------------------------------------------
     Scene palette: the field re-tints as you move through the page.
     ------------------------------------------------------------------------ */
  const SCENES = [
    { a: "#5eead4", ar: "94, 234, 212", b: "#8b7bff", br: "139, 123, 255" },
    { a: "#8b7bff", ar: "139, 123, 255", b: "#ffb86b", br: "255, 184, 107" },
    { a: "#ffb86b", ar: "255, 184, 107", b: "#ff7a90", br: "255, 122, 144" },
    { a: "#8ff0c8", ar: "143, 240, 200", b: "#5eead4", br: "94, 234, 212" }
  ];

  let currentScene = -1;

  function setScene(index) {
    if (index === currentScene) return;
    currentScene = index;
    const scene = SCENES[index % SCENES.length];
    const root = document.documentElement;
    root.style.setProperty("--scene-accent", scene.a);
    root.style.setProperty("--scene-accent-rgb", scene.ar);
    root.style.setProperty("--scene-accent-2", scene.b);
    root.style.setProperty("--scene-accent-2-rgb", scene.br);
    Site.sceneColors = {
      a: scene.ar.split(",").map(Number),
      b: scene.br.split(",").map(Number)
    };
  }

  function initScenes() {
    const sections = qsa("main section").filter(
      (section) => !section.classList.contains("page-hero")
    );
    sections.forEach((section, index) => {
      section.dataset.scene = String(index % SCENES.length);
    });

    if (!("IntersectionObserver" in window)) {
      setScene(0);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible.length) {
          const index = Number(visible[0].target.dataset.scene || 0);
          setScene(index);
        }
      },
      { threshold: [0.15, 0.4, 0.7], rootMargin: "-10% 0px -20% 0px" }
    );
    sections.forEach((section) => observer.observe(section));
    setScene(0);
  }

  /* ------------------------------------------------------------------------
     Latent field: a fixed particle/token field behind the whole site.
     ------------------------------------------------------------------------ */
  function initField() {
    if (reducedMotion()) return;

    const canvas = document.createElement("canvas");
    canvas.className = "latent-field";
    canvas.setAttribute("aria-hidden", "true");
    document.body.prepend(canvas);

    const context = canvas.getContext("2d", { alpha: true });
    if (!context) return;

    const TOKENS = [
      "il", "gatto", "dorme", "sul", "divano", "token", "input", "output",
      "logit", "softmax", "query", "key", "value", "layer", "prompt", "RAG",
      "GPU", "bias", "loss", "agent"
    ];

    let width = 0;
    let height = 0;
    let dpr = 1;
    let nodes = [];
    let rafId = 0;
    let frame = 0;
    let sceneA = [94, 234, 212];
    let sceneB = [139, 123, 255];
    let colorA = sceneA.slice();
    let colorB = sceneB.slice();
    let scrollVelocity = 0;
    let lastScroll = window.scrollY || 0;
    let pointer = { x: -9999, y: -9999 };

    function resize() {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      context.setTransform(dpr, 0, 0, dpr, 0, 0);

      const count = clamp(
        Math.round((width * height) / 30000),
        width < 700 ? 20 : 34,
        width < 1100 ? 46 : 68
      );

      nodes = Array.from({ length: count }, (_, index) => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.24,
        vy: (Math.random() - 0.5) * 0.24,
        r: 0.8 + Math.random() * 1.6,
        depth: 0.35 + Math.random() * 0.8,
        token: index % 5 === 0 ? TOKENS[index % TOKENS.length] : null
      }));
    }

    function readPalette() {
      if (Site.sceneColors) {
        sceneA = Site.sceneColors.a;
        sceneB = Site.sceneColors.b;
      }
    }

    function mix(current, target, amount) {
      current[0] += (target[0] - current[0]) * amount;
      current[1] += (target[1] - current[1]) * amount;
      current[2] += (target[2] - current[2]) * amount;
    }

    function draw() {
      rafId = window.requestAnimationFrame(draw);
      if (document.hidden) return;

      readPalette();
      mix(colorA, sceneA, 0.02);
      mix(colorB, sceneB, 0.02);

      scrollVelocity *= 0.92;
      frame += 1;

      context.clearRect(0, 0, width, height);

      const a = `${Math.round(colorA[0])}, ${Math.round(colorA[1])}, ${Math.round(colorA[2])}`;
      const b = `${Math.round(colorB[0])}, ${Math.round(colorB[1])}, ${Math.round(colorB[2])}`;

      // Connections first.
      for (let i = 0; i < nodes.length; i += 1) {
        const node = nodes[i];
        for (let j = i + 1; j < nodes.length; j += 1) {
          const other = nodes[j];
          const dx = node.x - other.x;
          const dy = node.y - other.y;
          const distance = Math.hypot(dx, dy);
          if (distance > 150) continue;
          const alpha = (1 - distance / 150) * 0.24;
          context.strokeStyle = `rgba(${a}, ${alpha.toFixed(3)})`;
          context.lineWidth = 0.6;
          context.beginPath();
          context.moveTo(node.x, node.y);
          context.lineTo(other.x, other.y);
          context.stroke();
        }
      }

      // Nodes and token labels.
      nodes.forEach((node) => {
        node.x += node.vx + Math.sin(frame / 240 + node.depth) * 0.08;
        node.y += node.vy + scrollVelocity * node.depth * 0.55;

        if (node.y < -30) node.y = height + 30;
        if (node.y > height + 30) node.y = -30;
        if (node.x < -30) node.x = width + 30;
        if (node.x > width + 30) node.x = -30;

        const dx = node.x - pointer.x;
        const dy = node.y - pointer.y;
        const distance = Math.hypot(dx, dy);
        const pull = distance < 180 ? (1 - distance / 180) * 0.35 : 0;
        const x = node.x + (dx / (distance || 1)) * pull * 14;
        const y = node.y + (dy / (distance || 1)) * pull * 14;

        context.beginPath();
        context.fillStyle = `rgba(${a}, ${0.34 + node.depth * 0.3})`;
        context.arc(x, y, node.r, 0, Math.PI * 2);
        context.fill();

        if (node.token && width > 760) {
          context.font = "10px 'Cascadia Code', Consolas, monospace";
          context.fillStyle = `rgba(${b}, 0.24)`;
          context.fillText(node.token, x + 7, y + 3);
        }
      });

      // A few slow-moving signal pulses.
      for (let i = 0; i < 3; i += 1) {
        const progress = ((frame * 0.0016 + i * 0.33) % 1);
        const x = width * (0.12 + i * 0.36) + Math.sin(progress * 6.2) * 40;
        const y = height * progress;
        context.beginPath();
        context.fillStyle = `rgba(${b}, 0.35)`;
        context.arc(x, y, 2, 0, Math.PI * 2);
        context.fill();
      }
    }

    resize();
    draw();

    window.addEventListener("resize", resize, { passive: true });
    window.addEventListener(
      "pointermove",
      (event) => {
        pointer.x = event.clientX;
        pointer.y = event.clientY;
      },
      { passive: true }
    );
    window.addEventListener(
      "scroll",
      () => {
        const current = window.scrollY || document.documentElement.scrollTop;
        scrollVelocity = clamp(current - lastScroll, -40, 40);
        lastScroll = current;
      },
      { passive: true }
    );

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        window.cancelAnimationFrame(rafId);
      } else {
        window.cancelAnimationFrame(rafId);
        draw();
      }
    });
  }

  /* ------------------------------------------------------------------------
     Split-text: words rise from a clipped line.
     ------------------------------------------------------------------------ */
  function splitElement(element) {
    if (!element || element.dataset.splitReady) return;
    element.dataset.splitReady = "1";
    element.classList.add("split-text");

    let index = 0;
    const atomicSelector = "code, sup, sub";

    function wrapWord(word) {
      const outer = document.createElement("span");
      outer.className = "word";
      const inner = document.createElement("span");
      inner.className = "word-inner";
      inner.textContent = word;
      outer.appendChild(inner);
      outer.style.setProperty("--i", String(index));
      index += 1;
      return outer;
    }

    function walk(node) {
      Array.from(node.childNodes).forEach((child) => {
        if (child.nodeType === Node.TEXT_NODE) {
          const text = child.textContent;
          if (!text || !text.trim()) return;
          const fragment = document.createDocumentFragment();
          text.split(/(\s+)/).forEach((piece) => {
            if (!piece) return;
            if (/^\s+$/.test(piece)) {
              fragment.appendChild(document.createTextNode(piece));
            } else {
              fragment.appendChild(wrapWord(piece));
            }
          });
          child.replaceWith(fragment);
        } else if (child.nodeType === Node.ELEMENT_NODE) {
          if (child.tagName === "BR") return;
          if (child.matches(atomicSelector)) {
            const outer = document.createElement("span");
            outer.className = "word";
            const inner = document.createElement("span");
            inner.className = "word-inner";
            inner.appendChild(child.cloneNode(true));
            outer.appendChild(inner);
            outer.style.setProperty("--i", String(index));
            index += 1;
            child.replaceWith(outer);
          } else {
            walk(child);
          }
        }
      });
    }

    walk(element);
  }

  function initSplitText() {
    const targets = qsa("h1, .section-head h2, .sticky-seq__pin h2, .cta-band h2");
    targets.forEach(splitElement);

    if (reducedMotion()) {
      targets.forEach((element) => element.classList.add("is-visible"));
      return;
    }

    if (!("IntersectionObserver" in window)) {
      targets.forEach((element) => element.classList.add("is-visible"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.2, rootMargin: "0px 0px -6% 0px" }
    );

    targets.forEach((element) => observer.observe(element));
  }

  /* ------------------------------------------------------------------------
     Scroll reveal, with stagger support.
     ------------------------------------------------------------------------ */
  function initReveal() {
    const items = qsa(".reveal, [data-reveal]");
    if (!items.length) return;

    qsa("[data-stagger]").forEach((group) => {
      Array.from(group.children)
        .filter(
          (child) =>
            child.classList.contains("reveal") || child.dataset.reveal
        )
        .forEach((child, index) => {
          if (!child.style.getPropertyValue("--delay")) {
            child.style.setProperty("--delay", `${Math.min(index * 85, 520)}ms`);
          }
        });
    });

    // Stagger bar rows inside bar charts.
    qsa(".bar-chart").forEach((chart) => {
      qsa(".bar-row", chart).forEach((row, index) => {
        row.style.setProperty("--i", String(index));
        const fill = row.querySelector(".bar-fill");
        if (fill) fill.style.setProperty("--i", String(index));
      });
    });

    qsa("[data-stagger]").forEach((group) => {
      qsa(".bar-row", group).forEach((row, index) => {
        row.style.setProperty("--i", String(index));
      });
    });

    if (reducedMotion() || !("IntersectionObserver" in window)) {
      items.forEach((item) => item.classList.add("is-visible"));
      qsa(".bar-chart, .timeline").forEach((item) =>
        item.classList.add("is-visible")
      );
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -8% 0px" }
    );

    items.forEach((item) => observer.observe(item));

    const auxiliary = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          auxiliary.unobserve(entry.target);
        });
      },
      { threshold: 0.15 }
    );

    qsa(".bar-chart, .timeline").forEach((item) => auxiliary.observe(item));
  }

  /* ------------------------------------------------------------------------
     3D tilt + spotlight on cards
     ------------------------------------------------------------------------ */
  function initTilt() {
    if (reducedMotion() || !finePointer()) return;

    const targets = qsa(".card, .myth-card, .glossary-item");

    targets.forEach((element) => {
      element.classList.add("tilt");

      element.addEventListener("pointermove", (event) => {
        const rect = element.getBoundingClientRect();
        const px = (event.clientX - rect.left) / rect.width;
        const py = (event.clientY - rect.top) / rect.height;
        element.style.setProperty("--rx", `${((0.5 - py) * 4.5).toFixed(2)}deg`);
        element.style.setProperty("--ry", `${((px - 0.5) * 4.5).toFixed(2)}deg`);
        element.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
        element.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
        element.classList.add("is-tilting");
      });

      element.addEventListener("pointerleave", () => {
        element.classList.remove("is-tilting");
        element.style.setProperty("--rx", "0deg");
        element.style.setProperty("--ry", "0deg");
      });
    });
  }

  /* ------------------------------------------------------------------------
     Magnetic buttons
     ------------------------------------------------------------------------ */
  function initMagnetic() {
    if (reducedMotion() || !finePointer()) return;

    qsa(".btn").forEach((button) => {
      button.classList.add("magnetic");
      button.addEventListener("pointermove", (event) => {
        const rect = button.getBoundingClientRect();
        const x = (event.clientX - rect.left - rect.width / 2) / rect.width;
        const y = (event.clientY - rect.top - rect.height / 2) / rect.height;
        button.style.setProperty("--mag-x", `${(x * 7).toFixed(2)}px`);
        button.style.setProperty("--mag-y", `${(y * 5).toFixed(2)}px`);
      });
      button.addEventListener("pointerleave", () => {
        button.style.setProperty("--mag-x", "0px");
        button.style.setProperty("--mag-y", "0px");
      });
    });
  }

  /* ------------------------------------------------------------------------
     Cursor light
     ------------------------------------------------------------------------ */
  function initCursor() {
    if (reducedMotion() || !finePointer()) return;

    const glow = document.createElement("div");
    glow.className = "cursor-glow";
    glow.setAttribute("aria-hidden", "true");
    document.body.appendChild(glow);

    const state = {
      x: window.innerWidth / 2,
      y: window.innerHeight / 2,
      tx: window.innerWidth / 2,
      ty: window.innerHeight / 2
    };

    document.addEventListener(
      "pointermove",
      (event) => {
        state.tx = event.clientX;
        state.ty = event.clientY;
        glow.classList.add("is-visible");
        const interactive = event.target.closest(
          "a, button, input, select, textarea, .card, .diagram-node, .glossary-item"
        );
        glow.classList.toggle("is-active", Boolean(interactive));
      },
      { passive: true }
    );

    document.addEventListener("pointerleave", () =>
      glow.classList.remove("is-visible")
    );

    let rafId = 0;
    function loop() {
      state.x += (state.tx - state.x) * 0.16;
      state.y += (state.ty - state.y) * 0.16;
      glow.style.transform = `translate3d(${state.x}px, ${state.y}px, 0)`;
      rafId = window.requestAnimationFrame(loop);
    }
    rafId = window.requestAnimationFrame(loop);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        window.cancelAnimationFrame(rafId);
      } else {
        rafId = window.requestAnimationFrame(loop);
      }
    });
  }

  /* ------------------------------------------------------------------------
     Parallax
     ------------------------------------------------------------------------ */
  const parallaxItems = [];
  let parallaxTick = false;
  const compactParallax = window.matchMedia("(max-width: 860px)");

  function initParallax() {
    if (reducedMotion()) return;

    const config = [
      [".hero-scene", 0.08],
      [".hero-visual", 0.05],
      [".figure img", 0.075],
      [".diagram-canvas svg", 0.035],
      [".timeline", 0.035],
      [".risk-pyramid", 0.05],
      [".cta-band", 0.04]
    ];

    config.forEach(([selector, speed]) => {
      qsa(selector).forEach((element) => {
        // Avoid overriding the reveal transform on the same element.
        if (element.classList.contains("reveal")) return;
        element.classList.add("parallax");
        parallaxItems.push({
          element,
          speed,
          hero: selector === ".hero-scene" || selector === ".hero-visual"
        });
      });
    });

    updateParallax();
    window.addEventListener("scroll", requestParallax, { passive: true });
    window.addEventListener("resize", requestParallax, { passive: true });
    if (typeof compactParallax.addEventListener === "function") {
      compactParallax.addEventListener("change", updateParallax);
    }
  }

  function requestParallax() {
    if (parallaxTick) return;
    parallaxTick = true;
    window.requestAnimationFrame(() => {
      updateParallax();
      parallaxTick = false;
    });
  }

  function updateParallax() {
    const viewport = window.innerHeight;
    parallaxItems.forEach(({ element, speed, hero }) => {
      // On phones the hero scene sits close to the copy: parallax would make
      // the panels overlap the text, so keep the scene anchored.
      if (hero && compactParallax.matches) {
        element.style.setProperty("--py", "0px");
        return;
      }
      const rect = element.getBoundingClientRect();
      if (rect.bottom < -200 || rect.top > viewport + 200) return;
      const center = rect.top + rect.height / 2 - viewport / 2;
      const offset = clamp(-center * speed, -90, 90);
      element.style.setProperty("--py", `${offset.toFixed(1)}px`);
    });
  }

  /* ------------------------------------------------------------------------
     Sticky narrative sequence
     ------------------------------------------------------------------------ */
  function initStickySequence() {
    qsa("[data-sticky-seq]").forEach((section) => {
      const steps = qsa("[data-step]", section);
      const counter = section.querySelector("[data-seq-index]");
      const stage = section.querySelector("[data-seq-stage]");

      if (!steps.length) return;

      let ticking = false;

      function update() {
        ticking = false;
        const rect = section.getBoundingClientRect();
        const total = rect.height - window.innerHeight;
        const progress = total > 0 ? clamp(-rect.top / total, 0, 1) : 0;
        section.style.setProperty("--seq", progress.toFixed(4));

        // Active step is the last step whose top passed 62% of the viewport.
        const threshold = window.innerHeight * 0.62;
        let active = 0;
        steps.forEach((step, index) => {
          if (step.getBoundingClientRect().top < threshold) active = index;
        });

        steps.forEach((step, index) => {
          step.classList.toggle("is-active", index === active);
          step.classList.toggle("is-past", index < active);
        });

        if (counter) {
          counter.textContent = String(active + 1).padStart(2, "0");
        }
        if (stage) {
          stage.dataset.stage = String(active);
        }
      }

      function request() {
        if (ticking) return;
        ticking = true;
        window.requestAnimationFrame(update);
      }

      update();
      window.addEventListener("scroll", request, { passive: true });
      window.addEventListener("resize", request, { passive: true });
    });
  }

  /* ------------------------------------------------------------------------
     Section rail
     ------------------------------------------------------------------------ */
  function initSectionRail() {
    const main = document.querySelector("main");
    if (!main || document.querySelector(".section-rail")) return;

    // Only sections that own their heading are worth a dot: a wrapper section
    // would duplicate the title of the section it contains.
    const sections = qsa("section", main).filter((section) => {
      if (section.closest("[hidden]")) return false;
      const heading = section.querySelector("h2");
      return heading ? heading.closest("section") === section : false;
    });
    if (sections.length < 2) return;

    const usedIds = new Set(qsa("[id]").map((element) => element.id));

    const rail = document.createElement("nav");
    rail.className = "section-rail";
    rail.setAttribute("aria-label", "Sezioni della pagina");

    const links = [];
    sections.forEach((section, index) => {
      if (!section.id) {
        let counter = index + 1;
        let id = `sezione-${counter}`;
        while (usedIds.has(id)) {
          counter += 1;
          id = `sezione-${counter}`;
        }
        section.id = id;
        usedIds.add(id);
      }

      const heading = section.querySelector("h2");
      let label = heading ? heading.textContent : section.id;
      label = label.replace(/\s+/g, " ").trim();
      if (!label) label = `Sezione ${index + 1}`;

      const link = document.createElement("a");
      link.className = "rail-link";
      link.href = `#${section.id}`;
      link.setAttribute("aria-label", label);
      link.innerHTML = `<span class="rail-dot" aria-hidden="true"></span><span class="rail-label" aria-hidden="true">${label}</span>`;
      rail.appendChild(link);
      links.push({ link, section });
    });

    document.body.appendChild(rail);

    let activeLink = null;

    function setActive(link) {
      if (link === activeLink) return;
      activeLink = link;
      links.forEach((item) => {
        const isActive = item.link === link;
        item.link.classList.toggle("is-active", isActive);
        if (isActive) item.link.setAttribute("aria-current", "true");
        else item.link.removeAttribute("aria-current");
      });
    }

    // Scroll position based: unlike an IntersectionObserver threshold, this
    // keeps the right dot lit even inside sections taller than the viewport.
    function updateActive() {
      const marker = window.scrollY + window.innerHeight * 0.38;
      let current = null;
      links.forEach((item) => {
        const top = item.section.getBoundingClientRect().top + window.scrollY;
        if (top <= marker) current = item.link;
      });
      const atBottom =
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 2;
      if (atBottom) current = links[links.length - 1].link;
      setActive(current);
    }

    let ticking = false;
    function requestUpdate() {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        ticking = false;
        updateActive();
      });
    }

    links.forEach(({ link, section }) => {
      link.addEventListener("click", (event) => {
        event.preventDefault();
        section.scrollIntoView({
          behavior: reducedMotion() ? "auto" : "smooth",
          block: "start"
        });
        if (window.history && window.history.replaceState) {
          window.history.replaceState(null, "", `#${section.id}`);
        }
        setActive(link);
      });
    });

    window.addEventListener("scroll", requestUpdate, { passive: true });
    window.addEventListener("resize", requestUpdate, { passive: true });
    updateActive();
  }

  /* ------------------------------------------------------------------------
     Counters
     ------------------------------------------------------------------------ */
  function animateCounter(element) {
    const target = Number.parseFloat(element.dataset.count);
    if (Number.isNaN(target)) return;

    const decimals = Number.parseInt(element.dataset.decimals || "0", 10);
    const prefix = element.dataset.prefix || "";
    const suffix = element.dataset.suffix || "";
    const formatter = new Intl.NumberFormat("it-IT", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    });

    if (reducedMotion() || target === 0) {
      element.textContent = `${prefix}${formatter.format(target)}${suffix}`;
      return;
    }

    const duration = Number.parseInt(element.dataset.duration || "1600", 10);
    const start = performance.now();

    function frame(now) {
      const elapsed = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - elapsed, 3);
      element.textContent = `${prefix}${formatter.format(target * eased)}${suffix}`;
      if (elapsed < 1) {
        window.requestAnimationFrame(frame);
      } else {
        element.textContent = `${prefix}${formatter.format(target)}${suffix}`;
      }
    }
    window.requestAnimationFrame(frame);
  }

  function initCounters() {
    const counters = qsa("[data-count]");
    if (!counters.length) return;

    if (!("IntersectionObserver" in window)) {
      counters.forEach(animateCounter);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          animateCounter(entry.target);
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.5 }
    );
    counters.forEach((counter) => observer.observe(counter));
  }

  /* ------------------------------------------------------------------------
     Typewriter
     ------------------------------------------------------------------------ */
  function initTypewriter() {
    const elements = qsa("[data-typewriter]");
    if (!elements.length) return;

    elements.forEach((element) => {
      const words = (element.dataset.typewriter || "")
        .split("|")
        .map((word) => word.trim())
        .filter(Boolean);
      if (!words.length) return;

      element.classList.add("type-caret");
      element.textContent = words[0];
      if (reducedMotion() || words.length === 1) return;

      let wordIndex = 0;
      let charIndex = words[0].length;
      let deleting = false;

      function tick() {
        const word = words[wordIndex];
        charIndex += deleting ? -1 : 1;
        element.textContent = word.slice(0, Math.max(0, charIndex));
        let delay = deleting ? 38 : 72;
        if (!deleting && charIndex >= word.length) {
          deleting = true;
          delay = 1700;
        } else if (deleting && charIndex <= 0) {
          deleting = false;
          wordIndex = (wordIndex + 1) % words.length;
          charIndex = 0;
          delay = 320;
        }
        window.setTimeout(tick, delay);
      }
      window.setTimeout(tick, 1900);
    });
  }

  /* ------------------------------------------------------------------------
     Page transitions between local pages
     ------------------------------------------------------------------------ */
  function initPageTransition() {
    const overlay = document.createElement("div");
    overlay.className = "page-transition";
    overlay.setAttribute("aria-hidden", "true");
    overlay.innerHTML = "<span>inside llms</span>";
    document.body.appendChild(overlay);

    let leaving = false;

    function isInternal(anchor) {
      if (anchor.target === "_blank" || anchor.hasAttribute("download")) {
        return false;
      }
      if (anchor.origin !== window.location.origin) return false;
      const raw = anchor.getAttribute("href") || "";
      if (!raw || raw.startsWith("#") || raw.startsWith("mailto:")) return false;
      const url = new URL(anchor.href, window.location.href);
      if (url.hash && url.pathname === window.location.pathname) return false;
      return /\.html?$/i.test(url.pathname);
    }

    document.addEventListener("click", (event) => {
      if (leaving) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = event.target.closest("a[href]");
      if (!anchor || !isInternal(anchor)) return;

      event.preventDefault();
      leaving = true;
      const target = anchor.href;
      const delay = reducedMotion() ? 0 : 380;
      document.body.classList.add("is-leaving");
      window.setTimeout(() => {
        window.location.href = target;
      }, delay);
    });

    window.addEventListener("pageshow", () => {
      leaving = false;
      document.body.classList.remove("is-leaving");
    });
  }

  /* ------------------------------------------------------------------------
     Boot
     ------------------------------------------------------------------------ */
  Site.animations = {
    init() {
      initScenes();
      initSplitText();
      initReveal();
      initTilt();
      initMagnetic();
      initCursor();
      initParallax();
      initStickySequence();
      initSectionRail();
      initCounters();
      initTypewriter();
      initField();
      initPageTransition();
    }
  };
})();
