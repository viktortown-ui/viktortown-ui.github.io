/* Рендер и логика комнат */

window.RoomsUI = (function () {
  const roomsListEl = () => document.getElementById("rooms-list");

  function init() {
    document.getElementById("btn-add-room")?.addEventListener("click", handleAddRoom);
    renderRooms();
  }

  function handleAddRoom() {
    const type = prompt(
      "Тип комнаты (room, living, kitchen, corridor, bath, wc, balcony, other):",
      "room"
    );
    if (!type) return;

    let name = "";
    if (type === "other") {
      name = prompt("Название комнаты:", "Кладовая") || "Другое";
    }

    const room = State.addRoom(type, name);
    room.geometry = Calc.calculateRoomGeometry(room);
    Storage.saveToLocalStorage();
    renderRooms();
    WorksUI.refreshRoomsTabs();
  }

  function renderRooms() {
    const list = roomsListEl();
    if (!list) return;
    list.innerHTML = "";

    if (!appState.rooms.length) {
      const p = document.createElement("p");
      p.textContent = "Комнат пока нет. Добавь хотя бы одну.";
      p.className = "field-hint";
      list.appendChild(p);
      return;
    }

    appState.rooms.forEach((room) => {
      list.appendChild(renderRoomCard(room));
    });

    WorksUI.refreshRoomsTabs();
  }

  function renderRoomCard(room) {
    const wrapper = document.createElement("article");
    const meta = State.getRoomTypeMeta(room.type);

    wrapper.className = "room-card room-card--" + meta.cssClass;
    wrapper.dataset.roomId = room.id;

    const header = document.createElement("div");
    header.className = "room-card__header";

    const titleWrap = document.createElement("div");
    titleWrap.className = "room-card__title-wrap";

    const typeSpan = document.createElement("span");
    typeSpan.className = "room-card__type";
    typeSpan.textContent = meta.label;

    const titleInput = document.createElement("input");
    titleInput.type = "text";
    titleInput.value = room.name;
    titleInput.className = "room-card__title";
    titleInput.addEventListener("input", () => {
      room.name = titleInput.value;
      Storage.saveToLocalStorage();
      WorksUI.refreshRoomsTabs();
    });

    titleWrap.appendChild(typeSpan);
    titleWrap.appendChild(titleInput);

    const actions = document.createElement("div");
    actions.className = "room-card__actions";

    const btnRename = document.createElement("button");
    btnRename.type = "button";
    btnRename.className = "btn btn--ghost btn--small";
    btnRename.textContent = "Переименовать";
    btnRename.addEventListener("click", () => {
      const newName = prompt("Новое название комнаты:", room.name);
      if (newName) {
        room.name = newName;
        titleInput.value = newName;
        Storage.saveToLocalStorage();
        WorksUI.refreshRoomsTabs();
      }
    });

    const btnDelete = document.createElement("button");
    btnDelete.type = "button";
    btnDelete.className = "btn btn--danger btn--small";
    btnDelete.textContent = "Удалить";
    btnDelete.addEventListener("click", () => {
      if (!confirm(`Удалить комнату «${room.name}» и все работы по ней?`)) return;
      State.removeRoom(room.id);
      Storage.saveToLocalStorage();
      renderRooms();
      WorksUI.refreshRoomsTabs();
    });

    actions.appendChild(btnRename);
    actions.appendChild(btnDelete);

    header.appendChild(titleWrap);
    header.appendChild(actions);

    const body = document.createElement("div");
    body.className = "room-card__body";

    // Геометрия
    const geo = document.createElement("div");
    geo.className = "room-geometry-wrapper";

    const geoInputs = document.createElement("div");
    geoInputs.className = "room-geometry";

    const lengthField = createNumberField(
      "Длина (м)",
      room.length,
      0.1,
      (value) => {
        room.length = Number(value) || 0;
        room.geometry = Calc.calculateRoomGeometry(room);
        updateAutoGeometry(autoContainer, room);
        Storage.saveToLocalStorage();
      }
    );

    const widthField = createNumberField(
      "Ширина (м)",
      room.width,
      0.1,
      (value) => {
        room.width = Number(value) || 0;
        room.geometry = Calc.calculateRoomGeometry(room);
        updateAutoGeometry(autoContainer, room);
        Storage.saveToLocalStorage();
      }
    );

    const heightField = createNumberField(
      "Высота (м)",
      room.height,
      0.01,
      (value) => {
        room.height = Number(value) || 0;
        room.geometry = Calc.calculateRoomGeometry(room);
        updateAutoGeometry(autoContainer, room);
        Storage.saveToLocalStorage();
      }
    );

    geoInputs.appendChild(lengthField);
    geoInputs.appendChild(widthField);
    geoInputs.appendChild(heightField);

    const autoContainer = document.createElement("div");
    autoContainer.className = "room-geometry__auto";

    updateAutoGeometry(autoContainer, room);

    geo.appendChild(geoInputs);
    geo.appendChild(autoContainer);

    // Флаги работ
    const flags = document.createElement("div");
    flags.className = "room-flags";

    const flagsTitle = document.createElement("div");
    flagsTitle.className = "room-flags__group-title";
    flagsTitle.textContent = "Что делаем в этой комнате";
    flags.appendChild(flagsTitle);

    const flagConfig = [
      { key: "walls", label: "Ремонт стен" },
      { key: "ceiling", label: "Ремонт потолка" },
      { key: "floor", label: "Ремонт пола" },
      { key: "electric", label: "Электрика" },
      { key: "plumbing", label: "Сантехника (если есть)" },
      { key: "tiles", label: "Плитка (пол/стены)" },
      { key: "doors", label: "Двери/проёмы" },
      { key: "windows", label: "Окна" }
    ];

    flagConfig.forEach((f) => {
      const flagRow = document.createElement("label");
      flagRow.className = "room-flag";

      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.checked = !!room.flags[f.key];
      checkbox.addEventListener("change", () => {
        room.flags[f.key] = checkbox.checked;
        Storage.saveToLocalStorage();
      });

      const span = document.createElement("span");
      span.textContent = f.label;

      flagRow.appendChild(checkbox);
      flagRow.appendChild(span);
      flags.appendChild(flagRow);
    });

    body.appendChild(geo);
    body.appendChild(flags);

    wrapper.appendChild(header);
    wrapper.appendChild(body);

    return wrapper;
  }

  function createNumberField(labelText, value, step, onChange) {
    const wrapper = document.createElement("div");
    wrapper.className = "form-field";

    const label = document.createElement("label");
    label.textContent = labelText;

    const input = document.createElement("input");
    input.type = "number";
    input.value = value ?? "";
    input.step = step;
    input.className = "work-row-input";

    input.addEventListener("input", () => {
      onChange(input.value);
    });

    wrapper.appendChild(label);
    wrapper.appendChild(input);
    return wrapper;
  }

  function updateAutoGeometry(container, room) {
    const g = Calc.calculateRoomGeometry(room);
    room.geometry = g;
    container.innerHTML = "";

    const floor = document.createElement("div");
    floor.textContent = `Пол: ${g.floorArea} м²`;

    const perimeter = document.createElement("div");
    perimeter.textContent = `Периметр: ${g.perimeter} м`;

    const walls = document.createElement("div");
    walls.textContent = `Стены: ${g.wallArea} м²`;

    container.appendChild(floor);
    container.appendChild(perimeter);
    container.appendChild(walls);
  }

  return {
    init,
    renderRooms
  };
})();
