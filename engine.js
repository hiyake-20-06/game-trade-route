/* Lõi công thức & tính toán thuần (không đụng DOM). */
(function (root) {
  'use strict';
  const DATA = (typeof module !== 'undefined' && module.exports) ? require('./data.js') : root.GAME_DATA;

  const C = {};
  DATA.commodities.forEach(c => { C[c.id] = c; });
  const R = {};
  DATA.regions.forEach(r => { R[r.id] = r; });
  const V = {};
  DATA.vehicles.forEach(v => { V[v.id] = v; });
  const D = {};
  DATA.dishes.forEach(d => { D[d.id] = d; });

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const round2 = v => Math.round(v * 100) / 100;
  const round1 = v => Math.round(v * 10) / 10;
  const randRange = (rng, lo, hi) => lo + rng() * (hi - lo);
  const randInt = (rng, lo, hi) => Math.floor(randRange(rng, lo, hi + 1));
  const pickWeighted = (rng, items, weightOf) => {
    let total = 0;
    for (const it of items) total += Math.max(0, weightOf(it));
    let roll = rng() * total;
    for (const it of items) {
      roll -= Math.max(0, weightOf(it));
      if (roll <= 0) return it;
    }
    return items[items.length - 1];
  };
  const shuffle = (rng, arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  /* ===== Định dạng ===== */
  const nf = new Intl.NumberFormat('vi-VN');
  const fmt = {
    int(n) { return nf.format(Math.round(n)); },
    money(amount) {
      let n = Math.round(amount || 0);
      if (n === 0) return '0 tiền';
      const neg = n < 0; n = Math.abs(n);
      const van = Math.floor(n / 10000); n %= 10000;
      const quan = Math.floor(n / 1000); n %= 1000;
      const mach = Math.floor(n / 100); n %= 100;
      const parts = [];
      if (van) parts.push(van + ' vạn');
      if (quan) parts.push(quan + ' quan');
      if (mach) parts.push(mach + ' mạch');
      if (n) parts.push(n + ' tiền');
      return (neg ? '-' : '') + parts.join(' ');
    },
    moneyShort(amount) {
      const n = Math.round(amount || 0);
      if (Math.abs(n) >= 10000) return (n / 10000).toFixed(2).replace('.', ',') + ' vạn';
      if (Math.abs(n) >= 1000) return (n / 1000).toFixed(2).replace(/\.?0+$/, '').replace('.', ',') + ' quan';
      return nf.format(n) + ' tiền';
    },
    qty(q) {
      const v = round2(q || 0);
      return nf.format(v);
    },
    pct(x, digits) { const d = digits == null ? 1 : digits; return (x * 100).toFixed(d) + '%'; },
  };

  /* ===== Thời gian ===== */
  function getSeasonIndex(day) { return Math.floor((day - 1) / DATA.daysPerSeason) % DATA.seasons.length; }
  function getSeason(day) { return DATA.seasons[getSeasonIndex(day)]; }
  function getSeasonId(day) { return getSeason(day).id; }
  function getSeasonDay(day) { return ((day - 1) % DATA.daysPerSeason) + 1; }
  function getYear(day) { return Math.floor((day - 1) / (DATA.daysPerSeason * DATA.seasons.length)) + 1; }
  function pathInfo(id) { return (DATA.paths || []).find(p => p.id === id) || null; }
  function isBigMarketDay(day) {
    const m = DATA.market || {};
    return !!(m.bigDayEvery > 0 && day % m.bigDayEvery === 0);
  }

  /* ===== Tra cứu ===== */
  function commodity(id) { return C[id]; }
  function region(id) { return R[id]; }
  function vehicle(id) { return V[id]; }
  function dish(id) { return D[id]; }
  function restaurantLevel(state) {
    const lv = state.restaurant.level || 1;
    return DATA.restaurant.levels.find(l => l.level === lv) || DATA.restaurant.levels[0];
  }
  function seasonFactor(commodityId, seasonId) {
    const c = C[commodityId];
    if (!c) return 1;
    return (c.seasons && c.seasons[seasonId]) || 1;
  }

  /* ===== 9. Giá bán ===== */
  function qualityFactor(q) { return 0.85 + clamp(q, 0, 100) / 100 * 0.4; }
  function sellerRepFactor(rep) { return 0.95 + clamp(rep, 0, 100) / 100 * 0.2; }
  function relationshipFactor(rel) { return 0.9 + clamp((rel + 100) / 200, 0, 1) * 0.2; }
  function merchantRepFactor(rep) { return 1.10 - clamp(rep, 0, 100) / 1000; }
  function merchantSellFactor(rep) {
    const pf = DATA.priceFactors.merchantRepSell;
    return pf.min + clamp(rep, 0, 100) / 100 * pf.span;
  }
  function marketIndex(state, regionId, commodityId) {
    return (state.market && state.market[regionId] && state.market[regionId][commodityId]) || 1;
  }
  function eventPriceMod(state, commodityId) {
    const e = state.todayEvent;
    return (e && e.priceMods && e.priceMods[commodityId]) || 1;
  }
  function sellPrice(state, regionId, commodityId, quality) {
    const c = C[commodityId], r = R[regionId];
    if (!c || !r) return 0;
    const raw = c.baseSell * marketIndex(state, regionId, commodityId) * r.priceFactor *
      seasonFactor(commodityId, getSeasonId(state.day)) * qualityFactor(quality) *
      merchantSellFactor(state.reputation.merchant) * eventPriceMod(state, commodityId);
    return Math.max(1, Math.round(raw));
  }
  function sellQuote(state, { commodityId, qty, quality, regionId }) {
    const r = R[regionId];
    const unitPrice = sellPrice(state, regionId, commodityId, quality);
    const gross = Math.round(qty * unitPrice);
    const tax = Math.round(gross * r.taxRate);
    return { unitPrice, gross, tax, net: gross - tax, taxRate: r.taxRate };
  }

  /* ===== 5. Giá thu mua ===== */
  function buyUnitPrice(state, { commodityId, quality, sellerRep, relationship, scarcity }) {
    const c = C[commodityId];
    const raw = c.baseBuy * seasonFactor(commodityId, getSeasonId(state.day)) *
      clamp(scarcity == null ? 1 : scarcity, 0.7, 1.6) * qualityFactor(quality) *
      sellerRepFactor(sellerRep) * relationshipFactor(relationship) *
      merchantRepFactor(state.reputation.merchant);
    return Math.max(1, Math.round(raw));
  }

  /* ===== 4. Tồn kho ===== */
  function warehouseUsed(state) {
    let used = 0;
    for (const id in state.inventory) {
      const c = C[id];
      if (!c) continue;
      for (const lot of state.inventory[id]) used += lot.qty * c.weight;
    }
    return round2(used);
  }
  function warehouseFree(state) { return round2(state.warehouse.capacity - warehouseUsed(state)); }
  function addLot(state, commodityId, lot) {
    if (!state.inventory[commodityId]) state.inventory[commodityId] = [];
    if (lot.qty > 1e-9) state.inventory[commodityId].push({
      qty: lot.qty, totalCost: Math.round(lot.totalCost), quality: lot.quality,
      freshness: lot.freshness, boughtDay: lot.boughtDay,
    });
  }
  function inventoryStats(state, commodityId) {
    const lots = (state.inventory && state.inventory[commodityId]) || [];
    let qty = 0, value = 0, qSum = 0, fSum = 0;
    for (const lot of lots) {
      qty += lot.qty; value += lot.totalCost; qSum += lot.qty * lot.quality; fSum += lot.qty * lot.freshness;
    }
    return {
      qty: round2(qty), value: Math.round(value), avgCost: qty > 1e-9 ? value / qty : 0,
      avgQuality: qty > 1e-9 ? qSum / qty : 60, avgFreshness: qty > 1e-9 ? fSum / qty : 0,
      lots: lots.length,
    };
  }
  function freshnessOf(state, commodityId) {
    const st = inventoryStats(state, commodityId);
    return st.qty > 1e-9 ? st.avgFreshness : 75;
  }
  /* Lấy hàng khỏi kho theo FIFO; trả về các phần đã lấy kèm giá vốn chính xác. */
  function takeLots(state, commodityId, qtyWanted) {
    const lots = state.inventory[commodityId] || [];
    let remaining = qtyWanted;
    const chunks = [];
    let totalCost = 0, totalQty = 0;
    while (remaining > 1e-9 && lots.length) {
      const lot = lots[0];
      const take = Math.min(lot.qty, remaining);
      let cost;
      if (take >= lot.qty - 1e-9) cost = lot.totalCost;
      else cost = clamp(Math.round(lot.totalCost * take / lot.qty), 0, lot.totalCost);
      lot.qty -= take; lot.totalCost -= cost;
      if (lot.qty <= 1e-9) lots.shift();
      chunks.push({ qty: take, cost, quality: lot.quality, freshness: lot.freshness });
      totalCost += cost; totalQty += take; remaining -= take;
    }
    return { chunks, qty: totalQty, cost: totalCost };
  }
  /* Thêm hàng có kiểm tra sức chứa; phần tràn trả về trong overflow. */
  function addLotWithCapacity(state, commodityId, lot) {
    const c = C[commodityId];
    const free = Math.max(0, state.warehouse.capacity - warehouseUsed(state));
    const maxQty = free / c.weight;
    if (lot.qty <= maxQty + 1e-9) {
      addLot(state, commodityId, lot);
      return { added: lot.qty, overflow: null };
    }
    const addQty = Math.floor(maxQty * 100) / 100;
    const keepCost = lot.qty > 0 ? Math.round(lot.totalCost * addQty / lot.qty) : 0;
    if (addQty > 1e-9) addLot(state, commodityId, Object.assign({}, lot, { qty: addQty, totalCost: keepCost }));
    const ofQty = round2(lot.qty - addQty);
    const ofCost = lot.totalCost - keepCost;
    return { added: addQty, overflow: ofQty > 1e-9 ? Object.assign({}, lot, { qty: ofQty, totalCost: ofCost }) : null };
  }
  function dailySpoilageRate(state, commodityId) {
    const c = C[commodityId];
    const cond = state.warehouse.condition;
    const conditionFactor = 1 + (100 - cond) / 100 * 0.8;
    return c.spoilageRate * conditionFactor;
  }
  function warehouseDailyFee(state) {
    const w = DATA.warehouse;
    const extra = Math.max(0, state.warehouse.capacity - w.baseCapacity);
    return w.baseDailyFee + Math.floor(extra / 200) * 8;
  }

  /* ===== 5. Người bán & cơ hội thu mua ===== */
  function generateOffers(state, rng) {
    const ev = state.todayEvent;
    const seasonId = getSeasonId(state.day);
    const market = DATA.market || {};
    const big = isBigMarketDay(state.day);
    const extra = big ? (market.bigExtraOffers || 0) : 0;
    const count = clamp(DATA.offers.countBase + extra + (rng() < 0.35 ? 1 : 0) - (rng() < 0.22 ? 1 : 0), DATA.offers.countMin + extra, 6 + extra);
    const usedNames = new Set();
    const offers = [];
    for (let i = 0; i < count; i++) {
      let weights = Object.assign({}, DATA.offers.commodityWeights);
      // mùa vụ: thu hoạch nhiều lương thực, đông khan rau
      if (seasonId === 'thu') { weights.gao *= 1.35; weights.ke *= 1.25; weights.lua_mi *= 1.25; }
      if (seasonId === 'dong') { weights.rau_cu *= 0.65; weights.ca *= 0.8; weights.thit *= 0.85; }
      if (seasonId === 'ha') { weights.rau_cu *= 1.25; weights.ca *= 1.2; weights.muoi *= 0.85; }
      if (seasonId === 'xuan') { weights.rau_cu *= 1.1; }
      if (ev && ev.supplyMods) for (const k in ev.supplyMods) if (weights[k]) weights[k] *= ev.supplyMods[k];
      const cid = pickWeighted(rng, Object.keys(weights), id => weights[id]);
      const typeObj = pickWeighted(rng, DATA.offers.types, t => t.weight);
      let name;
      for (let tries = 0; tries < 8; tries++) {
        name = DATA.sellerPrefixes[Math.floor(rng() * DATA.sellerPrefixes.length)] + ' ' +
          DATA.sellerGivenNames[Math.floor(rng() * DATA.sellerGivenNames.length)];
        if (!usedNames.has(name)) break;
      }
      usedNames.add(name);
      const range = DATA.offers.quantityRanges[cid] || [20, 80];
      const supplyMult = (ev && ev.supplyMods && ev.supplyMods[cid]) || 1;
      const quantity = Math.max(8, Math.round(randRange(rng, range[0], range[1]) * (0.8 + rng() * 0.45) * (0.6 + 0.4 * supplyMult) / (typeObj.id === 'trang_trai' ? 1.15 : 1) * (big ? (market.bigQtyMult || 1) : 1)));
      const quality = clamp(Math.round(62 + (rng() - 0.5) * 44 + (typeObj.id === 'trang_trai' ? 6 : 0)), 28, 96);
      const freshness = clamp(Math.round(68 + rng() * 30 + (quality - 60) * 0.25), 45, 100);
      const reputation = clamp(Math.round(42 + rng() * 46 + (typeObj.id === 'thuong_nhan' ? 8 : 0)), 25, 95);
      const relationship = clamp(Math.round((state.reputation.farmers - 50) * 0.2 + rng() * 18 - 3), -100, 100) || 0;
      const avgIdx = R[state.homeRegion] ? marketIndex(state, state.homeRegion, cid) : 1;
      const scarcity = clamp(0.95 + (avgIdx - 1) * 0.6 + (rng() - 0.5) * 0.14, 0.88, 1.3);
      let price = buyUnitPrice(state, { commodityId: cid, quality, sellerRep: reputation, relationship, scarcity });
      if (big) price = Math.max(1, Math.round(price * (market.bigPriceMult || 1)));
      const dd = market.deliveryDays || [1, 2];
      const deliveryDays = big && market.bigDeliveryDays ? market.bigDeliveryDays : (rng() < 0.55 ? dd[0] : dd[dd.length - 1]);
      const locs = DATA.offers.locations[cid] || ['Chợ'];
      offers.push({
        id: 'of' + state.day + '_' + i, name, type: typeObj.id, typeName: typeObj.name,
        location: locs[Math.floor(rng() * locs.length)],
        commodityId: cid, quantity, price, quality, freshness, reputation, relationship,
        scarcity: round2(scarcity), canBargain: rng() < 0.68, canContract: reputation >= 58 && rng() < 0.85,
        deliveryDays, bigMarket: big, haggled: false, bought: 0,
      });
    }
    return offers;
  }

  function bargainChance(state, offer, discount) {
    return clamp(0.58 + offer.relationship / 400 + (offer.reputation - 50) / 300 - discount * 3.4 + (state.reputation.merchant - 50) / 500, 0.05, 0.92);
  }

  function purchaseQuote(state, offer, modeId, qty) {
    const mode = DATA.offers.modes.find(m => m.id === modeId);
    if (!mode) return { ok: false, error: 'Không tìm thấy hình thức thu mua.' };
    if (!offer || offer.quantity <= 0) return { ok: false, error: 'Người bán đã hết hàng.' };
    if (modeId === 'contract' && state.reputation.merchant < (mode.requiresRep || 0)) {
      return { ok: false, error: 'Cần uy tín thương nhân ≥ ' + mode.requiresRep + ' để ký hợp đồng dài hạn.' };
    }
    qty = Math.floor(qty || 0);
    let minQty = mode.minQty || 1;
    if (mode.minFrac) minQty = Math.max(minQty, Math.ceil(offer.quantity * mode.minFrac));
    if (qty < minQty) return { ok: false, error: 'Số lượng tối thiểu cho hình thức này là ' + minQty + '.' };
    if (qty > offer.quantity) return { ok: false, error: 'Người bán chỉ còn ' + offer.quantity + ' đơn vị.' };
    const unitPrice = Math.max(1, Math.round(offer.price * mode.priceMult));
    const total = unitPrice * qty;
    let dueNow = Math.round(total * (mode.advance || 0));
    if ((mode.advance || 0) >= 1) dueNow = total;
    const dueLater = total - dueNow;
    const c = C[offer.commodityId];
    const freeWeight = warehouseFree(state);
    const weight = qty * c.weight;
    const capacityOk = weight <= freeWeight + 1e-9;
    // Thời gian thương nhân giao hàng về kho: mua ngay / số lượng lớn theo lịch của người bán (1–2 ngày)
    const deliveryDays = (mode.delayDays || 0) > 0 ? mode.delayDays : (offer.deliveryDays || (DATA.market && DATA.market.deliveryDays ? DATA.market.deliveryDays[0] : 1));
    // Lịch giao hàng dự kiến
    const schedule = [];
    if (mode.installments) {
      const parts = splitEven(qty, mode.installments);
      parts.forEach((part, i) => {
        schedule.push({
          qty: part, unitPrice, amount: part * unitPrice,
          dueDay: state.day + (mode.delayDays || 0) + i * (mode.gapDays || 0),
        });
      });
    } else if ((mode.delayDays || 0) > 0) {
      schedule.push({ qty, unitPrice, amount: total, dueDay: state.day + deliveryDays });
    } else {
      schedule.push({ qty, unitPrice, amount: total, dueDay: state.day + deliveryDays });
    }
    return {
      ok: true, mode, modeId, qty, unitPrice, total, dueNow, dueLater, capacityOk, weight,
      freeWeight, schedule, advance: mode.advance || 0,
      risk: mode.risk || 0, installments: mode.installments || 0,
      deliveryDays, arriveDay: schedule[0].dueDay,
    };
  }
  function splitEven(total, parts) {
    const out = [];
    const base = Math.floor(total / parts);
    let rem = total - base * parts;
    for (let i = 0; i < parts; i++) {
      const v = base + (rem > 0 ? 1 : 0); if (rem > 0) rem--;
      out.push(v);
    }
    return out;
  }

  /* ===== 8. Vận chuyển ===== */
  function transportQuote(state, params, rng) {
    const c = C[params.commodityId], r = R[params.regionId], v = V[params.vehicleId];
    if (!c || !r || !v) return { ok: false, error: 'Thiếu thông tin vận chuyển.' };
    if (r.id === state.homeRegion) return { ok: false, error: 'Hãy chọn khu vực khác Huyện thành để giao hàng.' };
    const qty = round2(params.qty || 0);
    if (!(qty > 0)) return { ok: false, error: 'Số lượng phải lớn hơn 0.' };
    const stats = inventoryStats(state, params.commodityId);
    if (qty > stats.qty + 1e-9) return { ok: false, error: 'Trong kho chỉ còn ' + fmt.qty(stats.qty) + ' ' + c.unit + '.' };
    const guards = clamp(Math.floor(params.guards || 0), 0, DATA.trade.maxGuards);
    const weight = round2(qty * c.weight);
    const effCap = v.capacity * v.terrainMod * r.terrain;
    const vehicleCount = Math.max(1, Math.ceil(weight / effCap - 1e-9));
    const days = Math.max(1, Math.ceil(r.days / v.speed - 1e-9));
    const workers = Math.max(1, Math.ceil(weight / DATA.trade.workerCapacity - 1e-9));
    const wage = workers * DATA.trade.workerWage * days;
    const vehicleCost = vehicleCount * v.dailyCost * days;
    const food = (workers + guards) * DATA.trade.foodPerPersonDay * days;
    const guardCost = guards * DATA.trade.guardWage * days;
    const roadFee = DATA.trade.roadFee;
    const permitFee = DATA.trade.permitFee;
    const portFee = v.portFee || 0;
    const totalCost = wage + vehicleCost + food + guardCost + roadFee + permitFee + portFee;
    const ev = state.todayEvent || {};
    const theftRisk = clamp((r.risk + (ev.riskMod || 0)) * v.riskMod + 0.015 - guards * DATA.trade.guardEffect, DATA.trade.minTheftRisk, 0.4);
    const theftExpected = qty * theftRisk * DATA.trade.theftAverage;
    const weather = ev.weather || 1;
    const safety = 1 - 0.5 * (guards / DATA.trade.maxGuards) * 0.4; // hộ tống giảm nhẹ thất thoát dọc đường
    const spoilageExpected = qty * c.spoilageRate * days * weather * (1 + r.risk * 0.5) * safety;
    const expectedRemaining = Math.max(0, qty - theftExpected - spoilageExpected);
    const quality = stats.avgQuality;
    const unitPrice = sellPrice(state, r.id, c.id, quality);
    const expectedGross = Math.round(expectedRemaining * unitPrice);
    const expectedTax = Math.round(expectedGross * r.taxRate);
    const goodsCost = Math.round(qty * stats.avgCost);
    const expectedProfit = expectedGross - expectedTax - totalCost - goodsCost;
    const capital = goodsCost + totalCost;
    return {
      ok: true, commodityId: c.id, regionId: r.id, vehicleId: v.id, qty, guards, weight,
      effCap: round2(effCap), vehicleCount, workers, days, wage, vehicleCost, food, guardCost,
      roadFee, permitFee, portFee, totalCost, theftRisk, theftExpected: round2(theftExpected),
      spoilageExpected: round2(spoilageExpected), weather, expectedRemaining: round2(expectedRemaining),
      quality: round1(quality), unitPrice, expectedGross, expectedTax, expectedNet: expectedGross - expectedTax,
      goodsCost, expectedProfit, margin: capital > 0 ? expectedProfit / capital * 100 : 0,
      remainingAfter: round2(stats.qty - qty),
      riskLabel: theftRisk < 0.04 ? 'Thấp' : theftRisk < 0.085 ? 'Trung bình' : 'Cao',
    };
  }

  /* ===== 11. Chất lượng món ăn ===== */
  function avgChefSkill(state) {
    const chefs = state.restaurant.chefs || [];
    if (!chefs.length) return 15;
    return chefs.reduce((s, c) => s + c.skill, 0) / chefs.length;
  }
  function avgServerSkill(state) {
    const servers = state.restaurant.servers || [];
    if (!servers.length) return 20;
    return servers.reduce((s, c) => s + c.skill, 0) / servers.length;
  }
  function dishScoreBreakdown(state, dishOrId) {
    const d = typeof dishOrId === 'string' ? D[dishOrId] : dishOrId;
    const r = state.restaurant;
    const lv = restaurantLevel(state);
    const w = DATA.dishWeights;
    // độ tươi nguyên liệu: trung bình gia quyền theo khối lượng nguyên liệu
    let fSum = 0, qSum = 0;
    for (const id in d.ingredients) {
      const q = d.ingredients[id];
      fSum += freshnessOf(state, id) * q; qSum += q;
    }
    const freshness = qSum > 0 ? clamp(fSum / qSum, 0, 100) : 70;
    const chefSkill = clamp(avgChefSkill(state), 0, 100);
    const kitchen = lv.kitchenBonus || 0;
    const doneness = clamp(chefSkill * 0.85 + 15 + kitchen, 0, 100);
    const heat = clamp(d.recipeScore + (chefSkill - 50) * 0.3, 0, 100);
    const seasoning = clamp(d.recipeScore + (chefSkill - 50) * 0.2, 20, 100);
    const recipe = d.recipeScore;
    const presentation = clamp(45 + chefSkill * 0.35 + kitchen + (r.level - 1) * 2, 0, 100);
    const hygiene = clamp(r.cleanliness, 0, 100);
    const parts = {
      freshness: { value: round1(freshness), weight: w.freshness },
      chefSkill: { value: round1(chefSkill), weight: w.chefSkill },
      doneness: { value: round1(doneness), weight: w.doneness },
      heat: { value: round1(heat), weight: w.heat },
      seasoning: { value: round1(seasoning), weight: w.seasoning },
      recipe: { value: recipe, weight: w.recipe },
      presentation: { value: round1(presentation), weight: w.presentation },
      hygiene: { value: round1(hygiene), weight: w.hygiene },
    };
    const score = freshness * w.freshness + chefSkill * w.chefSkill + doneness * w.doneness + heat * w.heat +
      seasoning * w.seasoning + recipe * w.recipe + presentation * w.presentation + hygiene * w.hygiene;
    return { score: round1(score), parts };
  }
  function dishScore(state, dishOrId) { return dishScoreBreakdown(state, dishOrId).score; }

  function maxServingsOfDish(state, dishOrId) {
    const d = typeof dishOrId === 'string' ? D[dishOrId] : dishOrId;
    let max = Infinity;
    for (const id in d.ingredients) {
      const st = inventoryStats(state, id);
      max = Math.min(max, Math.floor(st.qty / d.ingredients[id] + 1e-9));
    }
    return max === Infinity ? 0 : max;
  }
  function dishIngredientCost(state, dishOrId) {
    const d = typeof dishOrId === 'string' ? D[dishOrId] : dishOrId;
    let cost = 0;
    for (const id in d.ingredients) {
      const st = inventoryStats(state, id);
      const price = st.qty > 1e-9 ? st.avgCost : C[id].baseBuy;
      cost += d.ingredients[id] * price;
    }
    return cost;
  }
  function dishCostEstimate(state, dishOrId, expectedCovers) {
    const d = typeof dishOrId === 'string' ? D[dishOrId] : dishOrId;
    const covers = Math.max(1, expectedCovers || 1);
    const ingr = dishIngredientCost(state, d);
    const chefWage = (state.restaurant.chefs || []).reduce((s, c) => s + c.wage, 0);
    const serverWage = (state.restaurant.servers || []).reduce((s, c) => s + c.wage, 0);
    // phân bổ tiền công đầu bếp & phục vụ, nhiên liệu, hao hụt 2%
    const laborAlloc = (chefWage + serverWage) / covers;
    const fuel = DATA.dishFuelPerServing;
    const waste = ingr * 0.02;
    return { ingr: round1(ingr), laborAlloc: round1(laborAlloc), fuel, waste: round1(waste), total: round1(ingr + laborAlloc + fuel + waste) };
  }

  function repFactorFromTable(rep) {
    const table = DATA.restaurant.repFactors;
    let f = table[0][1];
    for (const [threshold, val] of table) if (rep >= threshold) f = val;
    return f;
  }

  function menuSummary(state) {
    const r = state.restaurant;
    const home = R[state.homeRegion];
    const items = [];
    let scoreSum = 0, ratioSum = 0, priceSum = 0;
    for (const id in r.menu) {
      const m = r.menu[id]; const d = D[id];
      if (!d) continue;
      const score = dishScore(state, d);
      const refPrice = d.basePrice * home.priceFactor;
      const priceRatio = m.price / refPrice;
      const item = {
        dish: d, price: m.price, enabled: !!m.enabled, locked: (r.level || 1) < d.level,
        score, refPrice, priceRatio, maxServings: maxServingsOfDish(state, d),
        ingredientCost: round1(dishIngredientCost(state, d)),
      };
      items.push(item);
      if (m.enabled && !item.locked) { scoreSum += score; ratioSum += priceRatio; priceSum += m.price; }
    }
    const enabled = items.filter(i => i.enabled && !i.locked);
    const avg = enabled.length ? {
      avgScore: round1(scoreSum / enabled.length),
      avgPriceRatio: ratioSum / enabled.length,
      avgPrice: priceSum / enabled.length,
    } : { avgScore: 0, avgPriceRatio: 1, avgPrice: 0 };
    return { items, enabled, ...avg };
  }

  /* ===== Tuyến phụ: Hồ thương, thương hội, áp lực & thành tựu ===== */
  function isHoDay(day) {
    const h = DATA.ho || {};
    const every = h.everyDays || 3;
    const d = Math.floor(day || 1) - 1 - (h.dayOffset || 0);
    return ((d % every) + every) % every === 0;
  }
  function nextHoDay(day) {
    let d = Math.max(1, Math.floor(day || 1));
    for (let i = 0; i < 400; i++, d++) if (isHoDay(d)) return d;
    return d;
  }
  function borderRisk(state) {
    const h = DATA.ho || {};
    const rep = state.reputation && state.reputation.ho || 0;
    const base = (h.riskBase != null ? h.riskBase : 0.12) - rep * (h.riskPerRep || 0);
    const ev = state.todayEvent || {};
    const raw = base + (ev.riskMod || 0) * 0.5;
    return Math.round(clamp(raw, h.minRisk || 0.03, h.maxRisk || 0.12) * 10000) / 10000;
  }
  function hoQuote(state, offer, qty) {
    if (!offer) return { ok: false, error: 'Không tìm thấy lời chào hàng của Hồ thương.' };
    const c = C[offer.commodityId];
    if (!c) return { ok: false, error: 'Mặt hàng không hợp lệ.' };
    qty = Number(qty);
    if (!(qty > 0)) return { ok: false, error: 'Số lượng phải lớn hơn 0.' };
    if (qty > offer.quantity + 1e-9) return { ok: false, error: 'Hồ thương chỉ còn ' + fmt.qty(offer.quantity) + ' ' + c.unit + '.' };
    const unitPrice = offer.price;
    const total = Math.round(unitPrice * qty);
    const h = DATA.ho || {};
    return {
      ok: true, offerId: offer.id, commodityId: c.id, name: c.name, unit: c.unit, qty: round2(qty),
      unitPrice, total, risk: borderRisk(state), deliveryDays: h.deliveryDays || 1,
      arriveDay: state.day + (h.deliveryDays || 1),
    };
  }
  function tangBuyPrice(state, commodityId) {
    const c = C[commodityId];
    if (!c) return 0;
    const h = DATA.ho || {};
    return Math.max(1, Math.round(c.baseBuy * (h.tangPriceMult || 1)));
  }
  function tangQuote(state, commodityId, qty) {
    const c = C[commodityId];
    if (!c || !(DATA.tangExports || []).includes(commodityId)) return { ok: false, error: 'Mặt hàng này không thuộc quầy hàng Đường.' };
    qty = Number(qty);
    if (!(qty > 0)) return { ok: false, error: 'Số lượng phải lớn hơn 0.' };
    const unitPrice = tangBuyPrice(state, commodityId);
    return {
      ok: true, commodityId, name: c.name, unit: c.unit, qty: round2(qty), unitPrice, total: Math.round(unitPrice * qty),
      arriveDay: state.day + ((DATA.ho && DATA.ho.deliveryDays) || 1), risk: 0,
    };
  }
  function hoBarterQuote(state, offer, qty) {
    const q = hoQuote(state, offer, qty);
    if (!q.ok) return q;
    const h = DATA.ho || {};
    const ratio = h.barterRatio || 0.86;
    const needValue = q.total * ratio;
    let best = null;
    for (const cid of (DATA.tangExports || [])) {
      const c = C[cid];
      if (!c) continue;
      const unitPrice = tangBuyPrice(state, cid);
      const qtyNeeded = Math.max(1, Math.ceil(needValue / unitPrice - 1e-9));
      const available = inventoryStats(state, cid).qty;
      const shortage = Math.max(0, round2(qtyNeeded - available));
      const candidate = { commodityId: cid, name: c.name, han: c.han, unit: c.unit, unitPrice, qtyNeeded, available, shortage, enough: shortage <= 1e-9 };
      if (!best) { best = candidate; continue; }
      const scoreA = candidate.shortage > 0 ? 1 : 0, scoreB = best.shortage > 0 ? 1 : 0;
      if (scoreA < scoreB || (scoreA === scoreB && (candidate.shortage < best.shortage - 1e-9 || (Math.abs(candidate.shortage - best.shortage) <= 1e-9 && candidate.qtyNeeded * candidate.unitPrice < best.qtyNeeded * best.unitPrice)))) best = candidate;
    }
    return Object.assign({}, q, {
      barter: true, export: best, exportId: best.commodityId,
      barterValue: Math.round(needValue), barterRatio: ratio,
    });
  }
  function generateHoOffers(state, rng) {
    if (!isHoDay(state.day)) return [];
    const h = DATA.ho || {};
    const rep = state.reputation && state.reputation.ho || 0;
    const eligible = (DATA.westernCommodities || DATA.sideCommodities || []).map(id => C[id]).filter(c => c && (c.minHoRep || 0) <= rep + 1e-9);
    const used = new Set();
    let count = (h.offerCountBase || 5) + (rng() < 0.3 ? 1 : 0) - (rng() < 0.3 ? 1 : 0);
    count = clamp(count, h.offerCountMin || 4, h.offerCountMax || 6);
    count = Math.min(count, eligible.length);
    const offers = [];
    for (let i = 0; i < count; i++) {
      let c = null;
      for (let t = 0; t < 12; t++) {
        const cand = eligible[Math.floor(rng() * eligible.length)];
        if (cand && !used.has(cand.id)) { c = cand; break; }
      }
      if (!c) c = eligible.find(x => !used.has(x.id));
      if (!c) continue;
      used.add(c.id);
      const priceFactor = (h.priceBase || 1.06) - rep * (h.priceRepSlope || 0.0012);
      const noise = 1 + (rng() - 0.5) * 2 * (h.priceNoise || 0.08);
      const price = Math.max(1, Math.round(c.baseBuy * priceFactor * noise));
      const range = (h.qtyRanges && h.qtyRanges[c.id]) || [8, 24];
      const quantity = Math.max(1, Math.round(randRange(rng, range[0], range[1]) * (0.88 + rng() * 0.24)));
      const quality = clamp(Math.round(randRange(rng, h.qualityMin || 56, h.qualityMax || 76) + (rng() - 0.5) * 8), 30, 98);
      const freshness = clamp(Math.round(randRange(rng, h.freshnessMin || 88, h.freshnessMax || 97)), 50, 100);
      const sellerName = (h.sellerPrefixes || ['Thương nhân Hồ'])[Math.floor(rng() * (h.sellerPrefixes || ['Thương nhân Hồ']).length)] + ' ' +
        (h.sellerGivenNames || ['A Sử'])[Math.floor(rng() * (h.sellerGivenNames || ['A Sử']).length)];
      offers.push({
        id: 'ho' + state.day + '_' + i, name: sellerName, commodityId: c.id,
        quantity, price, quality, freshness, minHoRep: c.minHoRep || 0, repReq: c.minHoRep || 0,
        haggled: false, bought: 0,
      });
    }
    return offers;
  }
  function guildPrice(state, buyer, quality) {
    if (typeof buyer === 'string') buyer = (state.guildBuyers || []).find(b => b.id === buyer);
    if (!buyer) return 0;
    const c = C[buyer.commodityId];
    if (!c) return 0;
    const rep = state.reputation && state.reputation.ho || 0;
    const raw = c.baseSell * buyer.priceFactor * (1 + (clamp(quality, 0, 100) - 60) * 0.003) *
      (0.94 + clamp(rep, 0, 100) / 100 * 0.10);
    return Math.max(1, Math.round(raw));
  }
  function peekLots(state, commodityId, qtyWanted) {
    const lots = state.inventory && state.inventory[commodityId] || [];
    let remaining = qtyWanted, qSum = 0, totalQty = 0, totalCost = 0;
    for (const lot of lots) {
      if (remaining <= 1e-9) break;
      const take = Math.min(lot.qty, remaining);
      const cost = take >= lot.qty - 1e-9 ? lot.totalCost : clamp(Math.round(lot.totalCost * take / lot.qty), 0, lot.totalCost);
      qSum += take * lot.quality;
      totalQty += take; totalCost += cost; remaining -= take;
    }
    return {
      qty: round2(totalQty), cost: totalCost,
      avgQuality: totalQty > 1e-9 ? qSum / totalQty : 60,
      avgCost: totalQty > 1e-9 ? totalCost / totalQty : 0,
      short: remaining > 1e-9 ? round2(remaining) : 0,
    };
  }
  function guildQuote(state, buyerOrId, qty) {
    const buyer = typeof buyerOrId === 'string' ? (state.guildBuyers || []).find(b => b.id === buyerOrId) : buyerOrId;
    if (!buyer) return { ok: false, error: 'Không tìm thấy thương hội thu mua.' };
    const c = C[buyer.commodityId];
    if (!c) return { ok: false, error: 'Mặt hàng không hợp lệ.' };
    const remaining = Math.max(0, round2(buyer.quantity - (buyer.sold || 0)));
    qty = Number(qty);
    if (!(qty > 0)) return { ok: false, error: 'Số lượng phải lớn hơn 0.' };
    if (qty > remaining + 1e-9) return { ok: false, error: 'Thương hội chỉ còn nhận ' + fmt.qty(remaining) + ' ' + c.unit + '.' };
    const stats = inventoryStats(state, buyer.commodityId);
    if (qty > stats.qty + 1e-9) return { ok: false, error: 'Trong kho chỉ còn ' + fmt.qty(stats.qty) + ' ' + c.unit + '.' };
    const prev = peekLots(state, buyer.commodityId, qty);
    const quality = prev.avgQuality;
    const unitPrice = guildPrice(state, buyer, quality);
    const gross = Math.round(unitPrice * qty);
    const taxRate = buyer.taxRate || 0;
    const tax = Math.round(gross * taxRate);
    const net = gross - tax;
    const cogs = prev.cost;
    return {
      ok: true, buyerId: buyer.id, commodityId: buyer.commodityId, name: c.name, unit: c.unit,
      qty: round2(qty), unitPrice, quality: round1(quality), gross, taxRate, tax, net, cogs,
      profit: net - cogs, remaining: round2(remaining - qty),
    };
  }
  function generateGuildBuyers(state, rng) {
    const h = DATA.ho || {};
    const buyers = h.buyers || [];
    if (!buyers.length) return [];
    const rep = state.reputation && state.reputation.ho || 0;
    let eligible = (DATA.westernCommodities || DATA.sideCommodities || []).map(id => C[id]).filter(c => c && (c.minHoRep || 0) <= rep + 1e-9);
    if (!eligible.length) eligible = [C.len_da].filter(Boolean);
    const pool = buyers.slice();
    const chosen = [];
    const n = Math.min(h.buyerCount || 3, pool.length);
    while (chosen.length < n && pool.length) {
      const b = pickWeighted(rng, pool, x => x.weight || 1);
      pool.splice(pool.indexOf(b), 1);
      chosen.push(b);
    }
    return chosen.map((b, i) => {
      const c = eligible[Math.min(eligible.length - 1, Math.floor(rng() * eligible.length))];
      const r = R[b.regionId];
      const lo = h.buyerQtyMin || 8, hi = h.buyerQtyMax || 26;
      const quantity = Math.max(4, Math.round(randRange(rng, lo, hi) * (0.85 + rng() * 0.3)));
      return {
        id: 'gb' + state.day + '_' + i, archetypeId: b.id, name: b.name,
        regionId: b.regionId, regionName: r ? r.name : b.regionId,
        priceFactor: b.priceFactor, taxRate: b.taxRate,
        commodityId: c.id, quantity, sold: 0,
      };
    });
  }
  /* ===== Khế ước chi nhánh (v3.0) ===== */
  function branchSite(id) {
    return ((DATA.branches && DATA.branches.sites) || []).find(s => s.id === id) || null;
  }
  function branchType(id) {
    return ((DATA.branches && DATA.branches.types) || []).find(t => t.id === id) || null;
  }
  function branchDepositValue(state) {
    const covs = (state && state.branches && state.branches.covenants) || [];
    return Math.round(covs.reduce((s, c) => s + (c.active === false ? 0 : (c.depositHeld || 0)), 0));
  }
  function branchLocalPrice(state, siteOrId, commodityId) {
    const site = typeof siteOrId === 'string' ? branchSite(siteOrId) : siteOrId;
    const c = C[commodityId];
    if (!site || !c) return 0;
    const reg = R[site.regionId] || { priceFactor: 1 };
    return Math.max(1, Math.round(c.baseBuy * reg.priceFactor * (site.localBuyMult || 1)));
  }
  // Thực đơn áp cho chi nhánh: cùng món đang bật, nhưng so giá với mặt bằng khu vực chi nhánh.
  function branchMenu(state, siteOrId) {
    const site = typeof siteOrId === 'string' ? branchSite(siteOrId) : siteOrId;
    const r = state.restaurant;
    const reg = site && R[site.regionId] ? R[site.regionId] : R[state.homeRegion];
    const items = [];
    let appealSum = 0, priceWeighted = 0, scoreSum = 0, ratioSum = 0;
    for (const id in r.menu) {
      const m = r.menu[id], d = D[id];
      if (!m || !d || !m.enabled || (r.level || 1) < d.level) continue;
      const score = dishScore(state, d);
      const refPrice = d.basePrice * reg.priceFactor;
      const ratio = m.price / refPrice;
      const appeal = Math.max(0.01, Math.pow(score / 100, 2) / Math.pow(Math.max(0.2, ratio), 1.3));
      items.push({ id, dish: d, price: m.price, score, refPrice, ratio, appeal });
      appealSum += appeal; priceWeighted += appeal * m.price; scoreSum += score; ratioSum += ratio;
    }
    const count = items.length;
    return {
      items, count, appealSum: round2(appealSum),
      avgScore: count ? round1(scoreSum / count) : 0,
      avgRatio: count ? round2(ratioSum / count) : 1,
      avgTicket: count && appealSum > 0 ? Math.round(priceWeighted / appealSum) : 0,
      regionId: site ? site.regionId : state.homeRegion,
    };
  }
  function branchTerms(state, siteOrId, typeOrId) {
    const site = typeof siteOrId === 'object' && siteOrId ? siteOrId : branchSite(siteOrId);
    const type = typeof typeOrId === 'object' && typeOrId ? typeOrId : branchType(typeOrId);
    if (!site || !type) return null;
    const B = DATA.branches || {};
    const deposit = Math.round((site.depositBase || 0) * (type.depositMult || 0));
    const openingCost = Math.round((site.openingBase || 0) * (type.openingMult || 0));
    const operating = !!type.operating;
    const rent = operating ? Math.round((site.rentBase || 0) * (type.rentMult || 0)) : 0;
    const wages = operating ? Math.round((site.wageBase || 0) * (type.wageMult || 0)) : 0;
    const brandFeeBase = operating ? 0 : Math.round((site.brandFeeBase || 0) * (type.brandFeeMult || 0));
    const rep = state && state.restaurant ? (state.restaurant.reputation || 0) : 0;
    const brandFee = brandFeeBase > 0 ? Math.round(brandFeeBase * ((B.brandFeeRepBase != null ? B.brandFeeRepBase : 0.7) + clamp(rep, 0, 100) / 100 * (B.brandFeeRepSlope != null ? B.brandFeeRepSlope : 0.6))) : 0;
    return {
      site, type, operating, deposit, openingCost, upfront: deposit + openingCost,
      rent, wages, shareRate: type.revenueShare || 0, brandFeeBase, brandFee,
      lockInDays: type.lockInDays || 0, reqMenu: type.reqMenu || 0, reqScore: type.reqScore || 0,
      demandMult: operating ? (type.demandMult || 1) : 0,
      seats: (site.tables || 0) * DATA.restaurant.seatsPerTable,
    };
  }
  function branchStandard(state, siteOrId, typeOrId) {
    const site = typeof siteOrId === 'object' && siteOrId ? siteOrId : branchSite(siteOrId);
    const type = typeof typeOrId === 'object' && typeOrId ? typeOrId : branchType(typeOrId);
    const menu = branchMenu(state, site);
    const reqMenu = (type && type.reqMenu) || 0;
    const reqScore = (type && type.reqScore) || 0;
    const menuOk = menu.count >= reqMenu;
    const scoreOk = menu.count > 0 && menu.avgScore >= reqScore - 1e-9;
    return {
      menu, items: menu.items, count: menu.count, avgScore: menu.avgScore, avgTicket: menu.avgTicket, avgRatio: menu.avgRatio,
      reqMenu, reqScore, menuOk, scoreOk, passed: menuOk && scoreOk,
    };
  }
  function branchMaxActive(state) {
    const B = DATA.branches || {};
    const lv = (state && state.restaurant && state.restaurant.level) || 1;
    const map = (B.unlock && B.unlock.maxActiveByLevel) || {};
    return map[lv] || 0;
  }
  function branchGuestEstimate(state, siteOrId, typeOrId, menu) {
    const site = typeof siteOrId === 'object' && siteOrId ? siteOrId : branchSite(siteOrId);
    const type = typeof typeOrId === 'object' && typeOrId ? typeOrId : branchType(typeOrId);
    const m = menu || branchMenu(state, site);
    const reg = R[site.regionId] || R[state.homeRegion];
    const r = state.restaurant;
    const ev = state.todayEvent || {};
    const seats = (site.tables || 0) * DATA.restaurant.seatsPerTable;
    const base = reg.population * DATA.restaurant.customerBaseRate * (site.demandFactor || 1) * (ev.timeFactor || 1);
    const repF = repFactorFromTable(r.reputation || 0);
    const qualityF = m.count ? 0.8 + m.avgScore / 100 * 0.4 : 0.6;
    const priceF = clamp(1 - (m.avgRatio - 1) * 0.5, 0.5, 1.25);
    const wordF = 1 + Math.min(0.15, Math.max(0, r.wordOfMouth || 0) / 200);
    const pinfo = pressureInfo(state);
    const rivalF = pinfo.rivalGuestFactor || 1;
    const demandMult = type.operating ? (type.demandMult || 1) : 0;
    const potentialRaw = base * repF * qualityF * priceF * wordF * rivalF * demandMult;
    const potential = round1(potentialRaw);
    return {
      base: round1(base), repF, qualityF: round2(qualityF), priceF: round2(priceF), wordF: round2(wordF),
      rivalF, demandMult, potential, seats, guests: clamp(Math.round(potentialRaw), 0, seats), avgTicket: m.avgTicket,
    };
  }
  function branchEligibility(state, siteOrId, typeOrId) {
    const site = typeof siteOrId === 'object' && siteOrId ? siteOrId : branchSite(siteOrId);
    const type = typeof typeOrId === 'object' && typeOrId ? typeOrId : branchType(typeOrId);
    if (!site || !type) return { ok: false, error: 'Không tìm thấy địa điểm hoặc loại khế ước.', checks: [] };
    const B = DATA.branches || {};
    const term = branchTerms(state, site, type);
    const std = branchStandard(state, site, type);
    const pid = state.path === 'tavern' ? 'tavern' : state.path === 'side' ? 'side' : 'trade';
    const r = state.restaurant || {};
    const lv = r.level || 1;
    const rep = r.reputation || 0;
    const bstate = state.branches || {};
    const covs = bstate.covenants || [];
    const activeCount = covs.filter(c => c.active !== false).length;
    const maxActive = branchMaxActive(state);
    const activeAtSite = covs.some(c => c.active !== false && c.siteId === site.id);
    const cooldownUntil = (bstate.cooldowns && bstate.cooldowns[site.id]) || 0;
    const cooldownActive = state.day < cooldownUntil;
    const pathOk = pid === 'tavern';
    const pathLabel = pid === 'tavern' ? 'Chủ tửu lầu' : pid === 'side' ? 'Thương nhân người Hồ' : 'Thương nhân lương thực';
    const checks = [
      { id: 'path', label: 'Con đường Chủ tửu lầu', ok: pathOk, detail: 'Hiện tại: ' + pathLabel },
      { id: 'level', label: 'Tửu lầu cấp ' + (site.reqLevel || 1) + ' trở lên', ok: lv >= (site.reqLevel || 1), detail: 'Hiện tại: cấp ' + lv },
      { id: 'rep', label: 'Danh tiếng tửu lầu ≥ ' + (site.reqRep || 0), ok: rep >= (site.reqRep || 0) - 1e-9, detail: 'Hiện tại: ' + Math.round(rep) + '/100' },
      { id: 'slots', label: 'Còn chỗ chi nhánh theo cấp (' + maxActive + ' tối đa)', ok: activeCount < maxActive, detail: 'Đang vận hành ' + activeCount + '/' + maxActive },
      { id: 'site', label: 'Địa điểm chưa có chi nhánh', ok: !activeAtSite, detail: activeAtSite ? 'Đang có khế ước hiệu lực' : 'Địa điểm đang trống' },
      { id: 'cooldown', label: 'Hết thời gian chờ sau chấm dứt khế ước', ok: !cooldownActive, detail: cooldownActive ? 'Có thể ký lại từ ngày ' + cooldownUntil : (cooldownUntil ? 'Đã hết chờ (từ ngày ' + cooldownUntil + ')' : 'Không vướng thời gian chờ') },
      { id: 'menu', label: 'Thực đơn đang bán ≥ ' + term.reqMenu + ' món', ok: std.menuOk, detail: 'Hiện tại: ' + std.count + ' món' },
      { id: 'score', label: 'Điểm món trung bình ≥ ' + term.reqScore, ok: std.scoreOk, detail: 'Hiện tại: ' + (std.count ? std.avgScore.toFixed(1) : '—') },
      { id: 'cash', label: 'Tiền mặt đủ cọc và phí mở chi nhánh', ok: (state.cash || 0) >= term.upfront, detail: 'Cần ' + fmt.money(term.upfront) + ' · hiện có ' + fmt.money(state.cash || 0) },
    ];
    const first = checks.find(c => !c.ok);
    let error = '';
    if (first) {
      if (!pathOk) error = pid === 'side' ? 'Con đường Thương nhân người Hồ không ký khế ước chi nhánh tửu lầu.' : 'Con đường Thương nhân lương thực không ký khế ước chi nhánh tửu lầu.';
      else error = 'Chưa đủ điều kiện ký khế ước: ' + first.label.toLowerCase() + ' (' + first.detail + ').';
    }
    return {
      ok: checks.every(c => c.ok), error, checks, pathOk, site, type, terms: term, standard: std,
      activeCount, maxActive, activeAtSite, cooldownUntil, cooldownActive,
      deposit: term.deposit, openingCost: term.openingCost, upfront: term.upfront,
      level: lv, reputation: rep, cash: state.cash || 0,
    };
  }
  function branchForecast(state, siteOrId, typeOrId) {
    const elig = branchEligibility(state, siteOrId, typeOrId);
    if (!elig.site || !elig.type) return { ok: false, error: elig.error || 'Khế ước không hợp lệ.' };
    const { site, type, terms, standard: std } = elig;
    const est = branchGuestEstimate(state, site, type, std.menu);
    const variance = (DATA.branches && DATA.branches.forecastVariance) || 0.14;
    const warnings = [];
    const edge = (guests) => {
      const g = clamp(guests, 0, est.seats);
      const revenue = Math.round(g * std.avgTicket);
      const share = Math.round(revenue * terms.shareRate);
      return { guests: g, revenue, share };
    };
    let forecast;
    if (!terms.operating) {
      const fee = std.passed ? terms.brandFee : 0;
      forecast = {
        kind: 'nhuong', standardPassed: std.passed, guests: 0, seats: est.seats, lowGuests: 0, highGuests: 0,
        avgTicket: 0, potential: 0, revenue: fee, lowRevenue: fee, highRevenue: fee,
        localIngredientCost: 0, serviceCost: 0, rent: 0, wages: 0, share: 0, brandFee: fee,
        totalCost: 0, net: fee, lowNet: fee, highNet: fee,
        estimate: est,
      };
      if (!std.passed) warnings.push('Chi nhánh nhượng quyền chưa đạt chuẩn thương hiệu: đêm nay phí thương hiệu bằng 0 và ghi thêm 1 lỗi vi phạm.');
    } else if (!std.passed) {
      const cost = terms.rent + terms.wages;
      forecast = {
        kind: 'operating', standardPassed: false, guests: 0, seats: est.seats, lowGuests: 0, highGuests: 0,
        avgTicket: std.avgTicket, potential: 0, revenue: 0, lowRevenue: 0, highRevenue: 0,
        localIngredientCost: 0, serviceCost: 0, rent: terms.rent, wages: terms.wages, share: 0, brandFee: 0,
        totalCost: cost, net: -cost, lowNet: -cost, highNet: -cost,
        estimate: est,
      };
      warnings.push('Chi nhánh chưa đạt chuẩn vận hành: đêm nay không mở cửa, vẫn phải trả thuê ' + fmt.money(terms.rent) + ' và lương ' + fmt.money(terms.wages) + ', đồng thời ghi thêm 1 lỗi vi phạm.');
    } else {
      const avgLocalPerGuest = std.items.reduce((s, it) => {
        const w = it.appeal / Math.max(0.01, std.menu.appealSum);
        let cost = 0;
        for (const ing in it.dish.ingredients) cost += it.dish.ingredients[ing] * branchLocalPrice(state, site, ing);
        return s + w * cost;
      }, 0);
      const calc = (g) => {
        const local = Math.round(g * avgLocalPerGuest);
        const service = Math.round(g * (site.servicePerGuest || 0));
        const revenue = Math.round(g * std.avgTicket);
        const share = Math.round(revenue * terms.shareRate);
        const totalCost = local + service + terms.rent + terms.wages + share;
        return { guests: g, revenue, localIngredientCost: local, serviceCost: service, share, totalCost, net: revenue - totalCost };
      };
      const lowG = clamp(Math.round(est.potential * (1 - variance)), 0, est.seats);
      const highG = clamp(Math.round(est.potential * (1 + variance)), 0, est.seats);
      const baseFc = calc(est.guests), lowFc = calc(lowG), highFc = calc(highG);
      forecast = Object.assign({
        kind: 'operating', standardPassed: true, seats: est.seats, avgTicket: std.avgTicket, potential: est.potential,
        rent: terms.rent, wages: terms.wages, brandFee: 0, estimate: est,
        lowGuests: lowG, highGuests: highG, lowRevenue: lowFc.revenue, highRevenue: highFc.revenue,
        lowNet: lowFc.net, highNet: highFc.net,
        lowLocalIngredientCost: lowFc.localIngredientCost, highLocalIngredientCost: highFc.localIngredientCost,
        lowTotalCost: lowFc.totalCost, highTotalCost: highFc.totalCost,
      }, baseFc);
    }
    if (std.passed && elig.ok) warnings.push('Dự phóng nguyên liệu tính theo giá mua tại chỗ của chi nhánh; nếu lấy được từ kho chung, chi phí thực tế sẽ thấp hơn (phần lấy từ kho ghi vào giá vốn).');
    return {
      site, type, terms, eligibility: elig, standard: std, estimate: est, forecast,
      standardPassed: std.passed, eligible: elig.ok, warnings,
    };
  }
  function branchSummary(state) {
    const covs = (state && state.branches && state.branches.covenants) || [];
    const list = covs.filter(c => c.active !== false).map(cov => {
      const site = branchSite(cov.siteId), type = branchType(cov.typeId);
      const terms = branchTerms(state, site, type);
      const standard = branchStandard(state, site, type);
      const forecast = branchForecast(state, site, type);
      return { covenant: cov, site, type, terms, standard, forecast, forecastData: forecast.forecast };
    }).filter(x => x.site && x.type);
    return {
      covenants: list, activeCount: list.length, maxActive: branchMaxActive(state),
      depositHeld: branchDepositValue(state),
      cooldowns: (state && state.branches && state.branches.cooldowns) || {},
    };
  }
  function branchNightForecast(state) {
    const summary = branchSummary(state);
    const items = summary.covenants.map(x => ({
      id: x.covenant.id, siteId: x.covenant.siteId, typeId: x.covenant.typeId,
      name: x.site.name, typeName: x.type.name, standard: x.standard, fc: x.forecast.forecast,
      passed: x.standard.passed, strikes: x.covenant.strikes || 0, maxStrikes: (DATA.branches.unlock && DATA.branches.unlock.maxStrikes) || 3,
    }));
    const expectedRevenue = items.reduce((s, x) => s + x.fc.revenue, 0);
    const expectedCost = items.reduce((s, x) => s + x.fc.totalCost, 0);
    return { items, expectedRevenue, expectedCost, expectedNet: expectedRevenue - expectedCost, failing: items.filter(x => !x.passed) };
  }
  function totalAssetsSnapshot(state) {
    let a = state.cash || 0;
    for (const id in state.inventory || {}) for (const lot of state.inventory[id]) a += lot.totalCost;
    for (const s of state.shipments || []) a += s.basisCost || 0;
    for (const p of state.pending || []) a += p.paid || 0;
    for (const d of state.deliveries || []) a += d.totalCost || 0;
    for (const b of state.brews || []) a += b.totalCost || 0;
    for (const w of state.wines || []) a += w.totalCost || 0;
    a += branchDepositValue(state);
    return Math.round(a);
  }
  function pressureInfo(state) {
    const P = DATA.growthPressure || {};
    const pid = state.path === 'tavern' ? 'tavern' : state.path === 'side' ? 'side' : 'trade';
    const cfg = P[pid];
    if (!cfg) return { active: false, fee: 0, rivalGuestFactor: 1, label: '', reason: '', pathId: pid };
    if (pid === 'tavern') {
      const rep = state.restaurant ? state.restaurant.reputation || 0 : 0;
      const active = rep >= (cfg.repThreshold || 76);
      return {
        active, fee: active ? cfg.fee || 0 : 0, rivalGuestFactor: active ? (cfg.rivalGuestFactor || 0.88) : 1,
        label: cfg.label, pathId: pid, threshold: cfg.repThreshold, current: rep,
        reason: active ? 'Danh tiếng ' + Math.round(rep) + ' đã vượt ngưỡng ' + cfg.repThreshold + ': đối thủ mở quán cạnh tranh, lượng khách dự kiến giảm còn ' + Math.round((cfg.rivalGuestFactor || 0.88) * 100) + '% và phát sinh phí giấy phép.' : '',
      };
    }
    const val = totalAssetsSnapshot(state);
    const active = val >= (cfg.assetThreshold || 30000);
    return {
      active, fee: active ? cfg.fee || 0 : 0, rivalGuestFactor: 1,
      label: cfg.label, pathId: pid, threshold: cfg.assetThreshold, current: val,
      reason: active ? 'Gia sản ' + fmt.money(val) + ' đã chạm ngưỡng ' + fmt.money(cfg.assetThreshold || 30000) + ': phát sinh ' + cfg.label.toLowerCase() + ' mỗi ngày.' : '',
    };
  }
  function goalsFor(state) {
    const st = state.stats || {};
    const reports = state.reports || [];
    const val = totalAssetsSnapshot(state);
    const pid = state.path === 'tavern' ? 'tavern' : state.path === 'side' ? 'side' : 'trade';
    const mk = (id, label, desc, current, target, done) => {
      const cur = Math.max(0, Math.round((current || 0) * 100) / 100);
      return { id, label, desc, current: cur, target, done: done != null ? !!done : cur >= target - 1e-9 };
    };
    if (pid === 'side') {
      const hb = st.hoBuys || 0, bar = st.hoBarters || 0, gr = st.guildRevenue || 0;
      return [
        mk('side_first_ho', 'Giao dịch Hồ thương đầu tiên', 'Mua hàng hoặc đổi hàng từ đoàn Hồ thương.', hb + bar, 1),
        mk('side_first_barter', 'Đổi hàng lấy sản vật', 'Dùng trà, tơ lụa hoặc gốm sứ để đổi hàng Hồ.', bar, 1),
        mk('side_guild_1000', 'Doanh thu thương hội ≥ 1.000 tiền', 'Bán sản vật Hồ cho các thương hội.', gr, 1000),
        mk('side_ho_rep', 'Uy tín Hồ thương ≥ 50', 'Giao dịch nhiều lần để được đoàn trưởng tin tưởng.', state.reputation && state.reputation.ho || 0, 50),
        mk('side_assets_10k', 'Gia sản đạt 1 vạn', 'Tích lũy tài sản đạt 10.000 tiền.', val, 10000),
      ];
    }
    if (pid === 'tavern') {
      const guests = reports.reduce((s, r) => s + ((r.restaurantStats && r.restaurantStats.guestsTotal) || 0), 0) +
        ((state.restaurant && state.restaurant.lastDayStats && state.restaurant.lastDayStats.guestsTotal) || 0);
      const allowed = DATA.dishes.filter(d => (state.restaurant.level || 1) >= d.level && state.restaurant.menu[d.id] && state.restaurant.menu[d.id].enabled).length;
      return [
        mk('tav_first_guest', 'Đón vị khách đầu tiên', 'Mở cửa và phục vụ khách tại tửu lầu.', guests > 0 ? 1 : 0, 1),
        mk('tav_menu_4', 'Thực đơn có từ 4 món trở lên', 'Bật bán ít nhất 4 món ăn trong thực đơn.', allowed, 4),
        mk('tav_level_2', 'Nâng tửu lầu lên cấp 2', 'Nâng cấp quán để mở rộng bàn ghế, bếp và nhân sự.', state.restaurant.level || 1, 2),
        mk('tav_first_brew', 'Bắt đầu mẻ rượu đầu tiên', 'Ủ mẻ rượu đầu tiên tại tửu lầu.', st.brewsStarted || 0, 1),
        mk('tav_rep_50', 'Danh tiếng tửu lầu ≥ 50', 'Nâng danh tiếng quán lên 50.', state.restaurant.reputation || 0, 50),
        mk('tav_first_branch', 'Ký khế ước chi nhánh đầu tiên', 'Nâng tửu lầu lên cấp 2 rồi ký khế ước mở chi nhánh đầu tiên.', st.branchesSigned || 0, 1),
      ];
    }
    const sold = reports.reduce((s, r) => s + (r.revenueTrade || 0), 0);
    const profit = reports.some(r => r.netProfit > 0);
    return [
      mk('trade_first_profit', 'Có lãi trong một phiên', 'Chốt ngày đầu tiên có lãi ròng dương.', profit ? 1 : 0, 1),
      mk('trade_assets_10k', 'Gia sản đạt 1 vạn', 'Tích lũy tài sản đạt 10.000 tiền.', val, 10000),
      mk('trade_rep_60', 'Uy tín thương nhân ≥ 60', 'Giao dịch chữ tín để nâng uy tín thương nhân.', state.reputation && state.reputation.merchant || 0, 60),
      mk('trade_shipments_2', 'Hoàn tất 2 chuyến vận chuyển', 'Giao thành công ít nhất 2 chuyến hàng liên tỉnh.', (state.shipmentsHistory || []).length, 2),
      mk('trade_warehouse_up', 'Mở rộng kho bãi', 'Nâng sức chứa kho vượt 800.', (state.warehouse && state.warehouse.capacity) || 0, 1100, ((state.warehouse && state.warehouse.capacity) || 0) > 800),
    ];
  }
  function achievementList(state, profile) {
    profile = profile || {};
    const got = profile.achievements || {};
    const played = profile.pathsPlayed || [];
    const PID = state ? (state.path === 'tavern' ? 'tavern' : state.path === 'side' ? 'side' : 'trade') : null;
    const st = state && state.stats || {};
    const reports = state && state.reports || [];
    const rest = state && state.restaurant || {};
    const knows = id => {
      switch (id) {
        case 'first_profit': return reports.some(r => r.netProfit > 0);
        case 'first_ho': return PID === 'side' && ((st.hoBuys || 0) + (st.hoBarters || 0) >= 1);
        case 'first_barter': return PID === 'side' && (st.hoBarters || 0) >= 1;
        case 'guild_3000': return PID === 'side' && (st.guildRevenue || 0) >= 3000;
        case 'first_brew': return (st.brewsStarted || 0) >= 1;
        case 'first_regular': return reports.some(r => r.restaurantStats && r.restaurantStats.guestsReturning > 0) ||
          (rest.lastDayStats && rest.lastDayStats.guestsReturning > 0) ||
          (state && (state.customers || []).some(c => c.isRegular || c.regular));
        case 'asset_10k': return state ? totalAssetsSnapshot(state) >= 10000 : false;
        case 'asset_30k': return state ? totalAssetsSnapshot(state) >= 30000 : false;
        case 'tavern_level2': return PID === 'tavern' && (rest.level || 1) >= 2;
        case 'three_paths': return ['trade', 'tavern', 'side'].every(p => played.includes(p));
        case 'branch_first': return !!state && state.path === 'tavern' && (st.branchesSigned || 0) >= 1;
        case 'branch_three': return !!state && state.path === 'tavern' && branchSummary(state).activeCount >= 3;
        case 'branch_10k': return !!state && state.path === 'tavern' && (st.branchRevenue || 0) >= 10000;
        default: return false;
      }
    };
    return (DATA.achievements || []).map(a => Object.assign({}, a, { done: !!(got[a.id] || knows(a.id)) }));
  }
  function priceSnapshot(state) {
    const prices = {};
    const baseIds = (DATA.commodityOrder || []).filter(id => id !== 'ruou');
    const ids = baseIds.concat((DATA.westernCommodities || []).filter(id => baseIds.indexOf(id) === -1));
    for (const r of DATA.regions) {
      prices[r.id] = {};
      for (const cid of ids) prices[r.id][cid] = Math.round(sellPrice(state, r.id, cid, 60));
    }
    return { day: state.day, prices };
  }

  /* ===== 13. Lượng khách ===== */
  function estimateGuests(state, menuInfo) {
    const r = state.restaurant;
    const reg = R[state.homeRegion];
    const ev = state.todayEvent || {};
    const m = menuInfo || menuSummary(state);
    const seats = (r.tables || 0) * DATA.restaurant.seatsPerTable;
    const base = reg.population * DATA.restaurant.customerBaseRate * (ev.timeFactor || 1);
    const repF = repFactorFromTable(r.reputation);
    const qualityF = m.enabled.length ? 0.8 + m.avgScore / 100 * 0.4 : 0.6;
    const priceF = clamp(1 - (m.avgPriceRatio - 1) * 0.5, 0.5, 1.25);
    const wordF = 1 + Math.min(0.25, (r.wordOfMouth || 0) / 100);
    const pinfo = pressureInfo(state);
    const rivalF = pinfo.rivalGuestFactor || 1;
    const potentialRaw = base * repF * qualityF * priceF * wordF * rivalF;
    let stockCap = 0;
    for (const it of m.enabled) stockCap += it.maxServings;
    const served = (r.chefs || []).length ? Math.min(seats, Math.round(potentialRaw)) : 0;
    return {
      base: round1(base), repF, qualityF: round2(qualityF), priceF: round2(priceF), wordF: round2(wordF),
      rivalF, pressureActive: pinfo.active, potential: round1(potentialRaw), guests: served, seats, stockCap, menuEmpty: !m.enabled.length,
    };
  }

  /* ===== 14. Nấu rượu ===== */
  function brewQuote(state, { grainId, size, yeastId, ageDays }) {
    const b = DATA.brewing;
    const grain = C[grainId], yeast = b.yeasts.find(y => y.id === yeastId);
    size = Number(size); ageDays = Number(ageDays);
    if (!grain || !b.grains.includes(grainId)) return { ok: false, error: 'Chọn ngũ cốc hợp lệ (gạo, kê hoặc lúa mì).' };
    if (!b.sizes.includes(size)) return { ok: false, error: 'Mẻ nấu phải là 10, 20 hoặc 30 đấu.' };
    if (!b.ages.includes(ageDays)) return { ok: false, error: 'Thời gian ủ phải là 3, 5 hoặc 8 ngày.' };
    if (!yeast) return { ok: false, error: 'Chọn loại men.' };
    const st = inventoryStats(state, grainId);
    if (st.qty < size - 1e-9) return { ok: false, error: 'Không đủ ' + grain.name.toLowerCase() + ' trong kho (còn ' + fmt.qty(st.qty) + ' ' + grain.unit + ', cần ' + size + ').' };
    const grainCost = Math.round(st.avgCost * size);
    const factor = size / 10;
    const yeastCost = Math.round(yeast.costPer10 * factor);
    const fuel = Math.round(b.extrasPer10.fuel * factor);
    const labor = Math.round(b.extrasPer10.labor * factor);
    const yieldVats = Math.max(1, Math.round(size * b.yieldRate));
    const jars = b.extrasPer10.jars * yieldVats;
    const cellar = b.extrasPer10.cellarPerDay * ageDays;
    const totalCost = grainCost + yeastCost + fuel + labor + jars + cellar;
    const chef = avgChefSkill(state);
    const estStrength = clamp(round1(b.baseStrength + yeast.bonus + ageDays * b.ageBonusPerDay + (chef - 50) * 0.25 - b.errorMax / 2), b.minStrength, b.maxStrength);
    const days = ageDays;
    return {
      ok: true, grainId, grainName: grain.name, size, yeastId, yeastName: yeast.name,
      ageDays, days, yieldVats, grainCost, yeastCost, fuel, labor, jars, cellar,
      totalCost, costPerVat: round1(totalCost / yieldVats), estStrength,
      strengthRange: [clamp(estStrength - b.errorMax / 2, b.minStrength, b.maxStrength), clamp(estStrength + b.errorMax / 2, b.minStrength, b.maxStrength)],
      grainAvgCost: round1(st.avgCost),
    };
  }

  const api = {
    DATA, fn: {
      clamp, round2, round1, randRange, randInt, pickWeighted, shuffle,
      getSeason, getSeasonId, getSeasonDay, getSeasonIndex, getYear, pathInfo, isBigMarketDay,
      commodity, region, vehicle, dish, restaurantLevel, seasonFactor,
      qualityFactor, sellerRepFactor, relationshipFactor, merchantRepFactor, merchantSellFactor,
      marketIndex, eventPriceMod, sellPrice, sellQuote, buyUnitPrice,
      warehouseUsed, warehouseFree, addLot, addLotWithCapacity, inventoryStats, freshnessOf,
      takeLots, dailySpoilageRate, warehouseDailyFee,
      generateOffers, bargainChance, purchaseQuote, splitEven, transportQuote,
      avgChefSkill, avgServerSkill, dishScoreBreakdown, dishScore, maxServingsOfDish,
      dishIngredientCost, dishCostEstimate, repFactorFromTable, menuSummary, estimateGuests,
      brewQuote, fmt,
      isHoDay, nextHoDay, borderRisk, hoQuote, tangBuyPrice, tangQuote, hoBarterQuote,
      generateHoOffers, guildPrice, guildQuote, generateGuildBuyers, peekLots,
      branchSite, branchType, branchDepositValue, branchLocalPrice, branchMenu, branchTerms, branchStandard,
      branchMaxActive, branchGuestEstimate, branchEligibility, branchForecast, branchSummary, branchNightForecast,
      totalAssetsSnapshot, pressureInfo, goalsFor, achievementList, priceSnapshot,
    }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Engine = api;
})(typeof window !== 'undefined' ? window : globalThis);
