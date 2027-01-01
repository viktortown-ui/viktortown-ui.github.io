/* Настройки и риски */

window.SettingsUI = (function () {
  function init() {
    const form = document.getElementById("settings-form");
    if (!form) return;

    const materialReserveEl = document.getElementById("settings-material-reserve");
    const unexpectedEl = document.getElementById("settings-unexpected");
    const currencyEl = document.getElementById("settings-currency");
    const includeToolsEl = document.getElementById("settings-include-tools");
    const commentEl = document.getElementById("settings-comment");

    // начальные значения
    materialReserveEl.value = appState.settings.materialReservePercent;
    unexpectedEl.value = appState.settings.unexpectedPercent;
    currencyEl.value = appState.settings.currency;
    includeToolsEl.checked = appState.settings.includeTools;
    commentEl.value = appState.settings.comment;

    materialReserveEl.addEventListener("input", () => {
      appState.settings.materialReservePercent = Number(materialReserveEl.value) || 0;
      Calc.calculateTotals(appState);
      Storage.saveToLocalStorage();
      SummaryUI.renderIfStep5();
    });

    unexpectedEl.addEventListener("input", () => {
      appState.settings.unexpectedPercent = Number(unexpectedEl.value) || 0;
      Calc.calculateTotals(appState);
      Storage.saveToLocalStorage();
      SummaryUI.renderIfStep5();
    });

    currencyEl.addEventListener("change", () => {
      appState.settings.currency = currencyEl.value;
      Calc.calculateTotals(appState);
      Storage.saveToLocalStorage();
      SummaryUI.renderIfStep5();
      WorksUI.renderRoomWorks && WorksUI.renderRoomWorks(appState.rooms[0]?.id);
    });

    includeToolsEl.addEventListener("change", () => {
      appState.settings.includeTools = includeToolsEl.checked;
      Calc.calculateTotals(appState);
      Storage.saveToLocalStorage();
      SummaryUI.renderIfStep5();
    });

    commentEl.addEventListener("input", () => {
      appState.settings.comment = commentEl.value;
      Storage.saveToLocalStorage();
    });
  }

  return {
    init
  };
})();
