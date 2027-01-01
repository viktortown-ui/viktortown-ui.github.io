/* Точка входа: инициализация всего приложения */

document.addEventListener("DOMContentLoaded", () => {
  Storage.loadFromLocalStorage();
  StepsUI.init();
  RoomsUI.init();
  WorksUI.init();
  SettingsUI.init();
  SummaryUI.init();

  bindProjectForm();
  bindSummaryActions();

  Calc.calculateAllRooms(appState);
  Calc.calculateTotals(appState);
  Storage.saveToLocalStorage();
});

function bindProjectForm() {
  const nameEl = document.getElementById("project-name");
  const areaEl = document.getElementById("project-total-area");
  const heightEl = document.getElementById("project-ceiling-height");
  const typeEl = document.getElementById("project-repair-type");
  const noteEl = document.getElementById("project-repair-note");

  if (!nameEl) return;

  nameEl.value = appState.projectInfo.name || "";
  if (appState.projectInfo.totalArea != null) {
    areaEl.value = appState.projectInfo.totalArea;
  }
  heightEl.value = appState.projectInfo.ceilingHeight || 2.7;
  typeEl.value = appState.projectInfo.repairType || "capital";
  noteEl.value = appState.projectInfo.repairNote || "";

  nameEl.addEventListener("input", () => {
    appState.projectInfo.name = nameEl.value;
    Storage.saveToLocalStorage();
  });

  areaEl.addEventListener("input", () => {
    appState.projectInfo.totalArea = Number(areaEl.value) || null;
    Calc.calculateTotals(appState);
    Storage.saveToLocalStorage();
    SummaryUI.renderIfStep5();
  });

  heightEl.addEventListener("input", () => {
    const val = Number(heightEl.value) || 2.7;
    appState.projectInfo.ceilingHeight = val;
    appState.rooms.forEach((room) => {
      room.height = room.height || val;
    });
    Calc.calculateAllRooms(appState);
    Calc.calculateTotals(appState);
    Storage.saveToLocalStorage();
    RoomsUI.renderRooms();
    SummaryUI.renderIfStep5();
  });

  typeEl.addEventListener("change", () => {
    appState.projectInfo.repairType = typeEl.value;
    Storage.saveToLocalStorage();
  });

  noteEl.addEventListener("input", () => {
    appState.projectInfo.repairNote = noteEl.value;
    Storage.saveToLocalStorage();
  });
}

function bindSummaryActions() {
  const btnExportJson = document.getElementById("btn-export-json");
  const btnImportJson = document.getElementById("btn-import-json");
  const inputImportJson = document.getElementById("input-import-json");
  const btnExportCsv = document.getElementById("btn-export-csv");
  const btnPrint = document.getElementById("btn-print");
  const btnReset = document.getElementById("btn-reset");

  btnExportJson?.addEventListener("click", () => {
    Calc.calculateTotals(appState);
    Storage.exportJson();
  });

  btnImportJson?.addEventListener("click", () => {
    inputImportJson?.click();
  });

  inputImportJson?.addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    Storage.importJsonFromFile(file);
    inputImportJson.value = "";
  });

  btnExportCsv?.addEventListener("click", () => {
    Calc.calculateTotals(appState);
    Storage.exportCsv();
  });

  btnPrint?.addEventListener("click", () => {
    Calc.calculateTotals(appState);
    window.print();
  });

  btnReset?.addEventListener("click", () => {
    const confirmText =
      "Сбросить все данные сметы?\nЭто удалит комнаты, работы и настройки (данные в localStorage тоже очистятся).";
    if (!confirm(confirmText)) return;

    localStorage.removeItem("repair_calculator_state_v1");
    window.location.reload();
  });
}
