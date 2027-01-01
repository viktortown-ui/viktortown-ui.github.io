window.APP_DATA = (function () {
  const roomTypes = [
    { id: "kitchen", label: "Кухня" },
    { id: "bedroom", label: "Спальня" },
    { id: "living",  label: "Гостиная" },
    { id: "hall",    label: "Коридор" },
    { id: "bath",    label: "Ванная" },
    { id: "wc",      label: "Туалет" },
    { id: "balcony", label: "Балкон/лоджия" },
    { id: "other",   label: "Другое" }
  ];

  const categories = [
    { id: "demo",  label: "Демонтаж" },
    { id: "walls", label: "Стены" },
    { id: "floor", label: "Пол" },
    { id: "ceil",  label: "Потолок" },
    { id: "elec",  label: "Электрика" },
    { id: "plumb", label: "Сантехника" },
    { id: "other", label: "Прочее" }
  ];

  // Шаблоны = стартовые. Дальше цены/нормы правишь под свою реальность.
  // bag10/bag20: цена = за мешок, а расход = кг на 1 базу.
  const templates = {
    kitchen: [
      it({ cat:"walls", name:"Грунтовка стен", base:"walls", unit:"kg",    cons:0.12, price:120, rate:120 }),
      it({ cat:"walls", name:"Шпаклёвка финишная", base:"walls", unit:"bag20", cons:1.2, price:650, rate:250 }),
      it({ cat:"walls", name:"Покраска стен", base:"walls", unit:"kg",    cons:0.15, price:480, rate:300 }),
      it({ cat:"floor", name:"Плитка (материал)", base:"floor", unit:"m2", cons:1.05, price:1400, rate:0 }),
      it({ cat:"floor", name:"Укладка плитки (работа)", base:"floor", unit:"m2", cons:0, price:0, rate:1100 })
    ],
    bedroom: [
      it({ cat:"walls", name:"Грунтовка стен", base:"walls", unit:"kg", cons:0.10, price:120, rate:120 }),
      it({ cat:"walls", name:"Обои (материал)", base:"walls", unit:"m2", cons:1.10, price:350, rate:0 }),
      it({ cat:"walls", name:"Поклейка обоев (работа)", base:"walls", unit:"m2", cons:0, price:0, rate:350 }),
      it({ cat:"floor", name:"Ламинат (материал)", base:"floor", unit:"m2", cons:1.07, price:900, rate:0 }),
      it({ cat:"floor", name:"Укладка ламината (работа)", base:"floor", unit:"m2", cons:0, price:0, rate:450 })
    ],
    living: [
      it({ cat:"walls", name:"Покраска стен", base:"walls", unit:"kg", cons:0.14, price:480, rate:300 }),
      it({ cat:"floor", name:"Ламинат (материал)", base:"floor", unit:"m2", cons:1.07, price:900, rate:0 }),
      it({ cat:"floor", name:"Укладка ламината (работа)", base:"floor", unit:"m2", cons:0, price:0, rate:450 })
    ],
    hall: [
      it({ cat:"walls", name:"Покраска стен", base:"walls", unit:"kg", cons:0.14, price:480, rate:300 }),
      it({ cat:"floor", name:"Плитка (материал)", base:"floor", unit:"m2", cons:1.05, price:1400, rate:0 }),
      it({ cat:"floor", name:"Укладка плитки (работа)", base:"floor", unit:"m2", cons:0, price:0, rate:1100 })
    ],
    bath: [
      it({ cat:"walls", name:"Плитка (стены)", base:"walls", unit:"m2", cons:1.08, price:1600, rate:0 }),
      it({ cat:"walls", name:"Укладка плитки (стены) (работа)", base:"walls", unit:"m2", cons:0, price:0, rate:1600 }),
      it({ cat:"floor", name:"Плитка (пол)", base:"floor", unit:"m2", cons:1.08, price:1600, rate:0 }),
      it({ cat:"floor", name:"Укладка плитки (пол) (работа)", base:"floor", unit:"m2", cons:0, price:0, rate:1200 })
    ],
    wc: [],
    balcony: [],
    other: []
  };

  function it({ cat, name, base, unit, cons, price, rate }) {
    return {
      categoryId: cat,
      name,
      calcBase: base,
      unitType: unit,
      consumptionPerBase: cons,
      pricePerUnit: price,
      masterRate: rate,
      selfDo: false,
      manualQuantity: 0,
      note: ""
    };
  }

  return { roomTypes, categories, templates };
})();
