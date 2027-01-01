/* Чистые функции расчёта геометрии, материалов и итогов */

window.Calc = (function () {
  function calculateRoomGeometry(room) {
    const length = Number(room.length) || 0;
    const width = Number(room.width) || 0;
    const height = Number(room.height) || 0;

    const floorArea = length * width;
    const perimeter = 2 * (length + width);
    const wallArea = perimeter * height;

    return {
      floorArea: round(floorArea, 2),
      perimeter: round(perimeter, 2),
      wallArea: round(wallArea, 2)
    };
  }

  function calculateAllRooms(state) {
    state.rooms.forEach((room) => {
      room.geometry = calculateRoomGeometry(room);
    });
  }

  function getBaseQuantityForWork(state, roomId, work) {
    const room = state.rooms.find((r) => r.id === roomId);
    if (!room || !room.geometry) return 0;

    switch (work.calcBase) {
      case "walls":
        return room.geometry.wallArea || 0;
      case "floor":
        return room.geometry.floorArea || 0;
      case "perimeter":
        return room.geometry.perimeter || 0;
      case "quantity":
        return Number(work.manualQuantity) || 0;
      case "manual":
        return Number(work.manualQuantity) || 0;
      default:
        return 0;
    }
  }

  function unitToKg(unitType) {
    if (unitType === "kg") return 1;
    if (unitType === "bag10") return 10;
    if (unitType === "bag20") return 20;
    return 0;
  }

  function calculateMaterialForWork(baseQuantity, work) {
    const consumption = Number(work.consumptionPerBase) || 0;
    const unitType = work.unitType;

    if (unitType === "kg" || unitType === "bag10" || unitType === "bag20") {
      const kgPerBase = consumption;
      const totalKg = baseQuantity * kgPerBase;
      const kgPerPack = unitToKg(unitType) || 1;
      const packs = Math.ceil(totalKg / kgPerPack) || 0;
      return {
        baseQuantity,
        materialQuantity: round(totalKg, 2),
        materialPacks: packs
      };
    }

    const totalUnits = baseQuantity * consumption;
    return {
      baseQuantity,
      materialQuantity: round(totalUnits, 2),
      materialPacks: 0
    };
  }

  function calculateCostsForWork(baseQuantity, matInfo, work) {
    const pricePerUnit = Number(work.pricePerUnit) || 0;
    let materialCost = 0;

    if (work.unitType === "kg" || work.unitType === "bag10" || work.unitType === "bag20") {
      const kgPerPack = unitToKg(work.unitType) || 1;
      const packs = matInfo.materialPacks || 0;
      const totalUnits = packs * kgPerPack;
      materialCost = totalUnits * pricePerUnit;
    } else {
      materialCost = matInfo.materialQuantity * pricePerUnit;
    }

    let laborCost = 0;
    if (!work.selfDo) {
      const masterRate = Number(work.masterRate) || 0;
      laborCost = baseQuantity * masterRate;
    }

    return {
      materialCost: round(materialCost, 2),
      laborCost: round(laborCost, 2),
      totalCost: round(materialCost + laborCost, 2)
    };
  }

  function calculateMaterialsForRoomAndCategory(state, roomId, categoryId) {
    const items = (state.works[roomId] && state.works[roomId][categoryId]) || [];
    let totalMaterials = 0;
    let totalLabor = 0;

    items.forEach((work) => {
      const baseQ = getBaseQuantityForWork(state, roomId, work);
      const matInfo = calculateMaterialForWork(baseQ, work);
      const costs = calculateCostsForWork(baseQ, matInfo, work);

      work.baseQuantity = round(baseQ, 3);
      work.materialQuantity = round(matInfo.materialQuantity, 3);
      work.materialPacks = matInfo.materialPacks;
      work.materialCost = costs.materialCost;
      work.laborCost = costs.laborCost;
      work.totalCost = costs.totalCost;

      totalMaterials += costs.materialCost;
      totalLabor += costs.laborCost;
    });

    return {
      materials: round(totalMaterials, 2),
      labor: round(totalLabor, 2)
    };
  }

  function calculateTotals(state) {
    const byRooms = {};
    const byCategories = {};
    let materialsTotal = 0;
    let laborTotal = 0;
    let toolsTotal = 0;

    state.rooms.forEach((room) => {
      let roomMaterials = 0;
      let roomLabor = 0;
      byRooms[room.id] = {
        roomId: room.id,
        name: room.name,
        type: room.type,
        materials: {},
        labor: {},
        totalMaterials: 0,
        totalLabor: 0
      };

      const categories = state.works[room.id] || {};
      Object.keys(categories).forEach((catId) => {
        const result = calculateMaterialsForRoomAndCategory(state, room.id, catId);

        if (!byCategories[catId]) {
          byCategories[catId] = {
            id: catId,
            materials: 0,
            labor: 0
          };
        }

        byCategories[catId].materials += result.materials;
        byCategories[catId].labor += result.labor;

        byRooms[room.id].materials[catId] = result.materials;
        byRooms[room.id].labor[catId] = result.labor;

        roomMaterials += result.materials;
        roomLabor += result.labor;

        if (catId === "tools") {
          toolsTotal += result.materials + result.labor;
        }
      });

      byRooms[room.id].totalMaterials = round(roomMaterials, 2);
      byRooms[room.id].totalLabor = round(roomLabor, 2);

      materialsTotal += roomMaterials;
      laborTotal += roomLabor;
    });

    materialsTotal = round(materialsTotal, 2);
    laborTotal = round(laborTotal, 2);
    toolsTotal = round(toolsTotal, 2);

    const reserveMaterials =
      (materialsTotal * (Number(state.settings.materialReservePercent) || 0)) / 100;
    const baseSum = materialsTotal + laborTotal + (state.settings.includeTools ? toolsTotal : 0) + reserveMaterials;
    const unexpected =
      (baseSum * (Number(state.settings.unexpectedPercent) || 0)) / 100;

    const total = baseSum + unexpected;

    const totalArea = Number(state.projectInfo.totalArea) || getTotalFloorArea(state);
    const pricePerSqm = totalArea > 0 ? total / totalArea : 0;

    state.totals.byRooms = byRooms;
    state.totals.byCategories = Object.keys(byCategories).reduce((acc, key) => {
      acc[key] = {
        id: key,
        materials: round(byCategories[key].materials, 2),
        labor: round(byCategories[key].labor, 2)
      };
      return acc;
    }, {});

    state.totals.grand = {
      materials: materialsTotal,
      labor: laborTotal,
      tools: state.settings.includeTools ? toolsTotal : 0,
      reserveMaterials: round(reserveMaterials, 2),
      unexpected: round(unexpected, 2),
      total: round(total, 2),
      pricePerSqm: round(pricePerSqm, 2)
    };
  }

  function getTotalFloorArea(state) {
    return round(
      state.rooms.reduce((sum, r) => sum + (r.geometry?.floorArea || 0), 0),
      2
    );
  }

  function round(value, decimals) {
    const factor = Math.pow(10, decimals);
    return Math.round((value + Number.EPSILON) * factor) / factor;
  }

  return {
    calculateRoomGeometry,
    calculateAllRooms,
    calculateMaterialsForRoomAndCategory,
    calculateTotals,
    getTotalFloorArea
  };
})();
