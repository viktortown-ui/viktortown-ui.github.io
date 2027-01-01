(function () {
  const LS_KEY = "remont_mobile_v1";
  const $ = (id) => document.getElementById(id);
  const q = (sel, root = document) => root.querySelector(sel);
  const qa = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const fmt = new Intl.NumberFormat("ru-RU", { style: "currency", currency: "RUB", maximumFractionDigits: 2 });
  const round = (n, d = 2) => Math.round((Number(n) || 0) * (10 ** d)) / (10 ** d);
  const uid = () => "id_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 9);

  const defaultState = () => ({
    meta: { name: "", defaultHeight: 2.7, reservePct: 10, unexpectedPct: 15 },
    rooms: [],
    activeRoomId: null
  });

  let state = loadState() || defaultState();
  let currentStep = "rooms";

  // ---------- CALC ----------
  function roomGeometry(room) {
    const L = Number(room.length) || 0;
    const W = Number(room.width) || 0;
    const H = Number(room.height) || 0;
    const floorArea = L * W;
    const perimeter = 2 * (L + W);
    const wallArea = perimeter * H;
    return { floorArea: round(floorArea, 2), perimeter: round(perimeter, 2), wallArea: round(wallArea, 2) };
  }

  function baseQuantity(room, item) {
    const g = roomGeometry(room);
    const manual = Number(item.manualQuantity) || 0;
    if (item.calcBase === "walls") return g.wallArea || 0;
    if (item.calcBase === "floor") return g.floorArea || 0;
    if (item.calcBase === "perimeter") return g.perimeter || 0;
    if (item.calcBase === "manual") return manual;
    return 0;
  }

  function materialCalc(room, item) {
    const baseQ = baseQuantity(room, item);
    const cons = Number(item.consumptionPerBase) || 0;

    // мешки: cons = кг на 1 базу
    if (item.unitType === "bag10" || item.unitType === "bag20") {
      const bagKg = item.unitType === "bag10" ? 10 : 20;
      const totalKg = baseQ * cons;
      const packs = Math.ceil(totalKg / bagKg) || 0;
      return { baseQ: round(baseQ, 3), qty: round(totalKg, 2), packs };
    }

    // кг/м²/м/шт: qty = baseQ * cons
    const qty = baseQ * cons;
    return { baseQ: round(baseQ, 3), qty: round(qty, 2), packs: 0 };
  }

  function costs(room, item) {
    const { baseQ, qty, packs } = materialCalc(room, item);
    const price = Number(item.pricePerUnit) || 0;
    const rate = Number(item.masterRate) || 0;

    let materialCost = 0;
    if (item.unitType === "bag10" || item.unitType === "bag20") materialCost = packs * price;
    else materialCost = qty * price;

    let laborCost = 0;
    if (!item.selfDo) laborCost = baseQ * rate;

    return { baseQ, qty, packs, materialCost: round(materialCost, 2), laborCost: round(laborCost, 2), total: round(materialCost + laborCost, 2) };
  }

  function totals() {
    const byRooms = {};
    const byCats = {};
    let mat = 0, lab = 0;

    for (const room of state.rooms) {
      let rMat = 0, rLab = 0;
      for (const item of (room.items || [])) {
        if (item.enabled === false) continue;
        const c = costs(room, item);
        rMat += c.materialCost; rLab += c.laborCost;

        byCats[item.categoryId] = byCats[item.categoryId] || { mat: 0, lab: 0 };
        byCats[item.categoryId].mat += c.materialCost;
        byCats[item.categoryId].lab += c.laborCost;
      }
      byRooms[room.id] = { mat: round(rMat,2), lab: round(rLab,2), total: round(rMat + rLab,2) };
      mat += rMat; lab += rLab;
    }

    mat = round(mat,2); lab = round(lab,2);

    // запас — только на материалы
    const reserve = round(mat * (Number(state.meta.reservePct) || 0) / 100, 2);
    const baseTotal = round(mat + lab + reserve, 2);

    // непредвиденные — на всё
    const unexpected = round(baseTotal * (Number(state.meta.unexpectedPct) || 0) / 100, 2);
    const grand = round(baseTotal + unexpected, 2);

    return { byRooms, byCats, mat, lab, reserve, unexpected, grand };
  }

  // ---------- STORAGE ----------
  function saveState() { localStorage.setItem(LS_KEY, JSON.stringify(state)); }
  function loadState() { try { const raw = localStorage.getItem(LS_KEY); return raw ? JSON.parse(raw) : null; } catch { return null; } }

  function downloadBlob(filename, blob) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  // ---------- OUTPUT / SHARE (WebView-friendly) ----------
  // В Android WebView/обёртках (типа RuStore WebView) "скачать файл" и "печать" часто не работают.
  // Поэтому всегда даём запасной вариант: показать текст/CSV/JSON + копировать/поделиться.
  let outputCtx = { title: "", hint: "", content: "", filename: "", mimeType: "text/plain", onPrint: null };

  function openOutputModal(opts) {
    const o = opts || {};
    outputCtx = {
      title: o.title || "Вывод",
      hint: o.hint || "Если в телефоне скачивание/печать не открывается — просто нажми «Копировать».",
      content: o.content || "",
      filename: o.filename || "",
      mimeType: o.mimeType || "text/plain",
      onPrint: typeof o.onPrint === "function" ? o.onPrint : null
    };

    const t = $("outputTitle");
    const h = $("outputHint");
    const ta = $("outputText");
    const extraRow = $("outputExtraRow");
    const btnPrint = $("btnOutputPrint");

    if (t) t.textContent = outputCtx.title;
    if (h) h.textContent = outputCtx.hint;
    if (ta) {
      ta.value = outputCtx.content;
      ta.scrollTop = 0;
    }

    if (extraRow) extraRow.style.display = outputCtx.onPrint ? "" : "none";
    if (btnPrint) btnPrint.disabled = !outputCtx.onPrint;

    openModal("modalOutput");
  }

  async function copyToClipboard(text) {
    const s = String(text || "");
    // Пытаемся современный clipboard
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(s);
        return true;
      }
    } catch {}

    // Фолбэк: выделение + execCommand
    try {
      const ta = $("outputText");
      if (ta) {
        ta.focus();
        ta.select();
        ta.setSelectionRange(0, ta.value.length);
      }
      return document.execCommand("copy");
    } catch {
      return false;
    }
  }

  async function shareOutput() {
    if (!navigator.share) {
      alert("Поделиться не поддерживается на этом устройстве. Используй «Копировать». ");
      return;
    }

    const title = outputCtx.title || "Экспорт";
    const text = outputCtx.content || "";
    const filename = outputCtx.filename || "export.txt";
    const mimeType = outputCtx.mimeType || "text/plain";

    // Пытаемся отдать файлом (если поддерживается), иначе — текстом.
    try {
      if (window.File) {
        const file = new File([text], filename, { type: mimeType });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({ title, files: [file] });
          return;
        }
      }
    } catch {}

    try {
      await navigator.share({ title, text });
    } catch {
      // пользователь отменил / не вышло — молчим
    }
  }

  function downloadOutput() {
    const filename = outputCtx.filename || "export.txt";
    const mimeType = outputCtx.mimeType || "text/plain";
    const text = outputCtx.content || "";
    try {
      const blob = new Blob([text], { type: mimeType + ";charset=utf-8" });
      downloadBlob(filename, blob);
    } catch {
      alert("Скачивание не удалось. Используй «Копировать». ");
    }
  }

  function printHTML(html) {
    // Печать через скрытый iframe. В WebView может не сработать — поэтому всегда есть копия в модалке.
    try {
      const frame = document.createElement("iframe");
      frame.style.position = "fixed";
      frame.style.right = "-10000px";
      frame.style.bottom = "0";
      frame.style.width = "0";
      frame.style.height = "0";
      frame.style.border = "0";
      frame.srcdoc = html;
      document.body.appendChild(frame);
      frame.onload = () => {
        try {
          frame.contentWindow.focus();
          frame.contentWindow.print();
        } catch {}
        setTimeout(() => { try { frame.remove(); } catch {} }, 1200);
      };
    } catch {
      alert("Печать не поддерживается. Используй «Копировать». ");
    }
  }

  // ---------- UI ----------
  function go(step) {
    currentStep = step;
    qa(".step").forEach(s => s.classList.toggle("step--active", s.dataset.step === step));
    qa(".navBtn").forEach(b => b.classList.toggle("navBtn--active", b.dataset.go === step));
    if (step === "rooms") renderRooms();
    if (step === "works") renderWorks();
    if (step === "summary") renderSummary();
  }

  function openModal(id) { const m = $(id); m.classList.add("modal--open"); m.setAttribute("aria-hidden","false"); }
  function closeModal(id) { const m = $(id); m.classList.remove("modal--open"); m.setAttribute("aria-hidden","true"); }

  function bootstrap() {
    $("projectName").value = state.meta.name || "";
    $("defaultHeight").value = Number(state.meta.defaultHeight ?? 2.7);
    $("reservePct").value = Number(state.meta.reservePct ?? 10);
    $("unexpectedPct").value = Number(state.meta.unexpectedPct ?? 15);

    $("roomType").innerHTML = APP_DATA.roomTypes.map(t => `<option value="${t.id}">${t.label}</option>`).join("");
    $("itemCat").innerHTML  = APP_DATA.categories.map(c => `<option value="${c.id}">${c.label}</option>`).join("");

    if (!state.activeRoomId && state.rooms[0]) state.activeRoomId = state.rooms[0].id;
    saveState();
  }

  function bindGlobal() {
    qa(".navBtn").forEach(btn => btn.addEventListener("click", () => go(btn.dataset.go)));
    qa("[data-close]").forEach(btn => btn.addEventListener("click", () => closeModal(btn.dataset.close)));

    // закрытие по клику на фон (не на sheet)
    qa(".modal").forEach(modal => {
      modal.addEventListener("click", (e) => {
        if (e.target !== modal) return;
        closeModal(modal.id);
      });
    });


    const syncMeta = () => {
      state.meta.name = $("projectName").value.trim();
      state.meta.defaultHeight = Number($("defaultHeight").value) || 0;
      state.meta.reservePct = Number($("reservePct").value) || 0;
      state.meta.unexpectedPct = Number($("unexpectedPct").value) || 0;
      saveState();
      if (currentStep === "rooms") renderRooms();
      else if (currentStep === "works") renderWorks();
      else if (currentStep === "summary") renderSummary();
    };
    ["projectName","defaultHeight","reservePct","unexpectedPct"].forEach(id => $(id).addEventListener("input", debounce(syncMeta, 250)));

    const helpBtn = $("btnHelp");
    if (helpBtn) helpBtn.addEventListener("click", () => { location.href = "help.html"; });

    // Кнопки модалки вывода (копировать/поделиться/скачать/печать)
    const bCopy = $("btnOutputCopy");
    if (bCopy) bCopy.addEventListener("click", async () => {
      const ta = $("outputText");
      const ok = await copyToClipboard(ta ? ta.value : outputCtx.content);
      if (ok) alert("Скопировано в буфер обмена.");
      else alert("Не получилось скопировать. Выдели текст и скопируй вручную.");
    });

    const bShare = $("btnOutputShare");
    if (bShare) bShare.addEventListener("click", () => shareOutput());

    const bDown = $("btnOutputDownload");
    if (bDown) bDown.addEventListener("click", () => downloadOutput());

    const bPrint = $("btnOutputPrint");
    if (bPrint) bPrint.addEventListener("click", () => { if (outputCtx.onPrint) outputCtx.onPrint(); });

    $("btnReset").addEventListener("click", () => {
      if (!confirm("Сбросить всё?")) return;
      state = defaultState(); saveState(); bootstrap(); go("rooms");
    });

    $("btnExport").addEventListener("click", () => openModal("modalTransfer"));
    $("btnImport").addEventListener("click", () => openModal("modalTransfer"));

    $("btnDoExport").addEventListener("click", () => {
      const fname = `remont-project-${new Date().toISOString().slice(0,10)}.json`;
      const json = JSON.stringify(state, null, 2);
      openOutputModal({
        title: "Экспорт проекта (JSON)",
        hint: "В WebView скачивание может не открываться — тогда нажми «Копировать» или «Поделиться».",
        content: json,
        filename: fname,
        mimeType: "application/json"
      });
    });

    $("btnDoImport").addEventListener("click", async () => {
      const f = $("importFile").files && $("importFile").files[0];
      if (!f) return alert("Выбери JSON-файл проекта.");
      try {
        const obj = JSON.parse(await f.text());
        if (!obj || !Array.isArray(obj.rooms)) throw new Error("bad");
        state = obj; saveState(); bootstrap(); closeModal("modalTransfer"); go("rooms");
      } catch {
        alert("Импорт не удался: файл не того формата.");
      }
    });

    $("btnAddRoom").addEventListener("click", () => showRoomModal());
    $("btnAddItem").addEventListener("click", () => showItemModal());
    $("btnApplyTemplate").addEventListener("click", () => applyTemplate());

    $("btnPrint").addEventListener("click", () => {
      const fname = `remont-report-${new Date().toISOString().slice(0,10)}.txt`;
      openOutputModal({
        title: "Отчёт (текст)",
        hint: "Печать в телефоне/внутри приложения часто не работает. Если «Печать» не открылась — просто скопируй отчёт.",
        content: generateReportText(),
        filename: fname,
        mimeType: "text/plain",
        onPrint: () => printHTML(generatePrintHTML())
      });
    });

    $("btnCSV").addEventListener("click", () => {
      const fname = `remont-${new Date().toISOString().slice(0,10)}.csv`;
      openOutputModal({
        title: "Экспорт CSV (для Excel)",
        hint: "Если «Скачать файл» не сработает — жми «Копировать» и вставляй в Excel/Google Sheets.",
        content: buildCSVContent(),
        filename: fname,
        mimeType: "text/csv"
      });
    });
  }

  function renderRooms() {
    const list = $("roomsList");
    list.innerHTML = "";
    if (!state.rooms.length) { list.innerHTML = `<div class="empty">Комнат пока нет. Нажми “+ Комната”.</div>`; return; }

    const t = totals();
    for (const room of state.rooms) {
      const g = roomGeometry(room);
      const rr = t.byRooms[room.id] || { mat:0, lab:0, total:0 };

      const el = document.createElement("div");
      el.className = "roomCard";
      el.innerHTML = `
        <div class="roomCard__top">
          <div class="roomCard__name">${esc(room.name || "Комната")}</div>
          <div class="chip">${roomLabel(room.type)}</div>
        </div>

        <div class="roomCard__grid">
          <div class="kv"><div class="kv__k">Пол</div><div class="kv__v">${g.floorArea} м²</div></div>
          <div class="kv"><div class="kv__k">Стены</div><div class="kv__v">${g.wallArea} м²</div></div>
          <div class="kv"><div class="kv__k">Периметр</div><div class="kv__v">${g.perimeter} м</div></div>
        </div>

        <div class="roomCard__sum">
          <div class="sumLine"><span>Материалы</span><b>${fmt.format(rr.mat)}</b></div>
          <div class="sumLine"><span>Работа</span><b>${fmt.format(rr.lab)}</b></div>
          <div class="sumLine sumLine--total"><span>Итого</span><b>${fmt.format(rr.total)}</b></div>
        </div>

        <div class="roomCard__actions">
          <button class="btn btn--secondary" data-edit>Редактировать</button>
          <button class="btn btn--primary" data-go>Позиции</button>
        </div>
      `;
      q("[data-edit]", el).addEventListener("click", () => showRoomModal(room.id));
      q("[data-go]", el).addEventListener("click", () => { state.activeRoomId = room.id; saveState(); go("works"); });

      list.appendChild(el);
    }
  }

  function renderWorks() {
    if (!state.rooms.length) { $("categories").innerHTML = `<div class="empty">Сначала добавь комнаты.</div>`; return; }
    if (!state.activeRoomId) state.activeRoomId = state.rooms[0].id;

    const room = state.rooms.find(r => r.id === state.activeRoomId);
    if (!room) return;

    renderRoomTabs();
    renderRoomGeoCard(room);

    const wrap = $("categories");
    wrap.innerHTML = "";

    const items = room.items || [];
    const byCat = groupBy(items, x => x.categoryId);

    for (const cat of APP_DATA.categories) {
      const arr = (byCat[cat.id] || []).slice();
      const sum = sumItems(room, arr);

      const acc = document.createElement("details");
      acc.className = "acc"; acc.open = true;
      acc.innerHTML = `
        <summary class="acc__sum">
          <div class="acc__title">${cat.label}</div>
          <div class="acc__meta">${fmt.format(sum.total)}</div>
        </summary>
        <div class="acc__body"></div>
      `;
      const body = q(".acc__body", acc);
      if (!arr.length) body.innerHTML = `<div class="hint">Нет позиций в этом разделе.</div>`;
      else arr.forEach(it => body.appendChild(renderItemCard(room, it)));

      wrap.appendChild(acc);
    }
  }

  function renderRoomTabs() {
    const tabs = $("roomTabs");
    tabs.innerHTML = "";
    state.rooms.forEach(room => {
      const b = document.createElement("button");
      b.className = "tabPill" + (room.id === state.activeRoomId ? " tabPill--active" : "");
      b.textContent = room.name || "Комната";
      b.addEventListener("click", () => { state.activeRoomId = room.id; saveState(); renderWorks(); });
      tabs.appendChild(b);
    });
  }

  function renderRoomGeoCard(room) {
    const g = roomGeometry(room);
    const rr = totals().byRooms[room.id] || { mat:0, lab:0, total:0 };
    $("roomGeoCard").innerHTML = `
      <div class="card__title">${esc(room.name || "Комната")}</div>
      <div class="list">
        <div class="list__row"><span>Пол</span><b>${g.floorArea} м²</b></div>
        <div class="list__row"><span>Стены</span><b>${g.wallArea} м²</b></div>
        <div class="list__row"><span>Периметр</span><b>${g.perimeter} м</b></div>
        <div class="list__row"><span>Материалы</span><b>${fmt.format(rr.mat)}</b></div>
        <div class="list__row"><span>Работа</span><b>${fmt.format(rr.lab)}</b></div>
        <div class="list__row list__row--total"><span>Итого</span><b>${fmt.format(rr.total)}</b></div>
      </div>
    `;
  }

  function renderItemCard(room, it) {
    const c = costs(room, it);
    const qtyText = (it.unitType === "bag10" || it.unitType === "bag20")
      ? `${c.qty} кг → ${c.packs} меш.`
      : `${c.qty} ${unitHuman(it.unitType)}`;

    const el = document.createElement("div");
    el.className = "itemCard";
    el.innerHTML = `
      <div class="itemCard__top">
        <div class="itemCard__name">${esc(it.name || "Позиция")}</div>
        <label class="toggle">
          <input type="checkbox" ${it.enabled === false ? "" : "checked"} />
          <span>включено</span>
        </label>
      </div>

      <div class="itemCard__meta">
        <span class="tag">${baseHuman(it.calcBase)}</span>
        <span class="tag">${unitHuman(it.unitType)}</span>
        <span class="tag">норма: ${Number(it.consumptionPerBase || 0)}</span>
      </div>

      <div class="itemCard__grid">
        <div class="kv"><div class="kv__k">Материал</div><div class="kv__v">${fmt.format(c.materialCost)}</div></div>
        <div class="kv"><div class="kv__k">Работа</div><div class="kv__v">${fmt.format(c.laborCost)}</div></div>
        <div class="kv"><div class="kv__k">Кол-во</div><div class="kv__v">${qtyText}</div></div>
      </div>

      <div class="itemCard__bottom">
        <button class="btn btn--secondary" data-edit>Править</button>
        <div class="itemCard__total">${fmt.format(c.total)}</div>
      </div>
    `;

    q("[data-edit]", el).addEventListener("click", () => showItemModal(it.id));
    q("input[type=checkbox]", el).addEventListener("change", (e) => {
      it.enabled = e.target.checked;
      saveState(); renderWorks();
    });

    return el;
  }

  // ---------- MODALS ----------
  function showRoomModal(roomId = null) {
    const isEdit = !!roomId;
    $("roomModalTitle").textContent = isEdit ? "Редактировать комнату" : "Новая комната";

    const room = isEdit ? state.rooms.find(r => r.id === roomId) : null;
    $("roomId").value = room ? room.id : "";
    $("roomName").value = room ? (room.name || "") : "";
    $("roomType").value = room ? (room.type || "other") : "kitchen";
    $("roomL").value = room ? Number(room.length || 0) : 0;
    $("roomW").value = room ? Number(room.width || 0) : 0;
    $("roomH").value = room ? Number(room.height || state.meta.defaultHeight || 2.7) : (state.meta.defaultHeight || 2.7);

    $("btnDeleteRoom").style.display = isEdit ? "" : "none";

    $("btnSaveRoom").onclick = () => {
      const data = {
        id: room ? room.id : uid(),
        name: $("roomName").value.trim() || "Комната",
        type: $("roomType").value,
        length: Number($("roomL").value) || 0,
        width: Number($("roomW").value) || 0,
        height: Number($("roomH").value) || 0
      };
      if (room) Object.assign(room, data);
      else { data.items = []; state.rooms.push(data); state.activeRoomId = data.id; }
      saveState(); closeModal("modalRoom"); renderRooms();
    };

    $("btnDeleteRoom").onclick = () => {
      if (!confirm("Удалить комнату и все её позиции?")) return;
      state.rooms = state.rooms.filter(r => r.id !== roomId);
      if (state.activeRoomId === roomId) state.activeRoomId = state.rooms[0]?.id || null;
      saveState(); closeModal("modalRoom"); renderRooms();
    };

    openModal("modalRoom");
  }

  function showItemModal(itemId = null) {
    const room = state.rooms.find(r => r.id === state.activeRoomId);
    if (!room) return;
    room.items = room.items || [];

    const isEdit = !!itemId;
    $("itemModalTitle").textContent = isEdit ? "Редактировать позицию" : "Новая позиция";
    $("itemId").value = itemId || "";

    const it = isEdit ? room.items.find(x => x.id === itemId) : null;

    $("itemName").value = it ? (it.name || "") : "";
    $("itemCat").value = it ? (it.categoryId || "other") : "walls";
    $("itemBase").value = it ? (it.calcBase || "walls") : "walls";
    $("itemUnit").value = it ? (it.unitType || "m2") : "m2";
    $("itemCons").value = it ? Number(it.consumptionPerBase || 0) : 0;
    $("itemPrice").value = it ? Number(it.pricePerUnit || 0) : 0;
    $("itemRate").value = it ? Number(it.masterRate || 0) : 0;
    $("itemManual").value = it ? Number(it.manualQuantity || 0) : 0;
    $("itemSelf").checked = it ? !!it.selfDo : false;
    $("itemNote").value = it ? (it.note || "") : "";

    // показываем поле "вручную" только когда база = manual
    const manualWrap = document.getElementById("itemManualWrap");
    const manualInput = document.getElementById("itemManual");
    const updateManualVisibility = () => {
      const isManual = document.getElementById("itemBase").value === "manual";
      if (manualWrap) manualWrap.style.display = isManual ? "" : "none";
      if (manualInput) manualInput.disabled = !isManual;
    };
    document.getElementById("itemBase").onchange = updateManualVisibility;
    updateManualVisibility();

    $("btnDeleteItem").style.display = isEdit ? "" : "none";

    $("btnSaveItem").onclick = () => {
      const data = {
        id: it ? it.id : uid(),
        enabled: it ? (it.enabled !== false) : true,
        name: $("itemName").value.trim() || "Позиция",
        categoryId: $("itemCat").value,
        calcBase: $("itemBase").value,
        unitType: $("itemUnit").value,
        consumptionPerBase: Number($("itemCons").value) || 0,
        pricePerUnit: Number($("itemPrice").value) || 0,
        masterRate: Number($("itemRate").value) || 0,
        manualQuantity: Number($("itemManual").value) || 0,
        selfDo: $("itemSelf").checked,
        note: $("itemNote").value.trim()
      };
      if (it) Object.assign(it, data);
      else room.items.push(data);
      saveState(); closeModal("modalItem"); renderWorks();
    };

    $("btnDeleteItem").onclick = () => {
      if (!confirm("Удалить позицию?")) return;
      room.items = room.items.filter(x => x.id !== itemId);
      saveState(); closeModal("modalItem"); renderWorks();
    };

    openModal("modalItem");
  }

  // ---------- TEMPLATE ----------
  function applyTemplate() {
    const room = state.rooms.find(r => r.id === state.activeRoomId);
    if (!room) return;
    const tpl = APP_DATA.templates[room.type] || [];
    if (!tpl.length) return alert("Для этого типа комнаты нет шаблона. Добавь вручную.");
    if (!confirm("Добавить позиции из шаблона? (существующие останутся)")) return;

    room.items = room.items || [];
    tpl.forEach(raw => room.items.push({
      id: uid(),
      enabled: true,
      name: raw.name,
      categoryId: raw.categoryId,
      calcBase: raw.calcBase,
      unitType: raw.unitType,
      consumptionPerBase: Number(raw.consumptionPerBase || 0),
      pricePerUnit: Number(raw.pricePerUnit || 0),
      masterRate: Number(raw.masterRate || 0),
      selfDo: !!raw.selfDo,
      manualQuantity: Number(raw.manualQuantity || 0),
      note: raw.note || ""
    }));

    saveState(); renderWorks();
  }

  // ---------- SUMMARY / CSV ----------
  function renderSummary() {
    const t = totals();

    $("summaryTop").innerHTML = `
      <div class="card">
        <div class="card__title">Общее</div>
        <div class="list">
          <div class="list__row"><span>Материалы</span><b>${fmt.format(t.mat)}</b></div>
          <div class="list__row"><span>Работа</span><b>${fmt.format(t.lab)}</b></div>
          <div class="list__row"><span>Запас материалов</span><b>${fmt.format(t.reserve)}</b></div>
          <div class="list__row"><span>Непредвиденные</span><b>${fmt.format(t.unexpected)}</b></div>
          <div class="list__row list__row--total"><span>Итого</span><b>${fmt.format(t.grand)}</b></div>
        </div>
      </div>
    `;

    const sr = $("summaryRooms");
    sr.innerHTML = "";
    state.rooms.forEach(r => {
      const rr = t.byRooms[r.id] || { total:0 };
      const row = document.createElement("div");
      row.className = "list__row";
      row.innerHTML = `<span>${esc(r.name || "Комната")}</span><b>${fmt.format(rr.total)}</b>`;
      sr.appendChild(row);
    });

    const sc = $("summaryCats");
    sc.innerHTML = "";
    APP_DATA.categories.forEach(cat => {
      const cc = t.byCats[cat.id] || { mat:0, lab:0 };
      const total = round((cc.mat||0) + (cc.lab||0), 2);
      const row = document.createElement("div");
      row.className = "list__row";
      row.innerHTML = `<span>${cat.label}</span><b>${fmt.format(total)}</b>`;
      sc.appendChild(row);
    });
  }

  function buildCSVContent() {
    const lines = ["Комната;Категория;Позиция;База;Ед.;Норма;Цена;Мастер;Кол-во;Материал;Работа;Итого"];
    for (const room of state.rooms) {
      for (const it of (room.items || [])) {
        if (it.enabled === false) continue;
        const c = costs(room, it);
        const qtyHuman = (it.unitType === "bag10" || it.unitType === "bag20")
          ? `${c.qty} кг / ${c.packs} меш`
          : `${c.qty}`;
        lines.push([
          escCsv(room.name), escCsv(catLabel(it.categoryId)), escCsv(it.name),
          escCsv(baseHuman(it.calcBase)), escCsv(unitHuman(it.unitType)),
          escCsv(it.consumptionPerBase), escCsv(it.pricePerUnit), escCsv(it.masterRate),
          escCsv(qtyHuman), escCsv(c.materialCost), escCsv(c.laborCost), escCsv(c.total)
        ].join(";"));
      }
    }
    return lines.join("\n");
  }

  function generateReportText() {
    const t = totals();
    const date = new Date().toLocaleString("ru-RU");
    const project = (state.meta && state.meta.name ? state.meta.name : "Проект").trim() || "Проект";

    const lines = [];
    lines.push(`Смета ремонта: ${project}`);
    lines.push(`Дата: ${date}`);
    lines.push("");
    lines.push(`Материалы: ${fmt.format(t.mat)}`);
    lines.push(`Работа: ${fmt.format(t.lab)}`);
    lines.push(`Запас материалов (${Number(state.meta.reservePct)||0}%): ${fmt.format(t.reserve)}`);
    lines.push(`Непредвиденные (${Number(state.meta.unexpectedPct)||0}%): ${fmt.format(t.unexpected)}`);
    lines.push(`ИТОГО: ${fmt.format(t.grand)}`);
    lines.push("");

    lines.push("По комнатам:");
    state.rooms.forEach(r => {
      const rr = t.byRooms[r.id] || { mat:0, lab:0, total:0 };
      lines.push(`- ${r.name || "Комната"}: ${fmt.format(rr.total)} (мат ${fmt.format(rr.mat)}, раб ${fmt.format(rr.lab)})`);
    });
    lines.push("");

    lines.push("Детализация:");
    state.rooms.forEach(r => {
      lines.push("");
      lines.push(`== ${r.name || "Комната"} ==`);
      const g = roomGeometry(r);
      lines.push(`Геометрия: пол ${g.floorArea} м²; стены ${g.wallArea} м²; периметр ${g.perimeter} м`);
      const items = (r.items || []).filter(it => it.enabled !== false);
      if (!items.length) {
        lines.push("(нет позиций)");
        return;
      }
      items.forEach(it => {
        const c = costs(r, it);
        const qtyTxt = (it.unitType === "bag10" || it.unitType === "bag20")
          ? `${c.qty} кг (${c.packs} меш.)`
          : `${c.qty} ${unitHuman(it.unitType)}`;
        const laborTag = it.selfDo ? "сам" : `${fmt.format(c.laborCost)}`;
        lines.push(`• ${it.name || "Позиция"} [${catLabel(it.categoryId)}] — база: ${baseHuman(it.calcBase)}; кол-во: ${qtyTxt}; материал: ${fmt.format(c.materialCost)}; работа: ${laborTag}; итого: ${fmt.format(c.total)}`);
      });
    });

    return lines.join("\n");
  }

  function generatePrintHTML() {
    const t = totals();
    const date = new Date().toLocaleString("ru-RU");
    const project = esc((state.meta && state.meta.name ? state.meta.name : "Проект").trim() || "Проект");

    const css = `
      body{font-family:system-ui,-apple-system,Segoe UI,Roboto,Arial; padding:24px; color:#111;}
      h1{margin:0 0 6px 0; font-size:22px;}
      .sub{color:#444; margin-bottom:16px;}
      .box{border:1px solid #ddd; border-radius:12px; padding:12px 14px; margin:12px 0;}
      table{width:100%; border-collapse:collapse;}
      th,td{border-bottom:1px solid #eee; padding:8px 6px; font-size:12px; vertical-align:top;}
      th{text-align:left; color:#444; font-weight:700;}
      .tot{font-weight:800;}
      .room{margin-top:18px;}
      .muted{color:#555;}
    `;

    let html = `<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">`;
    html += `<title>Отчёт — ${project}</title><style>${css}</style></head><body>`;
    html += `<h1>Смета ремонта: ${project}</h1><div class="sub">Дата: ${esc(date)}</div>`;

    html += `<div class="box"><table>`;
    html += `<tr><th>Материалы</th><td>${esc(fmt.format(t.mat))}</td></tr>`;
    html += `<tr><th>Работа</th><td>${esc(fmt.format(t.lab))}</td></tr>`;
    html += `<tr><th>Запас материалов (${esc(String(Number(state.meta.reservePct)||0))}%)</th><td>${esc(fmt.format(t.reserve))}</td></tr>`;
    html += `<tr><th>Непредвиденные (${esc(String(Number(state.meta.unexpectedPct)||0))}%)</th><td>${esc(fmt.format(t.unexpected))}</td></tr>`;
    html += `<tr><th class="tot">ИТОГО</th><td class="tot">${esc(fmt.format(t.grand))}</td></tr>`;
    html += `</table></div>`;

    html += `<div class="box"><div class="tot">По комнатам</div><table>`;
    html += `<tr><th>Комната</th><th>Материалы</th><th>Работа</th><th>Итого</th></tr>`;
    state.rooms.forEach(r => {
      const rr = t.byRooms[r.id] || { mat:0, lab:0, total:0 };
      html += `<tr><td>${esc(r.name || "Комната")}</td><td>${esc(fmt.format(rr.mat))}</td><td>${esc(fmt.format(rr.lab))}</td><td class="tot">${esc(fmt.format(rr.total))}</td></tr>`;
    });
    html += `</table></div>`;

    state.rooms.forEach(r => {
      const g = roomGeometry(r);
      const items = (r.items || []).filter(it => it.enabled !== false);
      html += `<div class="room">`;
      html += `<h2 style="margin:0 0 6px 0;font-size:18px;">${esc(r.name || "Комната")}</h2>`;
      html += `<div class="muted">Пол ${g.floorArea} м² • Стены ${g.wallArea} м² • Периметр ${g.perimeter} м</div>`;
      if (!items.length) {
        html += `<div class="muted" style="margin-top:8px;">Нет позиций</div></div>`;
        return;
      }
      html += `<table style="margin-top:8px;">`;
      html += `<tr><th>Позиция</th><th>Категория</th><th>База</th><th>Кол-во</th><th>Материал</th><th>Работа</th><th>Итого</th></tr>`;
      items.forEach(it => {
        const c = costs(r, it);
        const qtyTxt = (it.unitType === "bag10" || it.unitType === "bag20")
          ? `${c.qty} кг (${c.packs} меш.)`
          : `${c.qty} ${unitHuman(it.unitType)}`;
        const laborTxt = it.selfDo ? "сам" : fmt.format(c.laborCost);
        html += `<tr>`;
        html += `<td>${esc(it.name || "Позиция")}</td>`;
        html += `<td>${esc(catLabel(it.categoryId))}</td>`;
        html += `<td>${esc(baseHuman(it.calcBase))}</td>`;
        html += `<td>${esc(qtyTxt)}</td>`;
        html += `<td>${esc(fmt.format(c.materialCost))}</td>`;
        html += `<td>${esc(laborTxt)}</td>`;
        html += `<td class="tot">${esc(fmt.format(c.total))}</td>`;
        html += `</tr>`;
      });
      html += `</table></div>`;
    });

    html += `</body></html>`;
    return html;
  }

  function exportCSV() {
    const csv = buildCSVContent();
    const blob = new Blob([csv], { type:"text/csv;charset=utf-8" });
    downloadBlob(`remont-${new Date().toISOString().slice(0,10)}.csv`, blob);
  }

  // ---------- HELPERS ----------
  function roomLabel(type) { return (APP_DATA.roomTypes.find(x => x.id === type) || {label:type}).label; }
  function catLabel(id) { return (APP_DATA.categories.find(x => x.id === id) || {label:id}).label; }

  function baseHuman(b) { return b==="walls"?"Стены":b==="floor"?"Пол":b==="perimeter"?"Периметр":"Вручную"; }
  function unitHuman(u) {
    if (u==="m2") return "м²"; if (u==="m") return "м"; if (u==="pcs") return "шт";
    if (u==="kg") return "кг"; if (u==="bag10") return "меш 10кг"; if (u==="bag20") return "меш 20кг";
    return u;
  }

  function sumItems(room, items) {
    let mat = 0, lab = 0;
    items.forEach(it => { if (it.enabled === false) return; const c = costs(room,it); mat += c.materialCost; lab += c.laborCost; });
    return { mat: round(mat,2), lab: round(lab,2), total: round(mat+lab,2) };
  }

  function groupBy(arr, keyFn) { const out={}; (arr||[]).forEach(x => { const k=keyFn(x); (out[k]=out[k]||[]).push(x); }); return out; }
  function esc(s){ return String(s??"").replace(/[&<>"']/g,c=>({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;" }[c])); }
  function escCsv(v){ const s=String(v??""); return /[;\n"]/.test(s)?`"${s.replace(/"/g,'""')}"`:s; }
  function debounce(fn,ms){ let t=null; return (...args)=>{ clearTimeout(t); t=setTimeout(()=>fn(...args),ms); }; }

  // ---------- INIT ----------
  bindGlobal();
  bootstrap();
  go("rooms");
})();
