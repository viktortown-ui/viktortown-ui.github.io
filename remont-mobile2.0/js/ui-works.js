/* Работы и материалы по комнатам и разделам */

window.WorksUI = (function () {
  const roomsTabsEl = () => document.getElementById("works-rooms");
  const panelEl = () => document.getElementById("works-panel");

  let activeRoomId = null;

  function init() {
    refreshRoomsTabs();
  }

  function refreshRoomsTabs() {
    const tabs = roomsTabsEl();
    if (!tabs) return;
    tabs.innerHTML = "";

    if (!appState.rooms.length) {
      const p = document.createElement("p");
      p.className = "field-hint";
      p.textContent = "Сначала создай комнаты на шаге 2.";
      tabs.appendChild(p);
      panelEl().innerHTML =
        '<div class="works-panel__placeholder"><p>Нет комнат — нет работ. Вернись на шаг 2 и добавь хотя бы одну.</p></div>';
      return;
    }

    appState.rooms.forEach((room, index) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "works-room-tab";
      btn.dataset.roomId = room.id;

      const nameSpan = document.createElement("span");
      nameSpan.className = "works-room-tab__name";
      nameSpan.textContent = room.name;

      const chip = document.createElement("span");
      chip.className = "work-row-small";
      chip.textContent = room.geometry
        ? `${room.geometry.floorArea} м²`
        : "";

      btn.appendChild(nameSpan);
      btn.appendChild(chip);

      if (!activeRoomId && index === 0) {
        activeRoomId = room.id;
      }

      btn.addEventListener("click", () => {
        activeRoomId = room.id;
        renderRoomWorks(room.id);
        updateTabsActive();
      });

      tabs.appendChild(btn);
    });

    updateTabsActive();

    if (activeRoomId) {
      renderRoomWorks(activeRoomId);
    }
  }

  function updateTabsActive() {
    const tabs = roomsTabsEl();
    if (!tabs) return;
    tabs.querySelectorAll(".works-room-tab").forEach((btn) => {
      btn.classList.toggle(
        "works-room-tab--active",
        btn.dataset.roomId === activeRoomId
      );
    });
  }

  function renderRoomWorks(roomId) {
    const room = appState.rooms.find((r) => r.id === roomId);
    const panel = panelEl();
    if (!panel || !room) return;

    Calc.calculateRoomGeometry(room);

    panel.innerHTML = "";

    const header = document.createElement("div");
    header.className = "works-panel__header";

    const title = document.createElement("div");
    title.className = "works-panel__title";
    title.textContent = `Комната: ${room.name}`;

    const hint = document.createElement("div");
    hint.className = "works-panel__hint";
    hint.textContent =
      "Добавляй работы по разделам. У каждой строки — способ расчёта, единица, расход и цена.";

    header.appendChild(title);
    header.appendChild(hint);

    panel.appendChild(header);

    State.WORK_CATEGORIES.forEach((cat) => {
      panel.appendChild(renderCategory(roomId, cat));
    });
  }

  function renderCategory(roomId, category) {
    const wrapper = document.createElement("section");
    wrapper.className = "work-category";
    wrapper.dataset.categoryId = category.id;

    const header = document.createElement("div");
    header.className = "work-category__header";

    const title = document.createElement("div");
    title.className = "work-category__title";
    title.textContent = category.label;

    const hint = document.createElement("div");
    hint.className = "work-category__hint";
    hint.textContent = getCategoryHint(category.id);

    const btnAdd = document.createElement("button");
    btnAdd.type = "button";
    btnAdd.className = "btn btn--small btn--primary";
    btnAdd.textContent = "+ Добавить работу";
    btnAdd.addEventListener("click", () => {
      State.addWork(roomId, category.id);
      Storage.saveToLocalStorage();
      renderRoomWorks(roomId);
    });

    header.appendChild(title);
    header.appendChild(hint);
    header.appendChild(btnAdd);

    wrapper.appendChild(header);

    const table = document.createElement("table");
    table.className = "work-table";

    const thead = document.createElement("thead");
    thead.innerHTML = `
      <tr>
        <th>Работа</th>
        <th>Как считать</th>
        <th>Материал / единица</th>
        <th>Норма расхода</th>
        <th>Цена материала</th>
        <th>Мастер</th>
        <th>Итого (мат+работа)</th>
        <th></th>
      </tr>
    `;

    const tbody = document.createElement("tbody");

    const items = (appState.works[roomId] && appState.works[roomId][category.id]) || [];
    items.forEach((item) => {
      tbody.appendChild(renderWorkRow(roomId, category.id, item));
    });

    table.appendChild(thead);
    table.appendChild(tbody);

    wrapper.appendChild(table);

    return wrapper;
  }

  function getCategoryHint(id) {
    switch (id) {
      case "demo":
        return "Снос перегородок, снятие старых покрытий, вывоз мусора.";
      case "walls":
        return "Штукатурка, шпаклёвка, обои, покраска, плитка на стены.";
      case "ceiling":
        return "Выравнивание, покраска, натяжной потолок и т.п.";
      case "floor":
        return "Стяжка, выравнивание, ламинат, плитка, линолеум.";
      case "electric":
        return "Проводка, розетки, выключатели, щиток.";
      case "plumbing":
        return "Трубы, сантехнические приборы, подключения.";
      case "doors":
        return "Дверные блоки, наличники, монтаж/демонтаж.";
      case "tools":
        return "Аренда или покупка инструмента и оборудования.";
      case "other":
        return "Всё, что не поместилось в остальные разделы.";
      default:
        return "";
    }
  }

  function renderWorkRow(roomId, categoryId, item) {
    const tr = document.createElement("tr");
    tr.dataset.workId = item.id;

    // Название работы
    const tdName = document.createElement("td");
    const nameInput = document.createElement("input");
    nameInput.type = "text";
    nameInput.className = "work-row-input";
    nameInput.value = item.name || "";
    nameInput.placeholder = "Например: Штукатурка стен";
    nameInput.addEventListener("input", () => {
      State.updateWork(roomId, categoryId, item.id, { name: nameInput.value });
      Calc.calculateTotals(appState);
      Storage.saveToLocalStorage();
      SummaryUI.renderIfStep5();
    });
    tdName.appendChild(nameInput);

    // Как считать
    const tdCalcBase = document.createElement("td");
    const calcSelect = document.createElement("select");
    calcSelect.className = "work-row-select";
    State.CALC_BASES.forEach((b) => {
      const opt = document.createElement("option");
      opt.value = b.id;
      opt.textContent = b.label;
      calcSelect.appendChild(opt);
    });
    calcSelect.value = item.calcBase || "walls";
    calcSelect.addEventListener("change", () => {
      State.updateWork(roomId, categoryId, item.id, { calcBase: calcSelect.value });
      Calc.calculateTotals(appState);
      Storage.saveToLocalStorage();
      SummaryUI.renderIfStep5();
      updateHints();
    });

    const manualInput = document.createElement("input");
    manualInput.type = "number";
    manualInput.className = "work-row-input";
    manualInput.placeholder = "Количество/объём";
    manualInput.value = item.manualQuantity ?? "";
    manualInput.addEventListener("input", () => {
      State.updateWork(roomId, categoryId, item.id, {
        manualQuantity: Number(manualInput.value) || 0
      });
      Calc.calculateTotals(appState);
      Storage.saveToLocalStorage();
      SummaryUI.renderIfStep5();
    });

    const manualHint = document.createElement("div");
    manualHint.className = "work-row-small";
    manualHint.textContent =
      "Если выбран расчёт «по количеству» или «вручную», сюда вводится базовое количество.";

    tdCalcBase.appendChild(calcSelect);
    tdCalcBase.appendChild(manualInput);
    tdCalcBase.appendChild(manualHint);

    // Материал / единица
    const tdMaterial = document.createElement("td");
    const materialName = document.createElement("input");
    materialName.type = "text";
    materialName.className = "work-row-input";
    materialName.placeholder = "Например: Штукатурка цементная";
    materialName.value = item.materialName || "";
    materialName.addEventListener("input", () => {
      State.updateWork(roomId, categoryId, item.id, {
        materialName: materialName.value
      });
      Storage.saveToLocalStorage();
    });

    const unitSelect = document.createElement("select");
    unitSelect.className = "work-row-select";
    State.UNIT_TYPES.forEach((u) => {
      const opt = document.createElement("option");
      opt.value = u.id;
      opt.textContent = u.label;
      unitSelect.appendChild(opt);
    });
    unitSelect.value = item.unitType || "kg";
    unitSelect.addEventListener("change", () => {
      State.updateWork(roomId, categoryId, item.id, {
        unitType: unitSelect.value
      });
      Calc.calculateTotals(appState);
      Storage.saveToLocalStorage();
      SummaryUI.renderIfStep5();
      updateHints();
    });

    const unitHint = document.createElement("div");
    unitHint.className = "work-row-small";

    tdMaterial.appendChild(materialName);
    tdMaterial.appendChild(unitSelect);
    tdMaterial.appendChild(unitHint);

    // Норма расхода
    const tdConsumption = document.createElement("td");
    const consInput = document.createElement("input");
    consInput.type = "number";
    consInput.className = "work-row-input";
    consInput.step = "0.01";
    consInput.value = item.consumptionPerBase ?? "";
    consInput.placeholder = "Например: 1.2";
    consInput.addEventListener("input", () => {
      State.updateWork(roomId, categoryId, item.id, {
        consumptionPerBase: Number(consInput.value) || 0
      });
      Calc.calculateTotals(appState);
      Storage.saveToLocalStorage();
      SummaryUI.renderIfStep5();
    });

    const consHint = document.createElement("div");
    consHint.className = "work-row-small";

    tdConsumption.appendChild(consInput);
    tdConsumption.appendChild(consHint);

    // Цена материала
    const tdPrice = document.createElement("td");
    const priceInput = document.createElement("input");
    priceInput.type = "number";
    priceInput.className = "work-row-input";
    priceInput.step = "0.01";
    priceInput.value = item.pricePerUnit ?? "";
    priceInput.placeholder = "Например: 300";
    priceInput.addEventListener("input", () => {
      State.updateWork(roomId, categoryId, item.id, {
        pricePerUnit: Number(priceInput.value) || 0
      });
      Calc.calculateTotals(appState);
      Storage.saveToLocalStorage();
      SummaryUI.renderIfStep5();
    });

    const priceHint = document.createElement("div");
    priceHint.className = "work-row-small";

    tdPrice.appendChild(priceInput);
    tdPrice.appendChild(priceHint);

    // Мастер
    const tdMaster = document.createElement("td");
    const selfCheck = document.createElement("input");
    selfCheck.type = "checkbox";
    selfCheck.checked = !!item.selfDo;
    selfCheck.addEventListener("change", () => {
      State.updateWork(roomId, categoryId, item.id, {
        selfDo: selfCheck.checked
      });
      Calc.calculateTotals(appState);
      Storage.saveToLocalStorage();
      SummaryUI.renderIfStep5();
      updateHints();
    });

    const selfLabel = document.createElement("div");
    selfLabel.className = "work-row-small";
    selfLabel.textContent = "Работу выполняю сам";

    const rateInput = document.createElement("input");
    rateInput.type = "number";
    rateInput.className = "work-row-input";
    rateInput.step = "1";
    rateInput.value = item.masterRate ?? "";
    rateInput.placeholder = "Ставка мастера";
    rateInput.addEventListener("input", () => {
      State.updateWork(roomId, categoryId, item.id, {
        masterRate: Number(rateInput.value) || 0
      });
      Calc.calculateTotals(appState);
      Storage.saveToLocalStorage();
      SummaryUI.renderIfStep5();
    });

    const rateHint = document.createElement("div");
    rateHint.className = "work-row-small";

    tdMaster.appendChild(selfCheck);
    tdMaster.appendChild(selfLabel);
    tdMaster.appendChild(rateInput);
    tdMaster.appendChild(rateHint);

    // Итого
    const tdTotal = document.createElement("td");
    const totalMat = document.createElement("div");
    totalMat.className = "work-row-small";
    const totalLab = document.createElement("div");
    totalLab.className = "work-row-small";
    const totalSum = document.createElement("div");
    totalSum.style.fontSize = "11px";
    totalSum.style.fontWeight = "600";

    tdTotal.appendChild(totalMat);
    tdTotal.appendChild(totalLab);
    tdTotal.appendChild(totalSum);

    // Удаление
    const tdActions = document.createElement("td");
    tdActions.className = "work-row-actions";
    const btnDelete = document.createElement("button");
    btnDelete.type = "button";
    btnDelete.className = "btn btn--small btn--ghost";
    btnDelete.textContent = "✕";
    btnDelete.addEventListener("click", () => {
      if (!confirm("Удалить эту работу?")) return;
      State.removeWork(roomId, categoryId, item.id);
      Calc.calculateTotals(appState);
      Storage.saveToLocalStorage();
      SummaryUI.renderIfStep5();
      renderRoomWorks(roomId);
    });
    tdActions.appendChild(btnDelete);

    tr.appendChild(tdName);
    tr.appendChild(tdCalcBase);
    tr.appendChild(tdMaterial);
    tr.appendChild(tdConsumption);
    tr.appendChild(tdPrice);
    tr.appendChild(tdMaster);
    tr.appendChild(tdTotal);
    tr.appendChild(tdActions);

    function updateHints() {
      const baseText = (() => {
        switch (calcSelect.value) {
          case "walls":
            return "Норма расхода: на 1 м² стен.";
          case "floor":
            return "Норма расхода: на 1 м² пола.";
          case "perimeter":
            return "Норма расхода: на 1 погонный метр.";
          case "quantity":
            return "Норма расхода: на 1 штуку.";
          case "manual":
            return "Норма расхода: на 1 условную единицу объёма.";
          default:
            return "";
        }
      })();

      const unitText = (() => {
        switch (unitSelect.value) {
          case "kg":
            return "Единица: килограмм.";
          case "bag10":
            return "Единица: мешок 10 кг.";
          case "bag20":
            return "Единица: мешок 20 кг.";
          case "sqm":
            return "Единица: м².";
          case "m":
            return "Единица: погонный метр.";
          case "liter":
            return "Единица: литр.";
          case "piece":
            return "Единица: штука.";
          default:
            return "";
        }
      })();

      consHint.textContent = baseText || "Норма расхода (на одну базовую единицу).";
      unitHint.textContent = unitText;

      const currSymbol = getCurrencySymbol(appState.settings.currency);
      priceHint.textContent = `Цена материала (${currSymbol} за выбранную единицу).`;

      if (selfCheck.checked) {
        rateInput.disabled = false;
        rateHint.textContent = "Если работаешь сам — можно оставить ставку пустой или указать условную.";
      } else {
        rateInput.disabled = false;
        rateHint.textContent = "Ставка мастера за 1 базовую единицу (м², м.п., шт).";
      }

      const mat = item.materialCost || 0;
      const lab = item.laborCost || 0;
      const total = item.totalCost || 0;

      totalMat.textContent = `Материалы: ${mat.toFixed(0)} ${currSymbol}`;
      totalLab.textContent = `Работа: ${lab.toFixed(0)} ${currSymbol}`;
      totalSum.textContent = `Итого: ${total.toFixed(0)} ${currSymbol}`;
    }

    Calc.calculateTotals(appState);
    updateHints();

    return tr;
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
    refreshRoomsTabs,
    renderRoomWorks
  };
})();
