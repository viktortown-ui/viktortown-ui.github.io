/* Stepper и навигация по шагам */

window.StepsUI = (function () {
  let currentStep = 1;

  function init() {
    const stepper = document.getElementById("stepper");
    if (!stepper) return;

    stepper.addEventListener("click", (e) => {
      const btn = e.target.closest(".stepper__step");
      if (!btn) return;
      const step = Number(btn.dataset.step);
      if (!step) return;
      goToStep(step);
    });

    bindNavButtons();
  }

  function bindNavButtons() {
    const map = [
      { id: "step-1-next", step: 2 },
      { id: "step-2-prev", step: 1 },
      { id: "step-2-next", step: 3 },
      { id: "step-3-prev", step: 2 },
      { id: "step-3-next", step: 4 },
      { id: "step-4-prev", step: 3 },
      { id: "step-4-next", step: 5 },
      { id: "step-5-prev", step: 4 }
    ];

    map.forEach(({ id, step }) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener("click", () => goToStep(step));
    });
  }

  function goToStep(step) {
    currentStep = step;

    document
      .querySelectorAll(".stepper__step")
      .forEach((btn) => btn.classList.toggle("stepper__step--active", Number(btn.dataset.step) === step));

    document
      .querySelectorAll(".step")
      .forEach((section) => section.classList.toggle("step--active", Number(section.dataset.step) === step));

    if (step === 5) {
      Calc.calculateAllRooms(appState);
      Calc.calculateTotals(appState);
      SummaryUI.render();
    }
  }

  function nextStep() {
    goToStep(Math.min(5, currentStep + 1));
  }

  function prevStep() {
    goToStep(Math.max(1, currentStep - 1));
  }

  return {
    init,
    goToStep,
    nextStep,
    prevStep
  };
})();
