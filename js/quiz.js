/* ==========================================================================
   quiz.js
   Accessible multiple-choice quizzes with automatic correction,
   per-question feedback and a final score.
   ========================================================================== */
(function () {
  "use strict";

  const Site = (window.Site = window.Site || {});

  function getWarning(quiz) {
    let warning = quiz.querySelector("[data-quiz-warning]");
    if (warning) return warning;

    warning = document.createElement("p");
    warning.className = "quiz-warning";
    warning.setAttribute("data-quiz-warning", "");
    warning.setAttribute("role", "status");
    const actions = quiz.querySelector(".quiz-actions");
    if (actions) actions.before(warning);
    else quiz.appendChild(warning);
    return warning;
  }

  function initQuiz(quiz) {
    const questions = Array.from(quiz.querySelectorAll("[data-question]"));
    if (!questions.length) return;

    const checkButton = quiz.querySelector("[data-quiz-check]");
    const resetButton = quiz.querySelector("[data-quiz-reset]");
    const result = quiz.querySelector("[data-quiz-result]");
    const scoreEl = quiz.querySelector("[data-quiz-score]");
    const percentEl = quiz.querySelector("[data-quiz-percent]");
    const meterEl = quiz.querySelector("[data-quiz-meter]");
    const messageEl = quiz.querySelector("[data-quiz-message]");
    const warning = getWarning(quiz);
    let graded = false;

    function selectedInput(question) {
      return question.querySelector('input[type="radio"]:checked');
    }

    function clearState() {
      questions.forEach((question) => {
        question.classList.remove("is-missing");
        question.querySelectorAll('input[type="radio"]').forEach((input) => {
          input.checked = false;
          input.disabled = false;
        });
        question.querySelectorAll(".quiz-option").forEach((label) => {
          label.classList.remove("is-correct", "is-wrong", "is-locked");
        });
        const feedback = question.querySelector(".quiz-feedback");
        if (feedback) {
          feedback.hidden = true;
          feedback.textContent = "";
          feedback.classList.remove("is-ok", "is-ko");
        }
      });

      if (warning) warning.hidden = true;
      if (result) result.hidden = true;
      if (meterEl) meterEl.style.width = "0%";
      if (checkButton) {
        checkButton.hidden = false;
        checkButton.disabled = false;
      }
      if (resetButton) resetButton.hidden = true;
      graded = false;
    }

    function grade() {
      if (graded) return;

      const missing = questions.filter((question) => !selectedInput(question));

      if (missing.length) {
        questions.forEach((question) => {
          question.classList.toggle(
            "is-missing",
            !selectedInput(question)
          );
        });
        if (warning) {
          warning.hidden = false;
          warning.textContent =
            missing.length === 1
              ? "Manca una risposta. Completa tutte le domande prima di verificare."
              : `Mancano ${missing.length} risposte. Completa tutte le domande prima di verificare.`;
        }
        if (result) result.hidden = true;
        return;
      }

      questions.forEach((question) => question.classList.remove("is-missing"));
      if (warning) warning.hidden = true;

      let score = 0;

      questions.forEach((question) => {
        const correct = (question.dataset.correct || "").toLowerCase();
        const selected = selectedInput(question);
        const selectedValue = selected ? selected.value.toLowerCase() : "";
        const isCorrect = selectedValue === correct;
        if (isCorrect) score += 1;

        question.querySelectorAll(".quiz-option").forEach((label) => {
          const input = label.querySelector('input[type="radio"]');
          label.classList.add("is-locked");
          if (input && input.value.toLowerCase() === correct) {
            label.classList.add("is-correct");
          }
          if (
            input &&
            input.value.toLowerCase() === selectedValue &&
            !isCorrect
          ) {
            label.classList.add("is-wrong");
          }
          if (input) input.disabled = true;
        });

        const feedback = question.querySelector(".quiz-feedback");
        if (feedback) {
          const explanation = question.dataset.explanation || "";
          feedback.hidden = false;
          feedback.classList.add(isCorrect ? "is-ok" : "is-ko");

          const label = document.createElement("strong");
          label.textContent = isCorrect
            ? "Corretto. "
            : `Non corretto. La risposta giusta è ${correct.toUpperCase()}. `;
          feedback.replaceChildren(label, document.createTextNode(explanation));
        }
      });

      const total = questions.length;
      const percent = Math.round((score / total) * 100);

      if (scoreEl) scoreEl.textContent = `${score}/${total}`;
      if (percentEl) percentEl.textContent = `${percent}%`;

      if (messageEl) {
        let message;
        if (percent === 100) {
          message = "Punteggio pieno: hai colto i passaggi chiave. Ora prova a spiegarli con parole tue.";
        } else if (percent >= 75) {
          message = "Ottimo risultato. Rileggi le spiegazioni delle domande sbagliate per consolidare.";
        } else if (percent >= 50) {
          message = "Buona base. Torna sui concetti delle risposte errate e riprova: è così che si impara.";
        } else {
          message = "Vale la pena rileggere la sezione con calma. Usa le spiegazioni come punto di partenza, poi riprova.";
        }
        messageEl.textContent = message;
      }

      if (meterEl) {
        // Force a reflow so the width transition is visible.
        meterEl.style.width = "0%";
        window.requestAnimationFrame(() => {
          meterEl.style.width = `${percent}%`;
        });
      }

      if (result) {
        result.hidden = false;
        result.setAttribute("tabindex", "-1");
        result.focus({ preventScroll: true });
      }

      if (checkButton) {
        checkButton.hidden = true;
        checkButton.disabled = true;
      }
      if (resetButton) resetButton.hidden = false;
      graded = true;
    }

    if (checkButton) checkButton.addEventListener("click", grade);

    if (resetButton) {
      resetButton.addEventListener("click", () => {
        clearState();
        const firstInput = quiz.querySelector('input[type="radio"]');
        if (firstInput) firstInput.focus();
      });
    }

    clearState();
  }

  Site.quiz = {
    init() {
      document.querySelectorAll("[data-quiz]").forEach(initQuiz);
    }
  };
})();
