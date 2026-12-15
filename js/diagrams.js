/* ==========================================================================
   diagrams.js
   Interactive SVG diagrams, attention demo, Canvas loss chart and
   the illustrative energy calculator.
   ========================================================================== */
(function () {
  "use strict";

  const Site = (window.Site = window.Site || {});
  const reduceMotion = () =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const qsa = (selector, root = document) =>
    Array.from(root.querySelectorAll(selector));
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  /* ------------------------------------------------------------------------
     1. Content registry for the interactive diagrams
     ------------------------------------------------------------------------ */
  const DIAGRAMS = {
    home: {
      input: {
        tag: "01 · Input",
        title: "Una domanda in linguaggio naturale",
        body: "Tutto parte da un testo: una domanda, un'istruzione, un documento. Il modello non vede lettere o parole come noi, ma una sequenza di numeri.",
        meta: "Il prompt è il contesto di partenza."
      },
      tokens: {
        tag: "02 · Token",
        title: "Il testo diventa token",
        body: "Il testo viene spezzato in unità più piccole chiamate token: parole intere, pezzi di parola, punteggiatura. Ogni token ha un identificatore numerico.",
        meta: "1 token non coincide sempre con 1 parola."
      },
      network: {
        tag: "03 · Modello",
        title: "Miliardi di parametri al lavoro",
        body: "I token attraversano decine di strati transformer. L'attenzione collega le parti rilevanti del contesto e la rete calcola una distribuzione di probabilità per il prossimo token.",
        meta: "Non c'è un database di risposte: c'è una funzione appresa."
      },
      logits: {
        tag: "04 · Probabilità",
        title: "Una classifica di possibilità",
        body: "Per ogni posizione il modello produce un punteggio (logit) per ogni token del vocabolario. Softmax trasforma i punteggi in probabilità.",
        meta: "La scelta non è deterministica: dipende dal campionamento."
      },
      output: {
        tag: "05 · Output",
        title: "La risposta, un token alla volta",
        body: "Il token scelto viene aggiunto alla sequenza e il processo ricomincia. La risposta finale è il risultato di molte generazioni successive.",
        meta: "Generazione autoregressiva: prevede, aggiunge, ripete."
      }
    },

    transformer: {
      tokens: {
        tag: "Input",
        title: "Tokenizzazione",
        body: "Il testo viene diviso in token con un algoritmo come BPE o SentencePiece. Ogni token viene mappato a un indice del vocabolario. La stessa frase può produrre un numero diverso di token in lingue diverse.",
        meta: "Esempio: «incomprensibile» può diventare più token."
      },
      embedding: {
        tag: "Rappresentazione",
        title: "Embedding",
        body: "Ogni token diventa un vettore denso di numeri (per esempio 4096 dimensioni). Durante l'addestramento il modello impara vettori vicini per concetti usati in contesti simili.",
        meta: "Gli embedding catturano similarità distribuzionale, non significati garantiti."
      },
      position: {
        tag: "Ordine",
        title: "Codifica posizionale",
        body: "L'attenzione da sola non conosce l'ordine delle parole. La codifica posizionale (sinusoidale o RoPE nei modelli recenti) aggiunge informazioni sulla posizione di ogni token.",
        meta: "Senza posizione, «il cane morde l'uomo» e «l'uomo morde il cane» sarebbero equivalenti."
      },
      attention: {
        tag: "Nucleo",
        title: "Self-attention multi-head",
        body: "Ogni token produce una query, una chiave e un valore. I punteggi query-chiave stabiliscono quanto ogni token deve guardare gli altri; più teste di attenzione catturano relazioni diverse (sintassi, riferimenti, entità).",
        meta: "Formula: softmax(QKᵀ / √dₖ) · V."
      },
      ffn: {
        tag: "Trasformazione",
        title: "Rete feed-forward",
        body: "Dopo l'attenzione, ogni posizione attraversa due strati lineari con una non linearità (GELU o SwiGLU). Questa parte aumenta la capacità del modello di trasformare le rappresentazioni.",
        meta: "Contiene la maggior parte dei parametri in molti transformer."
      },
      norm: {
        tag: "Stabilità",
        title: "Residui e normalizzazione",
        body: "Le connessioni residue sommano l'input all'output di ogni sotto-strato, facilitando il flusso dei gradienti. La normalizzazione (LayerNorm o RMSNorm) stabilizza i valori.",
        meta: "Senza residui, reti molto profonde sarebbero difficili da addestrare."
      },
      logits: {
        tag: "Uscita",
        title: "Logit sul vocabolario",
        body: "L'ultimo strato proietta la rappresentazione su un vettore grande quanto il vocabolario. Ogni valore è un logit: un punteggio non normalizzato per il token successivo.",
        meta: "Un vocabolario può contenere da decine di migliaia a centinaia di migliaia di token."
      },
      sampling: {
        tag: "Scelta",
        title: "Campionamento",
        body: "Softmax trasforma i logit in probabilità. Temperature, top-k e top-p controllano quanto la scelta sia conservativa o creativa. È qui che nasce la variabilità delle risposte.",
        meta: "Temperatura 0 tende a scegliere sempre il token più probabile."
      }
    },

    training: {
      data: {
        tag: "Fase 1",
        title: "Raccolta e filtraggio dei dati",
        body: "Il pre-training usa enormi quantità di testo pubblico, libri, codice e documenti. Prima si rimuovono duplicati, spam, contenuti tossici e dati di bassa qualità; si affrontano anche questioni di licenza e privacy.",
        meta: "La qualità e la composizione del corpus influenzano il comportamento del modello."
      },
      tokenizer: {
        tag: "Fase 2",
        title: "Costruzione del vocabolario",
        body: "Il tokenizzatore impara a segmentare il testo in sotto-parole frequenti. Un vocabolario più grande riduce la lunghezza delle sequenze, ma aumenta la dimensione dello strato di output.",
        meta: "Il tokenizzatore resta fisso durante l'addestramento del modello."
      },
      pretrain: {
        tag: "Fase 3",
        title: "Pre-training autoregressivo",
        body: "Il modello legge miliardi di sequenze e impara a prevedere il token successivo. Non serve un'etichetta umana: il testo stesso fornisce il segnale di supervisione. È la fase più costosa in calcolo ed energia.",
        meta: "Obiettivo: minimizzare la cross-entropy sul token successivo."
      },
      sft: {
        tag: "Fase 4",
        title: "Supervised fine-tuning",
        body: "Con esempi di istruzione e risposta scritti o selezionati da persone, il modello impara il formato del dialogo, a seguire istruzioni e a rifiutare richieste problematiche.",
        meta: "Meno dati, molto più curati rispetto al pre-training."
      },
      rlhf: {
        tag: "Fase 5",
        title: "Allineamento con preferenze",
        body: "RLHF addestra un modello di ricompensa sulle preferenze umane e ottimizza il modello con PPO. Alternative più semplici come DPO lavorano direttamente sulle coppie di risposte preferite.",
        meta: "L'allineamento è un processo, non una garanzia di correttezza."
      },
      eval: {
        tag: "Fase 6",
        title: "Valutazione e red teaming",
        body: "Benchmark, test di ragionamento, verifiche di sicurezza e red teaming cercano di misurare capacità e debolezze. I risultati vanno letti con cautela per il rischio di contaminazione dei dati di test.",
        meta: "Una buona valutazione include errori, limiti e comportamenti imprevisti."
      }
    },

    hardware: {
      cluster: {
        tag: "Scala",
        title: "Cluster di calcolo",
        body: "Un training frontier può usare migliaia di acceleratori collegati per settimane. Il cluster comprende rete ad alta velocità, storage, alimentazione e raffreddamento.",
        meta: "La potenza di calcolo si misura in operazioni al secondo (FLOP/s)."
      },
      node: {
        tag: "Nodo",
        title: "Nodo con più GPU",
        body: "Un singolo server può ospitare 8 GPU collegate da interconnessioni dedicate. La memoria e la banda tra GPU diventano spesso il vero collo di bottiglia.",
        meta: "Le GPU non lavorano isolate: comunicano continuamente."
      },
      gpu: {
        tag: "Acceleratore",
        title: "GPU",
        body: "Le GPU sono ottimizzate per moltissime operazioni in parallelo, in particolare moltiplicazioni di matrici. Le unità tensor core accelerano i calcoli in precisione ridotta (FP16, BF16, FP8).",
        meta: "La precisione ridotta aumenta la velocità e riduce la memoria usata."
      },
      hbm: {
        tag: "Memoria",
        title: "Memoria HBM",
        body: "I pesi del modello e la cache delle chiavi/valori devono stare in memoria ad alta banda. Se il modello non entra, si usano partizionamento, offloading o precisione ridotta.",
        meta: "Banda di memoria e capacità sono vincoli distinti."
      },
      network: {
        tag: "Interconnessione",
        title: "NVLink e InfiniBand",
        body: "Il parallelismo dei dati, dei tensori e dei pipeline richiede scambi continui di gradienti e attivazioni. La rete determina quanto il cluster scala davvero.",
        meta: "Un cluster veloce ma mal bilanciato spreca acceleratori."
      },
      cooling: {
        tag: "Impianto",
        title: "Raffreddamento",
        body: "Le GPU producono molto calore. Si passa da raffreddamento ad aria a soluzioni liquide dirette. Il PUE misura l'efficienza complessiva del data center: più vicino a 1, meglio è.",
        meta: "Il consumo non è solo quello dei chip."
      },
      grid: {
        tag: "Impatto",
        title: "Energia e rete elettrica",
        body: "Un data center può richiedere decine o centinaia di megawatt. La posizione, la disponibilità di energia rinnovabile e l'uso dell'acqua incidono sull'impronta ambientale.",
        meta: "Il costo energetico va considerato su tutto il ciclo di vita."
      }
    },

    security: {
      user: {
        tag: "Attore",
        title: "Utente e interfaccia",
        body: "L'utente interagisce tramite una chat, un'API o un agente. Ogni input può contenere istruzioni legittime, dati sensibili o tentativi di manipolazione.",
        meta: "L'interfaccia non è un confine di sicurezza."
      },
      prompt: {
        tag: "Input",
        title: "Prompt e contesto",
        body: "Il prompt include istruzioni di sistema, messaggi utente e contenuti recuperati. Il modello non distingue in modo affidabile tra istruzioni e dati: per questo la prompt injection è possibile.",
        meta: "Contenuto non fidato dentro il contesto = rischio."
      },
      attacker: {
        tag: "Minaccia",
        title: "Prompt injection",
        body: "Un attaccante inserisce istruzioni malevole in un testo, in una pagina web o in un documento. Se il modello le esegue, può rivelare dati, chiamare strumenti o ignorare le regole.",
        meta: "Diretta (utente) o indiretta (documento, sito, email)."
      },
      model: {
        tag: "Modello",
        title: "Modello e allineamento",
        body: "Le difese di allineamento riducono i comportamenti indesiderati, ma non eliminano la possibilità di jailbreak. Il modello non è un confine di sicurezza né un'autorità infallibile.",
        meta: "Difesa in profondità: mai affidarsi a un solo controllo."
      },
      tools: {
        tag: "Azione",
        title: "Strumenti e agenti",
        body: "Se il modello può inviare email, eseguire codice o modificare file, un errore diventa un'azione reale. Servono permessi minimi, sandbox, conferme umane e registri delle operazioni.",
        meta: "Più autonomia significa più superficie d'attacco."
      },
      data: {
        tag: "Dati",
        title: "Dati e RAG",
        body: "Documenti avvelenati possono introdurre istruzioni o informazioni false. Anche i dati personali recuperati da una base documentale possono finire nella risposta sbagliata.",
        meta: "Verificare provenienza e autorizzazione dei dati."
      },
      guard: {
        tag: "Difesa",
        title: "Controlli e monitoraggio",
        body: "Filtri di input/output, classificatori, limiti di velocità, logging, isolamento e revisione umana riducono il rischio. La sicurezza è un processo continuo di test e aggiornamento.",
        meta: "Nessun controllo è sufficiente da solo."
      }
    }
  };

  /* ------------------------------------------------------------------------
     2. Generic interactive diagrams
     ------------------------------------------------------------------------ */
  function initDiagrams() {
    document.querySelectorAll("[data-diagram]").forEach((shell) => {
      const registry = DIAGRAMS[shell.dataset.diagram];
      if (!registry) return;

      const nodes = Array.from(
        shell.querySelectorAll("[data-diagram-node]")
      );
      const panel = shell.querySelector("[data-diagram-panel]");
      if (!nodes.length || !panel) return;

      const tagEl = panel.querySelector("[data-diagram-tag]");
      const titleEl = panel.querySelector("[data-diagram-title]");
      const bodyEl = panel.querySelector("[data-diagram-body]");
      const metaEl = panel.querySelector("[data-diagram-meta]");

      function activate(node) {
        const key = node.dataset.diagramNode;
        const item = registry[key];
        if (!item) return;

        nodes.forEach((candidate) => {
          const active = candidate === node;
          candidate.classList.toggle("is-active", active);
          candidate.setAttribute("aria-pressed", String(active));
        });

        if (tagEl) tagEl.textContent = item.tag;
        if (titleEl) titleEl.textContent = item.title;
        if (bodyEl) bodyEl.textContent = item.body;
        if (metaEl) metaEl.textContent = item.meta;

        if (!reduceMotion() && typeof panel.animate === "function") {
          panel.animate(
            [
              { opacity: 0.35, transform: "translateY(5px)" },
              { opacity: 1, transform: "translateY(0)" }
            ],
            { duration: 260, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
          );
        }
      }

      nodes.forEach((node) => {
        const key = node.dataset.diagramNode;
        const item = registry[key];
        node.setAttribute("role", "button");
        node.setAttribute("tabindex", "0");
        node.setAttribute("aria-pressed", "false");
        if (!node.hasAttribute("aria-label") && item) {
          node.setAttribute("aria-label", `Dettagli: ${item.title}`);
        }

        node.addEventListener("click", () => activate(node));
        node.addEventListener("keydown", (event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            activate(node);
          }
        });
      });

      activate(nodes[0]);
    });
  }

  /* ------------------------------------------------------------------------
     3. Attention demo
     ------------------------------------------------------------------------ */
  const ATTENTION = {
    Il: {
      note: "L'articolo si aggancia al nome che determina: «gatto». È un legame grammaticale, non una comprensione umana.",
      weights: { gatto: 0.38, divano: 0.16, dorme: 0.11, stanco: 0.08 }
    },
    gatto: {
      note: "Il soggetto guarda il verbo e l'aggettivo che lo descrive. In modelli reali più teste seguono relazioni diverse: soggetto-verbo, entità, coreferenza.",
      weights: { dorme: 0.32, "è": 0.21, stanco: 0.18, divano: 0.09 }
    },
    dorme: {
      note: "Il verbo collega il soggetto «gatto» e il luogo «divano». L'attenzione distribuisce il contesto necessario per predire cosa viene dopo.",
      weights: { gatto: 0.36, divano: 0.2, sul: 0.12, "è": 0.08 }
    },
    sul: {
      note: "La preposizione si lega al nome che introduce: «divano». Le preposizioni sono un esempio di come il modello usi il contesto locale.",
      weights: { divano: 0.55, dorme: 0.14, gatto: 0.07 }
    },
    divano: {
      note: "Il luogo riceve attenzione dalla preposizione e dal verbo. Il modello collega gli oggetti alle azioni anche quando sono distanti nella frase.",
      weights: { sul: 0.4, dorme: 0.18, gatto: 0.1 }
    },
    perché: {
      note: "La congiunzione prepara una spiegazione: il modello guarda avanti verso «stanco», che motiva l'azione.",
      weights: { stanco: 0.34, dorme: 0.23, gatto: 0.15 }
    },
    "è": {
      note: "Il verbo essere collega il soggetto all'aggettivo. «È stanco» è una struttura predicativa: il modello distribuisce attenzione tra i due elementi.",
      weights: { stanco: 0.48, gatto: 0.19, dorme: 0.1 }
    },
    stanco: {
      note: "L'aggettivo si riferisce al gatto, non al divano: un esempio semplice di risoluzione di un riferimento ambiguo. Non è sempre così nei casi complessi.",
      weights: { gatto: 0.44, "è": 0.26, perché: 0.11 }
    }
  };

  function initAttentionDemo() {
    document.querySelectorAll("[data-attention-demo]").forEach((demo) => {
      const tokens = Array.from(demo.querySelectorAll("[data-token]"));
      const panel = demo.querySelector("[data-attention-panel]");
      if (!tokens.length || !panel) return;

      const titleEl = panel.querySelector("[data-attention-title]");
      const noteEl = panel.querySelector("[data-attention-note]");
      const barsEl = panel.querySelector("[data-attention-bars]");

      function activate(tokenButton) {
        const token = tokenButton.dataset.token;
        const data = ATTENTION[token];
        if (!data) return;

        tokens.forEach((button) => {
          const isQuery = button === tokenButton;
          const weight = data.weights[button.dataset.token] || 0;
          button.classList.toggle("is-query", isQuery);
          button.classList.toggle("is-related", !isQuery && weight > 0);
          button.style.setProperty("--w", String(weight));
          button.setAttribute("aria-pressed", String(isQuery));
        });

        if (titleEl) {
          titleEl.textContent = `«${token}» presta attenzione a…`;
        }
        if (noteEl) noteEl.textContent = data.note;

        if (barsEl) {
          barsEl.replaceChildren();
          Object.entries(data.weights)
            .sort((a, b) => b[1] - a[1])
            .forEach(([target, weight]) => {
              const row = document.createElement("div");
              row.className = "attn-bar-row";

              const label = document.createElement("span");
              label.textContent = target;

              const track = document.createElement("div");
              track.className = "attn-bar";
              const fill = document.createElement("span");
              fill.style.setProperty("--w", String(weight));
              track.appendChild(fill);

              const value = document.createElement("span");
              value.textContent = `${Math.round(weight * 100)}%`;

              row.append(label, track, value);
              barsEl.appendChild(row);
            });
        }
      }

      tokens.forEach((button) => {
        button.addEventListener("click", () => activate(button));
      });

      const initial =
        tokens.find((button) => button.dataset.token === "gatto") || tokens[0];
      activate(initial);
    });
  }

  /* ------------------------------------------------------------------------
     4. Canvas: training loss curve
     ------------------------------------------------------------------------ */
  function buildLossSeries() {
    const train = [];
    const validation = [];

    for (let i = 0; i <= 100; i += 2) {
      const x = i / 100;
      train.push({
        x,
        y:
          2.55 * Math.exp(-x * 3.4) +
          0.62 +
          0.035 * Math.sin(i * 1.7) +
          0.02 * Math.sin(i * 0.53)
      });

      let val =
        2.72 * Math.exp(-x * 3.1) +
        0.74 +
        0.04 * Math.sin(i * 1.31);
      // Overfitting: validation loss starts rising after ~76% of training.
      if (x > 0.76) val += (x - 0.76) * 1.25;

      validation.push({ x, y: val });
    }

    return { train, validation };
  }

  function initLossChart() {
    const shell = document.querySelector('[data-chart="loss"]');
    if (!shell) return;

    const canvas = shell.querySelector("canvas");
    if (!canvas) return;

    const context = canvas.getContext("2d");
    if (!context) return;

    const series = buildLossSeries();
    const styles = window.getComputedStyle(document.documentElement);
    const accent = styles.getPropertyValue("--accent").trim() || "#45e3ff";
    const accent2 =
      styles.getPropertyValue("--accent-2").trim() || "#9b8cff";
    const maxLoss = 3.1;
    let rafId = null;
    let progress = 0;

    function draw(current) {
      const rect = canvas.getBoundingClientRect();
      if (rect.width < 40) return;

      const width = Math.max(280, Math.floor(rect.width));
      const height = Math.max(220, Math.min(360, Math.floor(width * 0.44)));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.height = `${height}px`;
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      context.clearRect(0, 0, width, height);

      const pad = { top: 24, right: 18, bottom: 38, left: 46 };
      const plotW = width - pad.left - pad.right;
      const plotH = height - pad.top - pad.bottom;

      const xFor = (value) => pad.left + value * plotW;
      const yFor = (value) => pad.top + (1 - value / maxLoss) * plotH;

      // Grid and y labels
      context.font = '11px "Cascadia Code", Consolas, monospace';
      context.textAlign = "right";
      context.textBaseline = "middle";
      for (let i = 0; i <= 3; i += 1) {
        const y = yFor(i);
        context.strokeStyle = "rgba(140, 168, 220, 0.12)";
        context.lineWidth = 1;
        context.beginPath();
        context.moveTo(pad.left, y);
        context.lineTo(width - pad.right, y);
        context.stroke();

        context.fillStyle = "#6f7e9c";
        context.fillText(String(i), pad.left - 10, y);
      }

      // X labels
      context.textAlign = "center";
      context.textBaseline = "top";
      [0, 0.25, 0.5, 0.75, 1].forEach((value) => {
        const x = xFor(value);
        context.fillStyle = "#6f7e9c";
        context.fillText(`${Math.round(value * 100)}%`, x, height - pad.bottom + 10);
      });

      context.textAlign = "left";
      context.textBaseline = "alphabetic";
      context.fillStyle = "#7e8fae";
      context.fillText("loss (errore)", pad.left, 14);

      // Early stopping marker
      if (current > 0.76) {
        const x = xFor(0.78);
        context.save();
        context.setLineDash([4, 5]);
        context.strokeStyle = "rgba(255, 194, 102, 0.55)";
        context.beginPath();
        context.moveTo(x, pad.top);
        context.lineTo(x, height - pad.bottom);
        context.stroke();
        context.restore();

        context.fillStyle = "#ffc266";
        context.textAlign = "right";
        context.fillText("early stopping", x - 7, pad.top + 12);
        context.textAlign = "left";
      }

      function drawSeries(points, color) {
        const visible = points.filter((point) => point.x <= current);
        if (visible.length < 2) return;

        context.save();
        context.strokeStyle = color;
        context.lineWidth = 2.4;
        context.lineJoin = "round";
        context.lineCap = "round";
        context.shadowColor = color;
        context.shadowBlur = 10;
        context.beginPath();
        visible.forEach((point, index) => {
          const x = xFor(point.x);
          const y = yFor(Math.min(maxLoss, point.y));
          if (index === 0) context.moveTo(x, y);
          else context.lineTo(x, y);
        });
        context.stroke();
        context.restore();

        const last = visible[visible.length - 1];
        context.fillStyle = color;
        context.beginPath();
        context.arc(
          xFor(last.x),
          yFor(Math.min(maxLoss, last.y)),
          3.4,
          0,
          Math.PI * 2
        );
        context.fill();
      }

      drawSeries(series.train, accent);
      drawSeries(series.validation, accent2);
    }

    function animate() {
      if (reduceMotion()) {
        progress = 1;
        draw(1);
        return;
      }

      if (rafId) window.cancelAnimationFrame(rafId);
      const duration = 1900;
      const start = performance.now();

      function step(now) {
        const elapsed = Math.min(1, (now - start) / duration);
        progress = 1 - Math.pow(1 - elapsed, 3);
        draw(progress);
        if (elapsed < 1) {
          rafId = window.requestAnimationFrame(step);
        } else {
          progress = 1;
          draw(1);
          rafId = null;
        }
      }

      rafId = window.requestAnimationFrame(step);
    }

    draw(0);

    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            animate();
            observer.disconnect();
          }
        },
        { threshold: 0.35 }
      );
      observer.observe(shell);
    } else {
      animate();
    }

    // Redraw at the current progress after layout changes.
    let resizeTimer = null;
    const onResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        if (rafId) window.cancelAnimationFrame(rafId);
        rafId = null;
        draw(progress || 0.02);
      }, 140);
    };

    if ("ResizeObserver" in window) {
      new ResizeObserver(onResize).observe(shell);
    } else {
      window.addEventListener("resize", onResize, { passive: true });
    }
  }

  /* ------------------------------------------------------------------------
     5. Illustrative energy calculator
     ------------------------------------------------------------------------ */
  function initEnergyCalculator() {
    const calculator = document.querySelector("[data-energy-calc]");
    if (!calculator) return;

    const range = calculator.querySelector("[data-token-range]");
    const tokensOut = calculator.querySelector("[data-tokens-out]");
    const valueOut = calculator.querySelector("[data-energy-value]");
    const unitOut = calculator.querySelector("[data-energy-unit]");
    const compareOut = calculator.querySelector("[data-energy-compare]");
    if (!range || !valueOut) return;

    const factors = { small: 0.0002, medium: 0.0006, large: 0.0012 };
    const tokenFormatter = new Intl.NumberFormat("it-IT");

    function selectedFactor() {
      const selected = calculator.querySelector(
        'input[name="model-size"]:checked'
      );
      return factors[selected ? selected.value : "medium"] || factors.medium;
    }

    function update() {
      const tokens = Number.parseInt(range.value, 10) || 0;
      const wh = tokens * selectedFactor();

      if (tokensOut) tokensOut.textContent = tokenFormatter.format(tokens);

      let value;
      let unit;
      if (wh >= 1000) {
        value = (wh / 1000).toFixed(2).replace(".", ",");
        unit = "kWh";
      } else if (wh >= 1) {
        value = wh.toFixed(1).replace(".", ",");
        unit = "Wh";
      } else {
        value = Math.round(wh * 1000).toString();
        unit = "mWh";
      }

      valueOut.textContent = value;
      if (unitOut) unitOut.textContent = unit;

      if (compareOut) {
        // Comparison with a 10 W LED bulb, clearly labelled as illustrative.
        const minutes = (wh / 10) * 60;
        let comparison;
        if (minutes >= 1440) {
          comparison = `${(minutes / 1440).toFixed(1).replace(".", ",")} giorni`;
        } else if (minutes >= 60) {
          comparison = `${(minutes / 60).toFixed(1).replace(".", ",")} ore`;
        } else {
          comparison = `${Math.round(minutes)} minuti`;
        }
        compareOut.textContent = `Come una lampadina LED da 10 W accesa per ${comparison}.`;
      }
    }

    range.addEventListener("input", update);
    calculator.querySelectorAll('input[name="model-size"]').forEach((radio) => {
      radio.addEventListener("change", update);
    });
    update();
  }

  /* ------------------------------------------------------------------------
     6. Training run console
     ------------------------------------------------------------------------ */
  function initTrainConsole() {
    const consoles = qsa("[data-train-console]");
    if (!consoles.length) return;

    const RUNS = [
      {
        step: "0",
        loss: "4,82",
        lr: "3e-4",
        status: "Corpus filtrato: deduplicazione, qualità, licenze. Si costruisce il vocabolario BPE."
      },
      {
        step: "4.200",
        loss: "2,31",
        lr: "3e-4",
        status: "Batch in memoria: sequenze impacchettate, maschere di attenzione e shift dei target."
      },
      {
        step: "128.000",
        loss: "1,74",
        lr: "2,4e-4",
        status: "Forward e backward: i gradienti attraversano i blocchi e aggiornano i pesi."
      },
      {
        step: "246.000",
        loss: "1,41",
        lr: "1,2e-4",
        status: "Validazione: la loss di training scende, quella di validazione inizia a stabilizzarsi."
      },
      {
        step: "12.000",
        loss: "1,08",
        lr: "5e-5",
        status: "Fase di allineamento: istruzioni curate, preferenze e controllo delle regressioni."
      }
    ];

    consoles.forEach((consoleEl) => {
      const stepOut = consoleEl.querySelector('[data-metric="step"]');
      const lossOut = consoleEl.querySelector('[data-metric="loss"]');
      const lrOut = consoleEl.querySelector('[data-metric="lr"]');
      const status = consoleEl.querySelector("[data-train-status]");
      let last = -1;

      function sync() {
        const stage = clamp(Number(consoleEl.dataset.stage || 0), 0, RUNS.length - 1);
        if (stage === last) return;
        last = stage;
        const run = RUNS[stage];
        if (stepOut) stepOut.textContent = run.step;
        if (lossOut) lossOut.textContent = run.loss;
        if (lrOut) lrOut.textContent = run.lr;
        if (status) status.textContent = run.status;
      }

      sync();

      if ("MutationObserver" in window) {
        const observer = new MutationObserver(sync);
        observer.observe(consoleEl, {
          attributes: true,
          attributeFilter: ["data-stage"]
        });
      }

      const dot = consoleEl.querySelector(".train-dot");
      const trainPath = consoleEl.querySelector(".train-line--train");
      const host = consoleEl.closest("[data-sticky-seq]");

      if (dot && trainPath && host) {
        let ticking = false;

        function moveDot() {
          ticking = false;
          const seq = Number.parseFloat(
            host.style.getPropertyValue("--seq")
          ) || 0;
          const t = Math.min(0.06 + clamp(seq, 0, 1) * 0.94, 1);
          const length = trainPath.getTotalLength();
          if (!length) return;
          const point = trainPath.getPointAtLength(length * t);
          dot.setAttribute("cx", point.x.toFixed(1));
          dot.setAttribute("cy", point.y.toFixed(1));
        }

        function requestDot() {
          if (ticking) return;
          ticking = true;
          window.requestAnimationFrame(moveDot);
        }

        window.addEventListener("scroll", requestDot, { passive: true });
        window.addEventListener("resize", requestDot, { passive: true });
        moveDot();
      }
    });
  }

  /* ------------------------------------------------------------------------
     7. Interactive RAG flow
     ------------------------------------------------------------------------ */
  function initRagFlow() {
    const flows = qsa("[data-rag-flow]");
    if (!flows.length) return;

    const STEPS = [
      {
        label: "Domanda",
        nodes: ["query", "retriever"],
        paths: [0],
        state: "01 · La domanda viene trasformata in un vettore di ricerca"
      },
      {
        label: "Recupero",
        nodes: ["retriever", "corpus", "rerank"],
        paths: [1, 2],
        state: "02 · Il retriever estrae i passaggi più vicini dall'indice"
      },
      {
        label: "Contesto",
        nodes: ["rerank", "prompt", "model"],
        paths: [3, 4],
        state: "03 · I passaggi migliori entrano nel prompt insieme alla domanda"
      },
      {
        label: "Risposta",
        nodes: ["model", "answer", "sources"],
        paths: [5, 6],
        state: "04 · Il modello genera la risposta e cita le fonti recuperate"
      }
    ];

    const reduce = reduceMotion();

    flows.forEach((flow) => {
      const tabs = qsa("[data-rag-step]", flow);
      const nodes = qsa("[data-rag-node]", flow);
      const packets = qsa("[data-rag-packet]", flow);
      const state = flow.querySelector("[data-rag-state]");
      const paths = new Map();

      qsa("[data-rag-path]", flow).forEach((path) => {
        paths.set(Number(path.dataset.ragPath), path);
      });

      let current = 0;
      let manual = false;
      let autoTimer = null;
      let rafId = null;
      let lastTime = 0;

      function place(packet, index, time) {
        const path = paths.get(index);
        if (!path || typeof path.getTotalLength !== "function") return;
        const length = path.getTotalLength();
        if (!length) return;
        const t = reduce ? 0.62 : ((time / 2400) + index * 0.19) % 1;
        const point = path.getPointAtLength(length * t);
        packet.setAttribute("cx", point.x.toFixed(1));
        packet.setAttribute("cy", point.y.toFixed(1));
      }

      function frame(time) {
        if (!lastTime) lastTime = time;
        const step = STEPS[current];
        const active = step.paths;
        packets.forEach((packet) => {
          const index = Number(packet.dataset.ragPacket);
          if (active.indexOf(index) !== -1) place(packet, index, time);
        });
        rafId = window.requestAnimationFrame(frame);
      }

      function startFrame() {
        if (reduce || rafId) return;
        rafId = window.requestAnimationFrame(frame);
      }

      function stopFrame() {
        if (!rafId) return;
        window.cancelAnimationFrame(rafId);
        rafId = null;
        lastTime = 0;
      }

      function setStep(index, options) {
        current = clamp(index, 0, STEPS.length - 1);
        const step = STEPS[current];
        flow.dataset.step = String(current);
        flow.dataset.ragActive = step.nodes.join(" ");

        tabs.forEach((tab, tabIndex) => {
          const active = tabIndex === current;
          tab.classList.toggle("is-active", active);
          tab.setAttribute("aria-selected", active ? "true" : "false");
          tab.setAttribute("tabindex", active ? "0" : "-1");
        });

        nodes.forEach((node) => {
          node.classList.toggle(
            "is-lit",
            step.nodes.indexOf(node.dataset.ragNode) !== -1
          );
        });

        qsa("[data-rag-path]", flow).forEach((path) => {
          path.classList.toggle(
            "is-active",
            step.paths.indexOf(Number(path.dataset.ragPath)) !== -1
          );
        });

        packets.forEach((packet) => {
          const index = Number(packet.dataset.ragPacket);
          const active = step.paths.indexOf(index) !== -1;
          packet.classList.toggle("is-on", active);
          if (active) place(packet, index, reduce ? 0 : performance.now());
        });

        if (state) state.textContent = step.state;

        if (options && options.auto) return;
        if (!options || !options.silent) {
          startFrame();
          if (!reduce) {
            packets.forEach((packet) => {
              const index = Number(packet.dataset.ragPacket);
              if (step.paths.indexOf(index) !== -1) {
                place(packet, index, performance.now());
              }
            });
          }
        }
      }

      function startAuto() {
        if (reduce || manual || autoTimer) return;
        autoTimer = window.setInterval(() => {
          setStep((current + 1) % STEPS.length, { auto: true });
        }, 3200);
      }

      function stopAuto() {
        if (!autoTimer) return;
        window.clearInterval(autoTimer);
        autoTimer = null;
      }

      tabs.forEach((tab, index) => {
        tab.addEventListener("click", () => {
          manual = true;
          stopAuto();
          setStep(index);
        });
        tab.addEventListener("keydown", (event) => {
          let next = null;
          if (event.key === "ArrowRight" || event.key === "ArrowDown") next = (current + 1) % STEPS.length;
          if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = (current - 1 + STEPS.length) % STEPS.length;
          if (event.key === "Home") next = 0;
          if (event.key === "End") next = STEPS.length - 1;
          if (next === null) return;
          event.preventDefault();
          manual = true;
          stopAuto();
          setStep(next);
          tabs[next].focus();
        });
      });

      if ("IntersectionObserver" in window) {
        const observer = new IntersectionObserver(
          (entries) => {
            entries.forEach((entry) => {
              if (entry.isIntersecting) {
                startFrame();
                startAuto();
              } else {
                stopFrame();
                stopAuto();
              }
            });
          },
          { threshold: 0.25 }
        );
        observer.observe(flow);
      } else {
        startFrame();
        startAuto();
      }

      setStep(0, { silent: true });
      if (reduce) {
        packets.forEach((packet) => {
          const index = Number(packet.dataset.ragPacket);
          if (STEPS[0].paths.indexOf(index) !== -1) {
            place(packet, index, 0);
          }
        });
      }
    });
  }

  /* ------------------------------------------------------------------------
     8. GPU / parallelism stage
     ------------------------------------------------------------------------ */
  function initParStage() {
    qsa("[data-par-stage]").forEach((stage) => {
      const tabs = qsa("[data-par-tab]", stage);
      const views = qsa("[data-par-view]", stage);
      if (!tabs.length || !views.length) return;

      function activate(index) {
        const target = clamp(index, 0, views.length - 1);
        tabs.forEach((tab, tabIndex) => {
          const active = tabIndex === target;
          tab.classList.toggle("is-active", active);
          tab.setAttribute("aria-selected", active ? "true" : "false");
          tab.setAttribute("tabindex", active ? "0" : "-1");
        });
        views.forEach((view, viewIndex) => {
          const active = viewIndex === target;
          view.classList.toggle("is-active", active);
          view.hidden = !active;
        });
      }

      tabs.forEach((tab, index) => {
        tab.addEventListener("click", () => activate(index));
        tab.addEventListener("keydown", (event) => {
          let next = null;
          if (event.key === "ArrowRight" || event.key === "ArrowDown") next = (index + 1) % tabs.length;
          if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = (index - 1 + tabs.length) % tabs.length;
          if (event.key === "Home") next = 0;
          if (event.key === "End") next = tabs.length - 1;
          if (next === null) return;
          event.preventDefault();
          activate(next);
          tabs[next].focus();
        });
      });

      activate(0);
    });
  }

  /* ------------------------------------------------------------------------
     Public API
     ------------------------------------------------------------------------ */
  Site.diagrams = {
    init() {
      initDiagrams();
      initAttentionDemo();
      initLossChart();
      initEnergyCalculator();
      initTrainConsole();
      initRagFlow();
      initParStage();
    }
  };
})();
