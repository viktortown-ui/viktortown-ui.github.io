/* localStorage + экспорт/импорт JSON и CSV */

window.Storage = (function () {
  const STORAGE_KEY = "repair_calculator_state_v1";

  function saveToLocalStorage() {
    try {
      const data = JSON.stringify(appState);
      localStorage.setItem(STORAGE_KEY, data);
    } catch (e) {
      console.warn("Не удалось сохранить в localStorage", e);
    }
  }

  function loadFromLocalStorage() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        State.init();
        Calc.calculateAllRooms(appState);
        Calc.calculateTotals(appState);
        return;
      }
      const parsed = JSON.parse(raw);
      Object.assign(appState, parsed);
      State.init();
      Calc.calculateAllRooms(appState);
      Calc.calculateTotals(appState);
    } catch (e) {
      console.warn("Не удалось загрузить из localStorage", e);
      State.init();
      Calc.calculateAllRooms(appState);
      Calc.calculateTotals(appState);
    }
  }

  function exportJson() {
    const data = JSON.stringify(appState, null, 2);
    downloadText(data, "smeta-remont.json", "application/json");
  }

  function importJsonFromFile(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const parsed = JSON.parse(e.target.result);
        Object.assign(appState, parsed);
        State.init();
        Calc.calculateAllRooms(appState);
        Calc.calculateTotals(appState);
        saveToLocalStorage();
        RoomsUI.renderRooms();
        WorksUI.refreshRoomsTabs();
        SummaryUI.renderIfStep5();
        alert("Смета загружена.");
      } catch (err) {
        console.error(err);
        alert("Не удалось прочитать файл JSON. Проверь формат.");
      }
    };
    reader.readAsText(file, "utf-8");
  }

  function exportCsv() {
    Calc.calculateTotals(appState);

    const currSymbol = getCurrencySymbol(appState.settings.currency);

    const rows = [];

    rows.push(["=== Сводка по комнатам ==="]);
    rows.push(["Комната", "Материалы", "Работа", "Итого"]);

    appState.rooms.forEach((room) => {
      const r = appState.totals.byRooms[room.id];
      if (!r) return;
      const total = r.totalMaterials + r.totalLabor;
      rows.push([
        room.name,
        r.totalMaterials.toFixed(2),
        r.totalLabor.toFixed(2),
        total.toFixed(2)
      ]);
    });

    rows.push([]);
    rows.push(["=== Сводка по разделам работ ==="]);
    rows.push(["Раздел", "Материалы", "Работа", "Итого"]);

    State.WORK_CATEGORIES.forEach((cat) => {
      const t = appState.totals.byCategories[cat.id];
      if (!t) return;
      const total = t.materials + t.labor;
      rows.push([
        cat.label,
        t.materials.toFixed(2),
        t.labor.toFixed(2),
        total.toFixed(2)
      ]);
    });

    rows.push([]);
    rows.push(["=== Итоги ==="]);
    const g = appState.totals.grand;
    rows.push(["Материалы всего", g.materials.toFixed(2), currSymbol]);
    rows.push(["Работа мастеров всего", g.labor.toFixed(2), currSymbol]);
    rows.push(["Инструмент", g.tools.toFixed(2), currSymbol]);
    rows.push([
      `Запас материалов (${appState.settings.materialReservePercent}%)`,
      g.reserveMaterials.toFixed(2),
      currSymbol
    ]);
    rows.push([
      `Непредвидённые (${appState.settings.unexpectedPercent}%)`,
      g.unexpected.toFixed(2),
      currSymbol
    ]);
    rows.push(["Общая стоимость ремонта", g.total.toFixed(2), currSymbol]);
    rows.push(["Стоимость 1 м²", g.pricePerSqm.toFixed(2), `${currSymbol}/м²`]);

    const csvLines = rows.map((row) =>
      row
        .map((cell) => {
          if (cell === null || cell === undefined) return "";
          const text = String(cell);
          if (text.includes(";") || text.includes('"')) {
            return '"' + text.replace(/"/g, '""') + '"';
          }
          return text;
        })
        .join(";")
    );

    const csv = csvLines.join("\r\n");
    downloadText(csv, "smeta-remont.csv", "text/csv");
  }

  function downloadText(text, filename, mime) {
    const blob = new Blob([text], { type: mime });
    const url = URL.createObjectURL(blob);

    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();

    document.body.removeChild(a);
    URL.revokeObjectURL(url);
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
    saveToLocalStorage,
    loadFromLocalStorage,
    exportJson,
    importJsonFromFile,
    exportCsv
  };
})();
