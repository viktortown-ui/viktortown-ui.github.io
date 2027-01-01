/* Итоговая смета */

window.SummaryUI = (function () {
  let currentView = "rooms"; // 'rooms' | 'categories'

  function init() {
    const container = document.getElementById("summary-container");
    if (!container) return;

    document
      .querySelectorAll("[data-summary-view]")
      .forEach((btn) => btn.addEventListener("click", handleViewToggle));
  }

  function handleViewToggle(e) {
    const btn = e.currentTarget;
    const view = btn.dataset.summaryView;
    if (!view) return;
    currentView = view;

    document.querySelectorAll("[data-summary-view]").forEach((b) => {
      b.classList.toggle("btn--primary", b.dataset.summaryView === view);
      b.classList.toggle("btn--ghost", b.dataset.summaryView !== view);
    });

    render();
  }

  function render() {
    const container = document.getElementById("summary-container");
    const totalsEl = document.getElementById("summary-totals");
    if (!container || !totalsEl) return;

    container.innerHTML = "";
    totalsEl.innerHTML = "";

    Calc.calculateTotals(appState);

    if (currentView === "rooms") {
      renderByRooms(container);
    } else {
      renderByCategories(container);
    }

    renderTotals(totalsEl);
  }

  function renderIfStep5() {
    const step5 = document.getElementById("step-5");
    if (step5 && step5.classList.contains("step--active")) {
      render();
    }
  }

  function renderByRooms(container) {
    const currSymbol = getCurrencySymbol(appState.settings.currency);

    appState.rooms.forEach((room) => {
      const roomTotals = appState.totals.byRooms[room.id];
      if (!roomTotals) return;

      const section = document.createElement("section");
      section.className = "summary-section";

      const title = document.createElement("h3");
      title.className = "summary-section__title";
      title.textContent = room.name;

      const subtitle = document.createElement("p");
      subtitle.className = "summary-section__subtitle";
      subtitle.textContent = `Материалы: ${roomTotals.totalMaterials.toFixed(
        0
      )} ${currSymbol} · Работа: ${roomTotals.totalLabor.toFixed(0)} ${currSymbol}`;

      const list = document.createElement("ul");
      list.className = "summary-list";

      const categories = appState.totals.byRooms[room.id].materials || {};
      Object.keys(categories).forEach((catId) => {
        const catMeta = State.WORK_CATEGORIES.find((c) => c.id === catId);
        const label = catMeta ? catMeta.label : catId;

        const matSum = appState.totals.byRooms[room.id].materials[catId] || 0;
        const labSum = appState.totals.byRooms[room.id].labor[catId] || 0;
        const row = document.createElement("li");

        const left = document.createElement("span");
        left.textContent = label;

        const right = document.createElement("span");
        right.textContent = `${(matSum + labSum).toFixed(0)} ${currSymbol}`;

        row.appendChild(left);
        row.appendChild(right);
        list.appendChild(row);
      });

      section.appendChild(title);
      section.appendChild(subtitle);
      section.appendChild(list);

      container.appendChild(section);
    });
  }

  function renderByCategories(container) {
    const currSymbol = getCurrencySymbol(appState.settings.currency);

    State.WORK_CATEGORIES.forEach((cat) => {
      const totals = appState.totals.byCategories[cat.id];
      if (!totals) return;

      const section = document.createElement("section");
      section.className = "summary-section";

      const title = document.createElement("h3");
      title.className = "summary-section__title";
      title.textContent = cat.label;

      const subtitle = document.createElement("p");
      subtitle.className = "summary-section__subtitle";
      subtitle.textContent = `Материалы: ${totals.materials.toFixed(
        0
      )} ${currSymbol} · Работа: ${totals.labor.toFixed(0)} ${currSymbol}`;

      const list = document.createElement("ul");
      list.className = "summary-list";

      appState.rooms.forEach((room) => {
        const byRoom = appState.totals.byRooms[room.id];
        if (!byRoom) return;

        const matSum = byRoom.materials[cat.id] || 0;
        const labSum = byRoom.labor[cat.id] || 0;
        if (matSum + labSum === 0) return;

        const li = document.createElement("li");
        const left = document.createElement("span");
        left.textContent = room.name;

        const right = document.createElement("span");
        right.textContent = `${(matSum + labSum).toFixed(0)} ${currSymbol}`;

        li.appendChild(left);
        li.appendChild(right);
        list.appendChild(li);
      });

      section.appendChild(title);
      section.appendChild(subtitle);
      section.appendChild(list);

      container.appendChild(section);
    });
  }

  function renderTotals(container) {
    const currSymbol = getCurrencySymbol(appState.settings.currency);
    const grand = appState.totals.grand;

    const rows = [
      {
        label: "Материалы всего",
        value: `${grand.materials.toFixed(0)} ${currSymbol}`
      },
      {
        label: "Работа мастеров всего",
        value: `${grand.labor.toFixed(0)} ${currSymbol}`
      },
      {
        label: "Инструмент",
        value: `${grand.tools.toFixed(0)} ${currSymbol}`
      },
      {
        label: `Запас материалов (${appState.settings.materialReservePercent}% )`,
        value: `${grand.reserveMaterials.toFixed(0)} ${currSymbol}`
      },
      {
        label: `Непредвидённые (${appState.settings.unexpectedPercent}% )`,
        value: `${grand.unexpected.toFixed(0)} ${currSymbol}`
      }
    ];

    rows.forEach((r) => {
      const rowEl = document.createElement("div");
      rowEl.className = "summary-totals__row";
      const left = document.createElement("span");
      left.textContent = r.label;
      const right = document.createElement("span");
      right.textContent = r.value;
      rowEl.appendChild(left);
      rowEl.appendChild(right);
      container.appendChild(rowEl);
    });

    const totalRow = document.createElement("div");
    totalRow.className = "summary-totals__row summary-totals__row--strong";
    const left = document.createElement("span");
    left.textContent = "Общая стоимость ремонта";
    const right = document.createElement("span");
    right.textContent = `${grand.total.toFixed(0)} ${currSymbol}`;
    totalRow.appendChild(left);
    totalRow.appendChild(right);
    container.appendChild(totalRow);

    const sqmRow = document.createElement("div");
    sqmRow.className = "summary-totals__row summary-totals__row--muted";
    const leftSqm = document.createElement("span");
    leftSqm.textContent = "Стоимость 1 м² (по общей площади)";
    const rightSqm = document.createElement("span");
    rightSqm.textContent = `${grand.pricePerSqm.toFixed(0)} ${currSymbol}/м²`;
    sqmRow.appendChild(leftSqm);
    sqmRow.appendChild(rightSqm);

    container.appendChild(sqmRow);
  }

  function getCurrencySymbol(currency) {
    switch (currency) {
      case "USD":
        return "$";
      case "EUR":
        return "€";
      case "RUB":
      default:
        return "₽";
    }
  }

  return {
    init,
    render,
    renderIfStep5
  };
})();
