/* Глобальное состояние приложения и дефолты */

window.appState = {
  projectInfo: {
    name: "",
    totalArea: null,
    ceilingHeight: 2.7,
    repairType: "capital",
    repairNote: ""
  },
  rooms: [],
  works: {}, // works[roomId][categoryId] = [ workItem, ... ]
  settings: {
    materialReservePercent: 10,
    unexpectedPercent: 15,
    currency: "RUB",
    includeTools: true,
    comment: ""
  },
  totals: {
    byRooms: {},
    byCategories: {},
    grand: {
      materials: 0,
      labor: 0,
      tools: 0,
      reserveMaterials: 0,
      unexpected: 0,
      total: 0,
      pricePerSqm: 0
    }
  }
};

window.State = (function () {
  const ROOM_TYPES = [
    { type: "room", label: "Комната/Спальня", cssClass: "living" },
    { type: "living", label: "Гостиная", cssClass: "living" },
    { type: "kitchen", label: "Кухня", cssClass: "kitchen" },
    { type: "corridor", label: "Коридор", cssClass: "corridor" },
    { type: "bath", label: "Ванная", cssClass: "bath" },
    { type: "wc", label: "Санузел", cssClass: "wc" },
    { type: "balcony", label: "Балкон/Лоджия", cssClass: "balcony" },
    { type: "other", label: "Другое", cssClass: "living" }
  ];

  const WORK_CATEGORIES = [
    { id: "demo", label: "Демонтаж" },
    { id: "walls", label: "Стены" },
    { id: "ceiling", label: "Потолок" },
    { id: "floor", label: "Пол" },
    { id: "electric", label: "Электрика" },
    { id: "plumbing", label: "Сантехника" },
    { id: "doors", label: "Двери/окна" },
    { id: "tools", label: "Инструмент и оборудование" },
    { id: "other", label: "Прочее" }
  ];

  const UNIT_TYPES = [
    { id: "kg", label: "кг" },
    { id: "bag10", label: "мешок (10 кг)" },
    { id: "bag20", label: "мешок (20 кг)" },
    { id: "sqm", label: "м²" },
    { id: "m", label: "м.п." },
    { id: "liter", label: "литр" },
    { id: "piece", label: "шт" }
  ];

  const CALC_BASES = [
    { id: "walls", label: "по площади стен (м²)" },
    { id: "floor", label: "по площади пола (м²)" },
    { id: "perimeter", label: "по периметру (м)" },
    { id: "quantity", label: "по количеству (шт)" },
    { id: "manual", label: "вручную" }
  ];

  function generateId(prefix) {
    return prefix + "_" + Math.random().toString(36).slice(2, 10);
  }

  function getRoomTypeMeta(type) {
    return ROOM_TYPES.find((t) => t.type === type) || ROOM_TYPES[0];
  }

  function ensureDefaultRooms() {
    if (appState.rooms.length > 0) return;

    const defaults = [
      { type: "room", name: "Комната" },
      { type: "kitchen", name: "Кухня" },
      { type: "corridor", name: "Коридор" },
      { type: "bath", name: "Ванная" },
      { type: "wc", name: "Санузел" }
    ];

    appState.rooms = defaults.map((r) => ({
      id: generateId("room"),
      type: r.type,
      name: r.name,
      length: 4,
      width: 3,
      height: appState.projectInfo.ceilingHeight || 2.7,
      flags: {
        walls: true,
        ceiling: true,
        floor: true,
        electric: r.type !== "corridor",
        plumbing: r.type === "kitchen" || r.type === "bath" || r.type === "wc",
        tiles: r.type === "bath" || r.type === "wc" || r.type === "kitchen",
        doors: true,
        windows: r.type !== "corridor" && r.type !== "wc"
      },
      geometry: {
        floorArea: 12,
        perimeter: 14,
        wallArea: 37.8
      }
    }));

    appState.rooms.forEach((room) => {
      appState.works[room.id] = {};
      WORK_CATEGORIES.forEach((cat) => {
        appState.works[room.id][cat.id] = [];
      });
    });
  }

  function init() {
    ensureDefaultRooms();
  }

  function addRoom(type, name) {
    const meta = getRoomTypeMeta(type);
    const room = {
      id: generateId("room"),
      type,
      name: name || meta.label,
      length: 4,
      width: 3,
      height: appState.projectInfo.ceilingHeight || 2.7,
      flags: {
        walls: true,
        ceiling: true,
        floor: true,
        electric: type !== "corridor",
        plumbing: type === "kitchen" || type === "bath" || type === "wc",
        tiles: type === "bath" || type === "wc" || type === "kitchen",
        doors: true,
        windows: type !== "corridor" && type !== "wc"
      },
      geometry: {
        floorArea: 12,
        perimeter: 14,
        wallArea: 37.8
      }
    };
    appState.rooms.push(room);

    appState.works[room.id] = {};
    WORK_CATEGORIES.forEach((cat) => {
      appState.works[room.id][cat.id] = [];
    });

    return room;
  }

  function removeRoom(roomId) {
    appState.rooms = appState.rooms.filter((r) => r.id !== roomId);
    delete appState.works[roomId];
  }

  function updateRoom(roomId, patch) {
    const room = appState.rooms.find((r) => r.id === roomId);
    if (!room) return;
    Object.assign(room, patch);
  }

  function ensureRoomWorks(roomId) {
    if (!appState.works[roomId]) {
      appState.works[roomId] = {};
      WORK_CATEGORIES.forEach((cat) => {
        if (!appState.works[roomId][cat.id]) {
          appState.works[roomId][cat.id] = [];
        }
      });
    }
  }

  function addWork(roomId, categoryId) {
    ensureRoomWorks(roomId);
    const id = generateId("work");
    const item = {
      id,
      name: "",
      calcBase: "walls",
      manualQuantity: 0,
      unitType: "kg",
      consumptionPerBase: 1,
      pricePerUnit: 0,
      selfDo: true,
      masterRate: 0,
      // расчётные поля
      baseQuantity: 0,
      materialQuantity: 0,
      materialPacks: 0,
      materialCost: 0,
      laborCost: 0,
      totalCost: 0
    };
    appState.works[roomId][categoryId].push(item);
    return item;
  }

  function removeWork(roomId, categoryId, workId) {
    ensureRoomWorks(roomId);
    appState.works[roomId][categoryId] = appState.works[roomId][categoryId].filter(
      (w) => w.id !== workId
    );
  }

  function updateWork(roomId, categoryId, workId, patch) {
    ensureRoomWorks(roomId);
    const item = appState.works[roomId][categoryId].find((w) => w.id === workId);
    if (!item) return;
    Object.assign(item, patch);
  }

  return {
    init,
    ROOM_TYPES,
    WORK_CATEGORIES,
    UNIT_TYPES,
    CALC_BASES,
    getRoomTypeMeta,
    addRoom,
    removeRoom,
    updateRoom,
    addWork,
    removeWork,
    updateWork,
    generateId
  };
})();
