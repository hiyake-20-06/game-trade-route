/* Mô phỏng game: tạo ván mới, hành động người chơi, kết thúc ngày. Không đụng DOM. */
(function (root) {
  'use strict';
  const E = (typeof module !== 'undefined' && module.exports) ? require('./engine.js') : root.Engine;
  const DATA = E.DATA;
  const F = E.fn;
  const { clamp, round2, round1, randRange, randInt, pickWeighted, fmt } = F;

  /* ================= Sổ sách ================= */
  function newLedger() {
    return {
      revenueTrade: 0, revenueFood: 0, revenueWine: 0, revenueSide: 0, revenueBranch: 0,
      cogs: 0, spoilageLoss: 0, transportCost: 0, warehouseCost: 0, laborCost: 0, restaurantCost: 0,
      branchCost: 0, licenseCost: 0, tax: 0, otherCost: 0, cashIn: 0, cashOut: 0, purchasesCash: 0,
      depositOut: 0, depositRefund: 0, branchEvents: [],
      stats: null, pressureInfo: null,
    };
  }
  function cashIn(state, amount, category) {
    amount = Math.round(amount); if (!amount) return;
    state.cash += amount; state.ledger[category] += amount; state.ledger.cashIn += amount;
  }
  function pay(state, amount, category) {
    amount = Math.round(amount); if (!amount) return;
    state.cash -= amount; state.ledger[category] += amount; state.ledger.cashOut += amount;
  }
  function buyCash(state, amount) {
    amount = Math.round(amount); if (!amount) return;
    state.cash -= amount; state.ledger.cashOut += amount; state.ledger.purchasesCash += amount;
  }
  function addCogs(state, amount) { state.ledger.cogs += Math.round(amount); }
  function addSpoilage(state, amount) { state.ledger.spoilageLoss += Math.round(amount); }
  function addLog(state, text, type) {
    state.log.unshift({ day: state.day, type: type || 'info', text });
    if (state.log.length > 90) state.log.length = 90;
  }
  function nextId(state, prefix) { return prefix + '_' + (state.nextId++); }
  function pathIdOf(state) { return state.path === 'tavern' ? 'tavern' : state.path === 'side' ? 'side' : 'trade'; }
  function isMorning(state) { return (state.phase || 'morning') === 'morning'; }
  function morningBlocked(state) {
    return !isMorning(state) ? { ok: false, error: 'Chợ đã tan — phiên chợ chỉ họp buổi sáng. Chờ sáng mai nhé.' } : null;
  }
  function restaurantBlocked(state) {
    const pid = pathIdOf(state);
    if (pid === 'tavern') return null;
    return { ok: false, error: pid === 'side' ? 'Con đường Thương nhân người Hồ không mở tửu lầu.' : 'Con đường Thương nhân lương thực không mở tửu lầu.' };
  }
  function branchBlocked(state) {
    const pid = pathIdOf(state);
    if (pid === 'tavern') return null;
    return { ok: false, error: pid === 'side' ? 'Con đường Thương nhân người Hồ không ký khế ước chi nhánh tửu lầu.' : 'Con đường Thương nhân lương thực không ký khế ước chi nhánh tửu lầu.' };
  }

  /* ================= Tài sản ================= */
  function inventoryValue(state) {
    let v = 0;
    for (const id in state.inventory) for (const lot of state.inventory[id]) v += lot.totalCost;
    return v;
  }
  function assets(state) {
    let a = state.cash + inventoryValue(state);
    for (const s of state.shipments) a += s.basisCost;
    for (const p of state.pending) a += p.paid;
    for (const d of state.deliveries || []) a += d.totalCost;
    for (const b of state.brews) a += b.totalCost;
    for (const w of state.wines) a += w.totalCost;
    a += F.branchDepositValue(state);
    return Math.round(a);
  }
  function branchStore(state) {
    if (!state.branches || typeof state.branches !== 'object') {
      state.branches = { covenants: [], cooldowns: {}, history: [], totalSigned: 0, totalClosed: 0, totalBreached: 0 };
    }
    const b = state.branches;
    if (!Array.isArray(b.covenants)) b.covenants = [];
    if (!b.cooldowns || typeof b.cooldowns !== 'object') b.cooldowns = {};
    if (!Array.isArray(b.history)) b.history = [];
    if (typeof b.totalSigned !== 'number') b.totalSigned = 0;
    if (typeof b.totalClosed !== 'number') b.totalClosed = 0;
    if (typeof b.totalBreached !== 'number') b.totalBreached = 0;
    return b;
  }

  /* ================= Tạo ván mới ================= */
  function createMarket(rng) {
    const market = {};
    for (const r of DATA.regions) {
      market[r.id] = {};
      for (const c of DATA.commodities) {
        const vol = r.id === 'thanh_nam' ? 1.6 : 1;
        market[r.id][c.id] = round2(clamp(1 + (rng() - 0.5) * 0.12 * vol, 0.8, 1.25));
      }
    }
    return market;
  }
  function rollEvent(state, rng) {
    if (rng() > DATA.eventChance) return null;
    const season = F.getSeasonId(state.day);
    const path = pathIdOf(state);
    const pool = DATA.events.filter(e => (!e.seasons || e.seasons.includes(season)) &&
      (path !== 'trade' || !(e.timeFactor && !e.priceMods && !e.supplyMods && !e.riskMod)) &&
      (path !== 'tavern' || !(e.riskMod && !e.priceMods && !e.supplyMods)) &&
      (path !== 'side' || !(e.priceMods || e.supplyMods || e.timeFactor)));
    const ev = pickWeighted(rng, pool, e => e.weight);
    return Object.assign({}, ev, { priceMods: Object.assign({}, ev.priceMods || {}), supplyMods: Object.assign({}, ev.supplyMods || {}) });
  }
  function generateStaffPool(state, rng) {
    const R = DATA.restaurant;
    const make = (role) => {
      const pool = [];
      const used = new Set();
      for (let i = 0; i < R.staffPoolSize; i++) {
        let name;
        for (let t = 0; t < 10; t++) {
          name = R.staffNames[role][Math.floor(rng() * R.staffNames[role].length)];
          if (!used.has(name)) break;
        }
        used.add(name);
        const skill = role === 'chef' ? randInt(rng, 32, 86) : randInt(rng, 30, 84);
        const w = role === 'chef' ? R.chefWage : R.serverWage;
        const wage = Math.round(w.base + skill * w.perSkill);
        pool.push({ id: nextId(state, role), name, skill, wage, role });
      }
      return pool;
    };
    state.staffPool = { chef: make('chef'), server: make('server') };
  }

  function createGame(rng, pathId) {
    rng = rng || Math.random;
    pathId = pathId === 'tavern' ? 'tavern' : pathId === 'side' ? 'side' : 'trade';
    const R = DATA.restaurant;
    const H = DATA.ho;
    const state = {
      version: DATA.version, path: pathId, phase: 'morning', day: 1, nextId: 1, homeRegion: DATA.homeRegion,
      cash: DATA.startCash, inventory: {}, market: createMarket(rng),
      warehouse: { capacity: DATA.warehouse.baseCapacity, condition: 60, security: 55 },
      reputation: { merchant: 50, payment: 50, delivery: 50, farmers: 50, government: 50, carriers: 50, ho: H.repStart },
      restaurant: {
        name: R.name, level: 1, tables: R.startTables, reputation: R.startReputation,
        cleanliness: R.startCleanliness, wordOfMouth: 0,
        chefs: [{ id: 'chef_start', name: R.startChef.name, skill: R.startChef.skill, wage: R.startChef.wage, role: 'chef' }],
        servers: [{ id: 'server_start', name: R.startServer.name, skill: R.startServer.skill, wage: R.startServer.wage, role: 'server' }],
        menu: {}, winePrice: R.winePriceDefault, lastDayStats: null,
      },
      customers: [], staffPool: { chef: [], server: [] },
      wines: [], brews: [], pending: [], shipments: [], shipmentsHistory: [], deliveries: [],
      offers: [], hoOffers: [], guildBuyers: [], priceHistory: [], todayEvent: null, log: [],
      branches: { covenants: [], cooldowns: {}, history: [], totalSigned: 0, totalClosed: 0, totalBreached: 0 },
      stats: {
        hoBuys: 0, hoBarters: 0, hoBoughtQty: 0, tangBuys: 0, guildRevenue: 0, guildSales: 0, brewsStarted: 0,
        branchesSigned: 0, branchRevenue: 0, branchBrandFees: 0, branchNights: 0,
      },
      ledger: newLedger(), reports: [], cashStart: DATA.startCash, assetsStart: DATA.startCash,
    };
    for (const c of DATA.commodities) state.inventory[c.id] = [];
    const startInv = pathId === 'side' ? DATA.sideStartInventory : DATA.startInventory;
    for (const s of startInv) {
      F.addLot(state, s.commodity, {
        qty: s.qty, totalCost: Math.round(s.qty * s.unitCost), quality: s.quality,
        freshness: s.freshness, boughtDay: 1,
      });
    }
    for (const d of DATA.dishes) {
      state.restaurant.menu[d.id] = { enabled: false, price: Math.round(d.basePrice * F.region(DATA.homeRegion).priceFactor) };
    }
    for (const id in R.startMenu) {
      state.restaurant.menu[id] = { enabled: R.startMenu[id].enabled, price: R.startMenu[id].price };
    }
    state.offers = pathId === 'side' ? [] : F.generateOffers(state, rng);
    if (pathId === 'side') {
      state.hoOffers = F.generateHoOffers(state, rng);
      state.guildBuyers = F.generateGuildBuyers(state, rng);
    }
    generateStaffPool(state, rng);
    state.priceHistory.push(F.priceSnapshot(state));
    state.cashStart = state.cash;
    state.assetsStart = assets(state);
    if (pathId === 'tavern') addLog(state, 'Ngày đầu khai trương ' + R.name + ' tại Huyện thành — con đường Tửu lầu.', 'good');
    else if (pathId === 'side') addLog(state, 'Ngày đầu mở sạp giao thương: chờ đoàn Hồ thương và bán sản vật cho thương hội — con đường Thương nhân người Hồ.', 'good');
    else addLog(state, 'Ngày đầu khởi nghiệp: mở tuyến buôn lương thực tại Huyện thành — con đường Thương nhân lương thực.', 'good');
    return roundState(state);
  }

  /* Làm sạch số liệu để lưu JSON gọn gàng */
  function roundState(state) {
    for (const id in state.inventory) {
      for (const lot of state.inventory[id]) {
        lot.qty = round2(lot.qty); lot.freshness = round1(lot.freshness);
        lot.quality = round1(lot.quality); lot.totalCost = Math.round(lot.totalCost);
      }
    }
    for (const d of state.deliveries || []) { d.qty = round2(d.qty); d.totalCost = Math.round(d.totalCost); }
    for (const o of state.offers || []) if (o.relationship === 0) o.relationship = 0;
    for (const o of state.hoOffers || []) {
      o.quantity = round2(o.quantity); o.price = Math.round(o.price);
      o.quality = round1(o.quality); o.freshness = round1(o.freshness);
    }
    for (const b of state.guildBuyers || []) {
      b.quantity = round2(b.quantity); b.sold = round2(b.sold || 0);
    }
    for (const h of state.priceHistory || []) {
      if (!h.prices) continue;
      for (const rid in h.prices) for (const cid in h.prices[rid]) h.prices[rid][cid] = Math.round(h.prices[rid][cid]);
    }
    for (const cov of (state.branches && state.branches.covenants) || []) {
      cov.deposit = Math.round(cov.deposit || 0); cov.depositHeld = Math.round(cov.depositHeld || 0);
      cov.strikes = Math.max(0, Math.round(cov.strikes || 0));
      if (cov.lastStats) {
        const s = cov.lastStats; s.potential = round1(s.potential || 0);
        for (const k of ['revenue', 'rent', 'wages', 'localCost', 'serviceCost', 'share', 'brandFee', 'totalCost', 'net', 'forfeitedDeposit']) if (s[k] != null) s[k] = Math.round(s[k]);
      }
    }
    return state;
  }

  /* ================= 5. Thu mua ================= */
  function findOffer(state, offerId) { return state.offers.find(o => o.id === offerId); }

  function opBargain(state, offerId, discount, rng) {
    if (pathIdOf(state) === 'side') return { ok: false, error: 'Con đường Thương nhân người Hồ không mua tại chợ nông dân.' };
    const gm = morningBlocked(state); if (gm) return gm;
    const offer = findOffer(state, offerId);
    if (!offer) return { ok: false, error: 'Không tìm thấy người bán.' };
    if (!offer.canBargain) return { ok: false, error: 'Người bán này không chịu trả giá.' };
    if (offer.haggled) return { ok: false, error: 'Hôm nay đã trả giá với người này rồi.' };
    discount = clamp(discount, 0.02, 0.15);
    const chance = F.bargainChance(state, offer, discount);
    const success = rng() < chance;
    offer.haggled = true;
    if (success) {
      offer.price = Math.max(1, Math.round(offer.price * (1 - discount)));
      offer.relationship = clamp(offer.relationship + 1, -100, 100);
      addLog(state, 'Trả giá thành công với ' + offer.name + ': giảm ' + Math.round(discount * 100) + '% còn ' + offer.price + ' tiền/' + F.commodity(offer.commodityId).unit + '.', 'good');
    } else {
      offer.relationship = clamp(offer.relationship - 2, -100, 100);
      addLog(state, offer.name + ' không chịu bớt giá (' + Math.round(discount * 100) + '%). Quan hệ hơi sứt mẻ.', 'bad');
    }
    return { ok: true, success, chance, price: offer.price, offer };
  }

  function opBuyOffer(state, offerId, modeId, qty, rng) {
    if (pathIdOf(state) === 'side') return { ok: false, error: 'Con đường Thương nhân người Hồ không mua tại chợ nông dân.' };
    const gm = morningBlocked(state); if (gm) return gm;
    const offer = findOffer(state, offerId);
    if (!offer) return { ok: false, error: 'Không tìm thấy người bán.' };
    const q = F.purchaseQuote(state, offer, modeId, qty);
    if (!q.ok) return q;
    const c = F.commodity(offer.commodityId);
    const mode = q.mode;
    const immediate = q.dueLater === 0 && !(mode.delayDays > 0) && !mode.installments;

    if (immediate) {
      if (state.cash < q.dueNow) return { ok: false, error: 'Không đủ tiền mặt (cần ' + fmt.money(q.dueNow) + ').' };
      buyCash(state, q.total);
      const days = q.deliveryDays;
      const arriveDay = state.day + days;
      state.deliveries.push({
        id: nextId(state, 'dl'), commodityId: offer.commodityId, qty: q.qty, totalCost: q.total,
        quality: offer.quality, freshness: offer.freshness, orderedDay: state.day, arriveDay,
        sellerName: offer.name, offerId: offer.id, modeId,
      });
      offer.quantity -= q.qty; offer.bought += q.qty;
      offer.relationship = clamp(offer.relationship + 1, -100, 100);
      state.reputation.farmers = clamp(state.reputation.farmers + 0.5, 0, 100);
      addLog(state, 'Mua ' + fmt.qty(q.qty) + ' ' + c.unit + ' ' + c.name.toLowerCase() + ' từ ' + offer.name + ' (' + mode.name + '), trả ' + fmt.money(q.total) + '. Thương nhân giao về kho sáng ngày ' + arriveDay + '.', 'info');
      return { ok: true, quote: q, immediate: true, deliveryDays: days, arriveDay };
    }

    if (modeId === 'seasonal') {
      if (state.cash < q.dueNow) return { ok: false, error: 'Không đủ tiền đặt cọc (cần ' + fmt.money(q.dueNow) + ').' };
      buyCash(state, q.dueNow);
      offer.quantity -= q.qty; offer.bought += q.qty;
      state.pending.push({
        id: nextId(state, 'pd'), mode: 'seasonal', modeName: mode.name, commodityId: offer.commodityId,
        qty: q.qty, unitPrice: q.unitPrice, total: q.total, paid: q.dueNow, dueAmount: q.dueLater,
        dueDay: state.day + mode.delayDays, quality: offer.quality, freshness: offer.freshness,
        sellerName: offer.name, risk: mode.risk || 0, orderedDay: state.day, trust: 1,
      });
      addLog(state, 'Đặt cọc mùa vụ ' + fmt.qty(q.qty) + ' ' + c.unit + ' ' + c.name.toLowerCase() + ' với ' + offer.name + ': cọc ' + fmt.money(q.dueNow) + ', nhận hàng ngày ' + (state.day + mode.delayDays) + '.', 'info');
      return { ok: true, quote: q, immediate: false };
    }
    if (modeId === 'support') {
      if (state.cash < q.total) return { ok: false, error: 'Không đủ tiền hỗ trợ vốn (cần ' + fmt.money(q.total) + ').' };
      buyCash(state, q.total);
      offer.quantity -= q.qty; offer.bought += q.qty;
      offer.relationship = clamp(offer.relationship + 5, -100, 100);
      state.reputation.farmers = clamp(state.reputation.farmers + (mode.trust || 3), 0, 100);
      state.pending.push({
        id: nextId(state, 'pd'), mode: 'support', modeName: mode.name, commodityId: offer.commodityId,
        qty: q.qty, unitPrice: q.unitPrice, total: q.total, paid: q.total, dueAmount: 0,
        dueDay: state.day + mode.delayDays, quality: offer.quality, freshness: offer.freshness,
        sellerName: offer.name, risk: 0, guaranteed: true, orderedDay: state.day,
      });
      addLog(state, 'Hỗ trợ vốn cho ' + offer.name + ': trả trước ' + fmt.money(q.total) + ' để nhận ' + fmt.qty(q.qty) + ' ' + c.unit + ' ' + c.name.toLowerCase() + ' ngày ' + (state.day + mode.delayDays) + '. Uy tín với nông dân tăng.', 'good');
      return { ok: true, quote: q, immediate: false };
    }
    if (modeId === 'contract') {
      offer.quantity -= q.qty; offer.bought += q.qty;
      const groupId = nextId(state, 'hd');
      let n = 0;
      for (const part of F.splitEven(q.qty, mode.installments || 3)) {
        state.pending.push({
          id: nextId(state, 'pd'), groupId, installment: ++n, installments: mode.installments || 3,
          mode: 'contract', modeName: mode.name, commodityId: offer.commodityId,
          qty: part, unitPrice: q.unitPrice, total: part * q.unitPrice, paid: 0, dueAmount: part * q.unitPrice,
          dueDay: state.day + mode.delayDays + (n - 1) * mode.gapDays, quality: offer.quality,
          freshness: offer.freshness, sellerName: offer.name, risk: 0, orderedDay: state.day,
        });
      }
      addLog(state, 'Ký hợp đồng dài hạn với ' + offer.name + ': ' + fmt.qty(q.qty) + ' ' + c.unit + ' ' + c.name.toLowerCase() + ', giá ' + q.unitPrice + ' tiền/' + c.unit + ', giao ' + (mode.installments || 3) + ' đợt.', 'good');
      return { ok: true, quote: q, immediate: false };
    }
    return { ok: false, error: 'Hình thức thu mua không được hỗ trợ.' };
  }

  /* ================= Tuyến phụ: Hồ thương, hàng Đường & thương hội ================= */
  function sideGuard(state) {
    if (pathIdOf(state) !== 'side') return { ok: false, error: 'Chỉ con đường Thương nhân người Hồ mới giao dịch với thương nhân Hồ.' };
    return null;
  }
  function findHoOffer(state, offerId) { return (state.hoOffers || []).find(o => o.id === offerId); }
  function findGuildBuyer(state, buyerId) { return (state.guildBuyers || []).find(b => b.id === buyerId); }

  function opBuyHo(state, offerId, qty, rng) {
    const sg = sideGuard(state); if (sg) return sg;
    const offer = findHoOffer(state, offerId);
    if (!offer) return { ok: false, error: 'Không tìm thấy lời chào hàng của Hồ thương.' };
    const q = F.hoQuote(state, offer, qty);
    if (!q.ok) return q;
    if (state.cash < q.total) return { ok: false, error: 'Không đủ tiền mặt (cần ' + fmt.money(q.total) + ').' };
    buyCash(state, q.total);
    const delivery = {
      id: nextId(state, 'dl'), commodityId: offer.commodityId, qty: q.qty, totalCost: q.total,
      quality: offer.quality, freshness: offer.freshness, orderedDay: state.day, arriveDay: q.arriveDay,
      sellerName: offer.name, offerId: offer.id, kind: 'ho', risk: q.risk, barter: false,
    };
    state.deliveries.push(delivery);
    offer.quantity = round2(offer.quantity - q.qty);
    offer.bought = round2((offer.bought || 0) + q.qty);
    state.reputation.ho = clamp((state.reputation.ho || 0) + 0.7, 0, 100);
    state.stats.hoBuys = (state.stats.hoBuys || 0) + 1;
    state.stats.hoBoughtQty = round2((state.stats.hoBoughtQty || 0) + q.qty);
    const c = F.commodity(offer.commodityId);
    addLog(state, 'Mua ' + fmt.qty(q.qty) + ' ' + c.unit + ' ' + c.name.toLowerCase() + ' từ ' + offer.name + ' với ' + fmt.money(q.total) + '. Đoàn giao về kho sáng ngày ' + q.arriveDay + ' (rủi ro biên ải ' + Math.round(q.risk * 100) + '%).', 'info');
    return { ok: true, quote: q, delivery, offer };
  }

  function opBarterHo(state, offerId, qty, rng) {
    const sg = sideGuard(state); if (sg) return sg;
    const offer = findHoOffer(state, offerId);
    if (!offer) return { ok: false, error: 'Không tìm thấy lời chào hàng của Hồ thương.' };
    const q = F.hoBarterQuote(state, offer, qty);
    if (!q.ok) return q;
    const ex = q.export;
    if (!ex.enough) {
      return { ok: false, error: 'Không đủ ' + ex.name.toLowerCase() + ' để đổi (cần ' + fmt.qty(ex.qtyNeeded) + ' ' + ex.unit + ', trong kho còn ' + fmt.qty(ex.available) + ' ' + ex.unit + ').' };
    }
    const taken = F.takeLots(state, ex.commodityId, ex.qtyNeeded);
    if (taken.qty < ex.qtyNeeded - 1e-6) return { ok: false, error: 'Kho không đủ ' + ex.name.toLowerCase() + ' để đổi hàng.' };
    const c = F.commodity(offer.commodityId);
    const delivery = {
      id: nextId(state, 'dl'), commodityId: offer.commodityId, qty: q.qty, totalCost: taken.cost,
      quality: offer.quality, freshness: offer.freshness, orderedDay: state.day, arriveDay: q.arriveDay,
      sellerName: offer.name, offerId: offer.id, kind: 'barter', risk: q.risk, barter: true,
      exportId: ex.commodityId, exportQty: ex.qtyNeeded, exportCost: taken.cost,
    };
    state.deliveries.push(delivery);
    offer.quantity = round2(offer.quantity - q.qty);
    offer.bought = round2((offer.bought || 0) + q.qty);
    state.reputation.ho = clamp((state.reputation.ho || 0) + 1.0, 0, 100);
    state.stats.hoBarters = (state.stats.hoBarters || 0) + 1;
    state.stats.hoBoughtQty = round2((state.stats.hoBoughtQty || 0) + q.qty);
    addLog(state, 'Đổi ' + fmt.qty(ex.qtyNeeded) + ' ' + ex.unit + ' ' + ex.name.toLowerCase() + ' lấy ' + fmt.qty(q.qty) + ' ' + c.unit + ' ' + c.name.toLowerCase() + ' từ ' + offer.name + '. Đoàn giao về kho sáng ngày ' + q.arriveDay + '.', 'good');
    return { ok: true, quote: q, delivery, offer, exportTaken: taken };
  }

  function opBuyTang(state, commodityId, qty, rng) {
    const sg = sideGuard(state); if (sg) return sg;
    const q = F.tangQuote(state, commodityId, qty);
    if (!q.ok) return q;
    if (state.cash < q.total) return { ok: false, error: 'Không đủ tiền mặt (cần ' + fmt.money(q.total) + ').' };
    const c = F.commodity(commodityId);
    buyCash(state, q.total);
    const delivery = {
      id: nextId(state, 'dl'), commodityId, qty: q.qty, totalCost: q.total,
      quality: 62, freshness: 95, orderedDay: state.day, arriveDay: q.arriveDay,
      sellerName: 'Thương nhân Đường', kind: 'tang', risk: 0, barter: false,
    };
    state.deliveries.push(delivery);
    state.stats.tangBuys = (state.stats.tangBuys || 0) + 1;
    addLog(state, 'Mua ' + fmt.qty(q.qty) + ' ' + c.unit + ' ' + c.name.toLowerCase() + ' từ thương nhân Đường với ' + fmt.money(q.total) + ', giao kho sáng ngày ' + q.arriveDay + '.', 'info');
    return { ok: true, quote: q, delivery };
  }

  function opSellGuild(state, buyerId, qty, rng) {
    const sg = sideGuard(state); if (sg) return sg;
    const buyer = findGuildBuyer(state, buyerId);
    if (!buyer) return { ok: false, error: 'Không tìm thấy thương hội thu mua.' };
    const q = F.guildQuote(state, buyer, qty);
    if (!q.ok) return q;
    const taken = F.takeLots(state, buyer.commodityId, q.qty);
    if (taken.qty < q.qty - 1e-6) return { ok: false, error: 'Kho không đủ hàng để giao thương hội.' };
    cashIn(state, q.gross, 'revenueSide');
    pay(state, q.tax, 'tax');
    addCogs(state, taken.cost);
    buyer.sold = round2((buyer.sold || 0) + q.qty);
    state.stats.guildRevenue = Math.round((state.stats.guildRevenue || 0) + q.net);
    state.stats.guildSales = round2((state.stats.guildSales || 0) + q.qty);
    state.reputation.ho = clamp((state.reputation.ho || 0) + 0.4, 0, 100);
    const profit = q.net - taken.cost;
    addLog(state, 'Bán ' + fmt.qty(q.qty) + ' ' + q.unit + ' ' + q.name.toLowerCase() + ' cho ' + buyer.name + ': thu ròng ' + fmt.money(q.net) + ' (thuế ' + fmt.money(q.tax) + '), lãi gộp ' + fmt.money(profit) + '.', profit >= 0 ? 'good' : 'warn');
    return { ok: true, quote: q, profit, cogs: taken.cost, buyer };
  }

  /* ================= 9. Bán hàng ================= */
  function applyMarketImpact(state, regionId, commodityId, qty) {
    const idx = state.market[regionId][commodityId];
    const drop = Math.min(DATA.marketSellImpact, qty / DATA.marketSellImpactScale * DATA.marketSellImpact);
    state.market[regionId][commodityId] = round2(clamp(idx * (1 - drop), 0.68, 1.5));
  }

  function opLocalSell(state, commodityId, qty, rng) {
    const pid = pathIdOf(state);
    if (pid !== 'trade') return { ok: false, error: pid === 'side' ? 'Con đường Thương nhân người Hồ không mở chợ bán nông sản.' : 'Con đường Tửu lầu không mở chợ bán — chỉ thu mua nguyên liệu để nấu.' };
    const gm = morningBlocked(state); if (gm) return gm;
    const c = F.commodity(commodityId);
    const stats = F.inventoryStats(state, commodityId);
    qty = round2(qty);
    if (!(qty > 0)) return { ok: false, error: 'Số lượng phải lớn hơn 0.' };
    if (qty > stats.qty + 1e-9) return { ok: false, error: 'Trong kho chỉ còn ' + fmt.qty(stats.qty) + ' ' + c.unit + '.' };
    if (commodityId === 'ruou') return { ok: false, error: 'Rượu chỉ bán tại tửu lầu, không bán ở chợ.' };
    const home = state.homeRegion;
    // xem trước phẩm chất bình quân của phần hàng sắp bán
    const preview = peekLots(state, commodityId, qty);
    const quote = F.sellQuote(state, { commodityId, qty, quality: preview.quality, regionId: home });
    const taken = F.takeLots(state, commodityId, qty);
    cashIn(state, quote.gross, 'revenueTrade');
    pay(state, quote.tax, 'tax');
    addCogs(state, taken.cost);
    applyMarketImpact(state, home, commodityId, qty);
    const profit = quote.gross - quote.tax - taken.cost;
    addLog(state, 'Bán ' + fmt.qty(qty) + ' ' + c.unit + ' ' + c.name.toLowerCase() + ' tại Huyện thành: thu ' + fmt.money(quote.net) + ', lãi gộp ' + fmt.money(profit) + '.', profit >= 0 ? 'good' : 'warn');
    return { ok: true, quote, cogs: taken.cost, profit, qty, quality: preview.quality };
  }

  /* Xem trước phần lot sẽ lấy (không thay đổi kho) */
  function peekLots(state, commodityId, qty) {
    const lots = state.inventory[commodityId] || [];
    let remaining = qty, qSum = 0, fSum = 0, cost = 0, taken = 0;
    for (const lot of lots) {
      if (remaining <= 1e-9) break;
      const take = Math.min(lot.qty, remaining);
      qSum += take * lot.quality; fSum += take * lot.freshness;
      cost += lot.qty > 1e-9 ? lot.totalCost * take / lot.qty : 0;
      taken += take; remaining -= take;
    }
    return { qty: taken, quality: taken > 0 ? qSum / taken : 60, freshness: taken > 0 ? fSum / taken : 0, cost: Math.round(cost) };
  }

  /* ================= 8. Vận chuyển ================= */
  function opStartShipment(state, params, rng) {
    const pid = pathIdOf(state);
    if (pid !== 'trade') return { ok: false, error: pid === 'side' ? 'Con đường Thương nhân người Hồ không mở vận chuyển xa.' : 'Con đường Tửu lầu không mở vận chuyển xa.' };
    const quote = F.transportQuote(state, params, rng);
    if (!quote.ok) return quote;
    if (state.cash < quote.totalCost) return { ok: false, error: 'Không đủ tiền trả chi phí vận chuyển (' + fmt.money(quote.totalCost) + ').' };
    const c = F.commodity(quote.commodityId), r = F.region(quote.regionId), v = F.vehicle(quote.vehicleId);
    const taken = F.takeLots(state, quote.commodityId, quote.qty);
    if (taken.qty < quote.qty - 1e-6) return { ok: false, error: 'Kho không đủ hàng.' };
    let qSum = 0, fSum = 0;
    for (const ch of taken.chunks) { qSum += ch.qty * ch.quality; fSum += ch.qty * ch.freshness; }
    const quality = qSum / taken.qty, freshness = fSum / taken.qty;
    pay(state, quote.totalCost, 'transportCost');
    const shipment = {
      id: nextId(state, 'sh'), commodityId: quote.commodityId, regionId: quote.regionId, vehicleId: quote.vehicleId,
      qty: quote.qty, guards: quote.guards, daysTotal: quote.days, daysLeft: quote.days,
      lots: taken.chunks, basisCost: taken.cost, quality: round1(quality), freshness: round1(freshness),
      quote, createdAt: state.day, departDay: state.day, arriveDay: state.day + quote.days - 1,
      expectedSpoilage: quote.spoilageExpected, expectedTheft: quote.theftExpected,
      weather: quote.weather, theftRisk: quote.theftRisk, gas: 0,
    };
    state.shipments.push(shipment);
    addLog(state, 'Lập đơn vận chuyển ' + fmt.qty(quote.qty) + ' ' + c.unit + ' ' + c.name.toLowerCase() + ' đến ' + r.name + ' bằng ' + quote.vehicleCount + ' ' + v.name.toLowerCase() + ', ' + quote.days + ' ngày, phí ' + fmt.money(quote.totalCost) + '.', 'info');
    return { ok: true, quote, shipment };
  }

  function resolveShipment(state, shipment, rng) {
    const c = F.commodity(shipment.commodityId), r = F.region(shipment.regionId);
    const qty = shipment.qty;
    // rủi ro mất hàng (trộm cướp) và hao hụt dọc đường
    let theftQty = 0;
    const theftOccurred = rng() < shipment.theftRisk;
    if (theftOccurred) theftQty = qty * randRange(rng, 0.08, 0.32);
    const expFrac = clamp(shipment.quote.spoilageExpected / qty, 0, 0.9);
    let spoilQty = qty * expFrac * randRange(rng, 0.72, 1.32);
    spoilQty = clamp(spoilQty, 0, qty - theftQty);
    const lostQty = clamp(theftQty + spoilQty, 0, qty);
    const remainingQty = round2(Math.max(0, qty - lostQty));
    const cogs = remainingQty <= 1e-9 ? 0 : Math.min(shipment.basisCost, Math.round(shipment.basisCost * remainingQty / qty));
    const lossCost = shipment.basisCost - cogs;
    const unitPrice = F.sellPrice(state, r.id, c.id, shipment.quality);
    const gross = Math.round(remainingQty * unitPrice);
    const tax = Math.round(gross * r.taxRate);
    cashIn(state, gross, 'revenueTrade');
    pay(state, tax, 'tax');
    addCogs(state, cogs);
    addSpoilage(state, lossCost);
    applyMarketImpact(state, r.id, c.id, remainingQty);
    // uy tín giao hàng
    state.reputation.delivery = clamp(state.reputation.delivery + 1, 0, 100);
    state.reputation.carriers = clamp(state.reputation.carriers + 0.5, 0, 100);
    // giá trị đơn hàng (chỉ tính phần đã bán)
    const result = {
      id: shipment.id, day: state.day, departDay: shipment.departDay, commodityId: c.id, commodityName: c.name,
      regionId: r.id, regionName: r.name, qty, remainingQty: remainingQty, unitPrice, quality: shipment.quality,
      gross, tax, net: gross - tax, cogs, lossCost, spoilQty: round2(spoilQty), theftQty: round2(theftQty),
      theftOccurred, transportCost: shipment.quote.totalCost, profit: gross - tax - shipment.basisCost - shipment.quote.totalCost,
      days: shipment.daysTotal, vehicleCount: shipment.quote.vehicleCount, guardCount: shipment.guards,
    };
    state.shipmentsHistory.unshift(result);
    if (state.shipmentsHistory.length > 30) state.shipmentsHistory.length = 30;
    addLog(state, 'Đơn hàng đến ' + r.name + ': bán ' + fmt.qty(remainingQty) + '/' + fmt.qty(qty) + ' ' + c.unit + ' ' + c.name.toLowerCase() + ' tại ' + unitPrice + ' tiền, thu ' + fmt.money(gross - tax) +
      (theftOccurred ? ', bị mất ' + fmt.qty(theftQty) + ' ' + c.unit + ' do trộm cướp' : '') +
      ', hao hụt ' + fmt.qty(spoilQty) + '. Lãi đơn: ' + fmt.money(result.profit) + '.', result.profit >= 0 ? 'good' : 'bad');
    return result;
  }

  function opProcessShipments(state, rng) {
    const still = [], resolved = [];
    for (const s of state.shipments) {
      s.daysLeft -= 1;
      if (s.daysLeft <= 0) resolved.push(resolveShipment(state, s, rng));
      else still.push(s);
    }
    state.shipments = still;
    return resolved;
  }

  /* ================= Giao hàng đặt trước (đặt cọc, hỗ trợ vốn, hợp đồng) ================= */
  function autoSellOverflow(state, commodityId, overflow) {
    if (!overflow || overflow.qty <= 1e-9) return null;
    const c = F.commodity(commodityId);
    const quote = F.sellQuote(state, { commodityId, qty: overflow.qty, quality: overflow.quality, regionId: state.homeRegion });
    cashIn(state, quote.gross, 'revenueTrade');
    pay(state, quote.tax, 'tax');
    addCogs(state, overflow.totalCost);
    applyMarketImpact(state, state.homeRegion, commodityId, overflow.qty);
    addLog(state, 'Kho đầy nên tự động bán ' + fmt.qty(overflow.qty) + ' ' + c.unit + ' ' + c.name.toLowerCase() + ' tại Huyện thành, thu ' + fmt.money(quote.net) + '.', 'warn');
    return { quote, qty: overflow.qty };
  }
  function addGoodsWithOverflow(state, pending, lot) {
    const res = F.addLotWithCapacity(state, pending.commodityId, lot);
    if (res.overflow) autoSellOverflow(state, pending.commodityId, res.overflow);
    return res.added;
  }

  /* ================= Giao hàng của thương nhân & đóng chợ ================= */
  function opCloseMarket(state) {
    if (!isMorning(state)) return { ok: false, error: 'Chợ đã tan từ trước.' };
    state.phase = 'afternoon';
    addLog(state, 'Tan chợ phiên sáng. Thương nhân thu dọn sạp hàng, chợ búa vắng dần.', 'info');
    return { ok: true };
  }
  function opProcessDeliveries(state, rng) {
    const still = [], arrived = [];
    const H = DATA.ho || {};
    for (const d of state.deliveries || []) {
      if (d.arriveDay > state.day) { still.push(d); continue; }
      const c = F.commodity(d.commodityId);
      if (d.risk > 0 && rng() < d.risk) {
        const lossFrac = randRange(rng, H.lossMin || 0.10, H.lossMax || 0.25);
        const lostQty = round2(Math.min(d.qty * lossFrac, d.qty));
        const lossCost = d.qty > 1e-9 ? clamp(Math.round(d.totalCost * lostQty / d.qty), 0, d.totalCost) : 0;
        const keepQty = round2(Math.max(0, d.qty - lostQty));
        const keepCost = d.totalCost - lossCost;
        if (keepQty > 1e-9) {
          addGoodsWithOverflow(state, d, { qty: keepQty, totalCost: keepCost, quality: d.quality, freshness: d.freshness, boughtDay: state.day });
        }
        addSpoilage(state, lossCost);
        const r = {
          delivery: d, outcome: 'arrived_lost', commodityId: d.commodityId, qty: keepQty, lostQty, lossCost,
          totalCost: d.totalCost,
          text: 'Đoàn hàng của ' + d.sellerName + ' bị cướp dọc biên ải: mất ' + fmt.qty(lostQty) + ' ' + c.unit + ' ' + c.name.toLowerCase() + ' (giá trị ' + fmt.money(lossCost) + '), chỉ ' + fmt.qty(keepQty) + ' ' + c.unit + ' về tới kho (sáng ngày ' + state.day + ').',
        };
        arrived.push(r);
        addLog(state, r.text, 'bad');
        continue;
      }
      addGoodsWithOverflow(state, d, { qty: d.qty, totalCost: d.totalCost, quality: d.quality, freshness: d.freshness, boughtDay: state.day });
      const r = {
        delivery: d, outcome: 'arrived', commodityId: d.commodityId, qty: d.qty, totalCost: d.totalCost,
        lostQty: 0, lossCost: 0,
        text: 'Thương nhân ' + d.sellerName + ' giao ' + fmt.qty(d.qty) + ' ' + c.unit + ' ' + c.name.toLowerCase() + ' về kho (sáng ngày ' + state.day + ').',
      };
      arrived.push(r);
      addLog(state, r.text, 'good');
    }
    state.deliveries = still;
    return arrived;
  }

  function opProcessPending(state, rng) {
    const still = [], resolved = [];
    for (const p of state.pending) {
      if (p.dueDay > state.day) { still.push(p); continue; }
      const c = F.commodity(p.commodityId);
      if (p.mode === 'seasonal') {
        if (rng() < p.risk) {
          // mất mùa: mất tiền đặt cọc
          addSpoilage(state, p.paid);
          state.reputation.farmers = clamp(state.reputation.farmers - 1, 0, 100);
          const r = { pending: p, outcome: 'crop_failure', text: 'Mất mùa! ' + p.sellerName + ' không giao được ' + fmt.qty(p.qty) + ' ' + c.unit + ' ' + c.name.toLowerCase() + ', mất tiền cọc ' + fmt.money(p.paid) + '.' };
          resolved.push(r);
          addLog(state, r.text, 'bad');
          continue;
        }
        if (state.cash < p.dueAmount) {
          addSpoilage(state, p.paid);
          state.reputation.payment = clamp(state.reputation.payment - 6, 0, 100);
          state.reputation.farmers = clamp(state.reputation.farmers - 5, 0, 100);
          const r = { pending: p, outcome: 'default', text: 'Không đủ tiền nhận hàng đặt cọc (' + fmt.money(p.dueAmount) + ')! Mất cọc ' + fmt.money(p.paid) + ', uy tín thanh toán và uy tín với nông dân giảm.' };
          resolved.push(r); addLog(state, r.text, 'bad');
          continue;
        }
        buyCash(state, p.dueAmount);
        addGoodsWithOverflow(state, p, { qty: p.qty, totalCost: p.paid + p.dueAmount, quality: p.quality, freshness: p.freshness, boughtDay: state.day });
        state.reputation.payment = clamp(state.reputation.payment + 1, 0, 100);
        state.reputation.farmers = clamp(state.reputation.farmers + 1, 0, 100);
        const r = { pending: p, outcome: 'delivered', text: 'Nhận hàng đặt cọc: ' + fmt.qty(p.qty) + ' ' + c.unit + ' ' + c.name.toLowerCase() + ' từ ' + p.sellerName + ', trả nốt ' + fmt.money(p.dueAmount) + '.' };
        resolved.push(r); addLog(state, r.text, 'good');
      } else if (p.mode === 'support') {
        addGoodsWithOverflow(state, p, { qty: p.qty, totalCost: p.paid, quality: p.quality, freshness: p.freshness, boughtDay: state.day });
        const r = { pending: p, outcome: 'delivered', text: 'Nông dân ' + p.sellerName + ' giao hàng hỗ trợ vốn: ' + fmt.qty(p.qty) + ' ' + c.unit + ' ' + c.name.toLowerCase() + ' vào kho.' };
        resolved.push(r); addLog(state, r.text, 'good');
      } else if (p.mode === 'contract') {
        if (state.cash < p.dueAmount) {
          state.reputation.payment = clamp(state.reputation.payment - 5, 0, 100);
          state.reputation.farmers = clamp(state.reputation.farmers - 3, 0, 100);
          state.reputation.merchant = clamp(state.reputation.merchant - 1, 0, 100);
          const r = { pending: p, outcome: 'default', text: 'Vỡ hợp đồng đợt ' + p.installment + '/' + p.installments + ' với ' + p.sellerName + ': không đủ ' + fmt.money(p.dueAmount) + '. Uy tín giảm.' };
          resolved.push(r); addLog(state, r.text, 'bad');
          continue;
        }
        buyCash(state, p.dueAmount);
        addGoodsWithOverflow(state, p, { qty: p.qty, totalCost: p.dueAmount, quality: p.quality, freshness: p.freshness, boughtDay: state.day });
        state.reputation.payment = clamp(state.reputation.payment + 1, 0, 100);
        state.reputation.farmers = clamp(state.reputation.farmers + 1, 0, 100);
        const r = { pending: p, outcome: 'delivered', text: 'Nhận đợt ' + p.installment + '/' + p.installments + ' hợp đồng với ' + p.sellerName + ': ' + fmt.qty(p.qty) + ' ' + c.unit + ' ' + c.name.toLowerCase() + ', trả ' + fmt.money(p.dueAmount) + '.' };
        resolved.push(r); addLog(state, r.text, 'good');
      }
    }
    state.pending = still;
    return resolved;
  }

  /* ================= 14. Nấu rượu ================= */
  function opStartBrew(state, params, rng) {
    const rb = restaurantBlocked(state); if (rb) return rb;
    const q = F.brewQuote(state, params);
    if (!q.ok) return q;
    const extras = q.yeastCost + q.fuel + q.labor + q.jars + q.cellar;
    if (state.cash < extras) return { ok: false, error: 'Không đủ tiền mặt trả chi phí phụ (men, nhiên liệu, bình, công): cần ' + fmt.money(extras) + '.' };
    const taken = F.takeLots(state, q.grainId, q.size);
    if (taken.qty < q.size - 1e-6) return { ok: false, error: 'Kho không đủ ' + q.grainName.toLowerCase() + '.' };
    const totalCost = taken.cost + extras;
    state.cash -= extras; state.ledger.cashOut += extras;
    const b = DATA.brewing;
    const chef = F.avgChefSkill(state);
    const yeast = b.yeasts.find(y => y.id === q.yeastId);
    const strength = clamp(round1(b.baseStrength + yeast.bonus + q.ageDays * b.ageBonusPerDay + (chef - 50) * 0.25 - rng() * b.errorMax), b.minStrength, b.maxStrength);
    const brew = {
      id: nextId(state, 'brew'), grainId: q.grainId, grainName: q.grainName, size: q.size,
      yeastId: q.yeastId, yeastName: q.yeastName, ageDays: q.ageDays, daysLeft: q.ageDays,
      yieldVats: q.yieldVats, strength, totalCost, costPerVat: round1(totalCost / q.yieldVats),
      startedDay: state.day, readyDay: state.day + q.ageDays - 1, extrasCost: extras,
    };
    state.brews.push(brew);
    state.stats.brewsStarted = (state.stats.brewsStarted || 0) + 1;
    addLog(state, 'Bắt đầu ủ mẻ ' + q.grainName.toLowerCase() + ' ' + q.size + ' đấu bằng ' + q.yeastName.toLowerCase() + ', ủ ' + q.ageDays + ' ngày, dự kiến ' + q.yieldVats + ' vò. Ngày ' + brew.readyDay + ' có rượu.', 'info');
    return { ok: true, brew };
  }

  /* ================= 10–13. Tửu lầu ================= */
  function opToggleDish(state, dishId, enabled) {
    const rb = restaurantBlocked(state); if (rb) return rb;
    const d = F.dish(dishId); const m = state.restaurant.menu[dishId];
    if (!d || !m) return { ok: false, error: 'Món không tồn tại.' };
    if (enabled && (state.restaurant.level || 1) < d.level) return { ok: false, error: 'Món này cần tửu lầu cấp ' + d.level + '.' };
    m.enabled = !!enabled;
    return { ok: true };
  }
  function opSetDishPrice(state, dishId, price) {
    const rb = restaurantBlocked(state); if (rb) return rb;
    const m = state.restaurant.menu[dishId];
    if (!m) return { ok: false, error: 'Món không tồn tại.' };
    price = Math.round(Number(price));
    if (!(price >= 1 && price <= 999)) return { ok: false, error: 'Giá món phải từ 1 đến 999 tiền.' };
    m.price = price;
    return { ok: true };
  }
  function opSetWinePrice(state, price) {
    const rb = restaurantBlocked(state); if (rb) return rb;
    price = Math.round(Number(price));
    if (!(price >= 1 && price <= 999)) return { ok: false, error: 'Giá rượu phải từ 1 đến 999 tiền.' };
    state.restaurant.winePrice = price;
    return { ok: true };
  }
  function opAddTable(state) {
    const rb = restaurantBlocked(state); if (rb) return rb;
    const lv = F.restaurantLevel(state);
    if (state.restaurant.tables >= lv.maxTables) return { ok: false, error: 'Đã đạt số bàn tối đa của cấp ' + lv.level + ' (' + lv.maxTables + ' bàn). Hãy nâng cấp tửu lầu.' };
    const cost = DATA.restaurant.tableCost;
    if (state.cash < cost) return { ok: false, error: 'Không đủ tiền mặt (' + fmt.money(cost) + ').' };
    pay(state, cost, 'otherCost');
    state.restaurant.tables += 1;
    addLog(state, 'Kê thêm một bộ bàn ghế (' + fmt.money(cost) + '). Tửu lầu có ' + state.restaurant.tables + ' bàn.', 'info');
    return { ok: true };
  }
  function opUpgradeRestaurant(state) {
    const rb = restaurantBlocked(state); if (rb) return rb;
    const cur = F.restaurantLevel(state);
    const next = DATA.restaurant.levels.find(l => l.level === cur.level + 1);
    if (!next) return { ok: false, error: 'Tửu lầu đã đạt cấp cao nhất.' };
    if (state.restaurant.reputation < next.repReq) return { ok: false, error: 'Cần danh tiếng ≥ ' + next.repReq + ' để nâng cấp (hiện ' + Math.round(state.restaurant.reputation) + ').' };
    if (state.cash < next.upgradeCost) return { ok: false, error: 'Không đủ tiền mặt (' + fmt.money(next.upgradeCost) + ').' };
    pay(state, next.upgradeCost, 'otherCost');
    state.restaurant.level = next.level;
    addLog(state, 'Nâng cấp tửu lầu lên cấp ' + next.level + ' — ' + next.name + '! Mở khóa thêm món, bàn và nhân sự.', 'good');
    return { ok: true };
  }
  function opCleanRestaurant(state) {
    const rb = restaurantBlocked(state); if (rb) return rb;
    const R = DATA.restaurant;
    if (state.cash < R.cleanCost) return { ok: false, error: 'Không đủ tiền thuê người dọn dẹp.' };
    pay(state, R.cleanCost, 'restaurantCost');
    state.restaurant.cleanliness = clamp(state.restaurant.cleanliness + R.cleanGain, 0, 100);
    addLog(state, 'Dọn dẹp tửu lầu: mức sạch sẽ tăng lên ' + Math.round(state.restaurant.cleanliness) + '/100.', 'info');
    return { ok: true };
  }
  function opHireStaff(state, role, candidateId) {
    const rb = restaurantBlocked(state); if (rb) return rb;
    const R = DATA.restaurant, lv = F.restaurantLevel(state);
    const list = role === 'chef' ? state.restaurant.chefs : state.restaurant.servers;
    const max = role === 'chef' ? lv.maxChefs : lv.maxServers;
    if (list.length >= max) return { ok: false, error: 'Đã đủ ' + (role === 'chef' ? 'đầu bếp' : 'nhân viên phục vụ') + ' theo cấp tửu lầu (' + max + '). Nâng cấp để thuê thêm.' };
    const pool = state.staffPool[role] || [];
    const idx = pool.findIndex(c => c.id === candidateId);
    if (idx < 0) return { ok: false, error: 'Ứng viên không còn.' };
    const c = pool.splice(idx, 1)[0];
    list.push(c);
    addLog(state, 'Thuê ' + c.name + ' (kỹ năng ' + c.skill + ', lương ' + fmt.money(c.wage) + '/ngày).', 'info');
    return { ok: true };
  }
  function opFireStaff(state, role, staffId) {
    const rb = restaurantBlocked(state); if (rb) return rb;
    const list = role === 'chef' ? state.restaurant.chefs : state.restaurant.servers;
    const idx = list.findIndex(c => c.id === staffId);
    if (idx < 0) return { ok: false, error: 'Không tìm thấy nhân sự.' };
    const c = list.splice(idx, 1)[0];
    addLog(state, 'Cho ' + c.name + ' nghỉ việc.', 'warn');
    return { ok: true };
  }
  function opUpgradeWarehouse(state) {
    const W = DATA.warehouse;
    if (state.warehouse.capacity + W.upgradeAmount > W.maxCapacity) return { ok: false, error: 'Kho đã đạt sức chứa tối đa.' };
    if (state.cash < W.upgradeCost) return { ok: false, error: 'Không đủ tiền mặt (' + fmt.money(W.upgradeCost) + ').' };
    pay(state, W.upgradeCost, 'otherCost');
    state.warehouse.capacity += W.upgradeAmount;
    addLog(state, 'Mở rộng kho thêm ' + W.upgradeAmount + ' đơn vị khối lượng (tổng ' + state.warehouse.capacity + ').', 'info');
    return { ok: true };
  }
  function opMaintainWarehouse(state) {
    const W = DATA.warehouse;
    if (state.warehouse.condition >= 100 && state.warehouse.security >= 100) return { ok: false, error: 'Kho đang ở tình trạng tốt nhất.' };
    if (state.cash < W.maintainCost) return { ok: false, error: 'Không đủ tiền mặt (' + fmt.money(W.maintainCost) + ').' };
    pay(state, W.maintainCost, 'otherCost');
    state.warehouse.condition = clamp(state.warehouse.condition + W.maintainCondition, 0, 100);
    state.warehouse.security = clamp(state.warehouse.security + W.maintainSecurity, 0, 100);
    addLog(state, 'Tu sửa kho: điều kiện bảo quản ' + Math.round(state.warehouse.condition) + '/100, an ninh ' + Math.round(state.warehouse.security) + '/100.', 'info');
    return { ok: true };
  }

  /* ================= Khế ước chi nhánh (v3.0) ================= */
  function finishCovenant(state, cov, action, finalStats) {
    const b = branchStore(state);
    const idx = b.covenants.findIndex(c => c.id === cov.id);
    if (idx < 0) return null;
    b.covenants.splice(idx, 1);
    const B = DATA.branches || {};
    const cooldownDays = (B.unlock && B.unlock.cooldownDays) || 0;
    const locked = state.day < (cov.lockInDay || 0);
    const held = Math.max(0, Math.round(cov.depositHeld || 0));
    const refund = action === 'closed' && !locked ? held : 0;
    const forfeited = held - refund;
    if (refund > 0) cashIn(state, refund, 'depositRefund');
    if (forfeited > 0) state.ledger.branchCost += forfeited; // bút toán xóa tài sản cọc, không phải dòng tiền
    cov.depositHeld = 0; cov.active = false;
    if (action === 'closed') b.totalClosed = (b.totalClosed || 0) + 1;
    else b.totalBreached = (b.totalBreached || 0) + 1;
    if (cooldownDays > 0) b.cooldowns[cov.siteId] = state.day + cooldownDays;
    b.history.unshift({
      id: cov.id, siteId: cov.siteId, typeId: cov.typeId, signedDay: cov.signedDay, closedDay: state.day,
      action, locked, deposit: cov.deposit || 0, refunded: refund, forfeited,
      lastStats: finalStats || cov.lastStats || null,
    });
    if (b.history.length > 30) b.history.length = 30;
    addLog(state, action === 'closed'
      ? 'Chấm dứt khế ước chi nhánh tại ' + ((F.branchSite(cov.siteId) || {}).name || cov.siteId) + ': ' + (refund > 0 ? 'hoàn cọc ' + fmt.money(refund) : 'mất cọc ' + fmt.money(forfeited)) + '.'
      : 'Khế ước chi nhánh tại ' + ((F.branchSite(cov.siteId) || {}).name || cov.siteId) + ' bị chấm dứt do vi phạm: mất cọc ' + fmt.money(forfeited) + '.', action === 'closed' ? 'info' : 'bad');
    return { action, locked, refunded: refund, forfeited, cooldownUntil: b.cooldowns[cov.siteId] || 0, covenant: cov, lastStats: finalStats || cov.lastStats || null };
  }

  function opSignBranch(state, siteId, typeId) {
    const rb = branchBlocked(state); if (rb) return rb;
    const elig = F.branchEligibility(state, siteId, typeId);
    if (!elig.ok) return { ok: false, error: elig.error };
    const terms = elig.terms;
    if (state.cash < terms.upfront) return { ok: false, error: 'Không đủ tiền mặt ký khế ước (cần ' + fmt.money(terms.upfront) + ').' };
    const b = branchStore(state);
    if (terms.openingCost > 0) pay(state, terms.openingCost, 'branchCost');
    if (terms.deposit > 0) pay(state, terms.deposit, 'depositOut');
    const cov = {
      id: nextId(state, 'br'), siteId: terms.site.id, typeId: terms.type.id,
      signedDay: state.day, lockInDay: state.day + terms.lockInDays,
      deposit: terms.deposit, depositHeld: terms.deposit, strikes: 0, active: true, lastStats: null,
    };
    b.covenants.push(cov);
    b.totalSigned = (b.totalSigned || 0) + 1;
    delete b.cooldowns[terms.site.id];
    state.stats.branchesSigned = (state.stats.branchesSigned || 0) + 1;
    addLog(state, 'Ký ' + terms.type.name + ' tại ' + terms.site.name + ': cọc ' + fmt.money(terms.deposit) + ', phí mở ' + fmt.money(terms.openingCost) + '. Khóa ' + terms.lockInDays + ' ngày, có thể chấm dứt từ ngày ' + cov.lockInDay + '.', 'good');
    return { ok: true, covenant: cov, terms, eligibility: elig };
  }

  function opTerminateBranch(state, covenantId) {
    const rb = branchBlocked(state); if (rb) return rb;
    const b = branchStore(state);
    const cov = b.covenants.find(c => c.id === covenantId && c.active !== false);
    if (!cov) return { ok: false, error: 'Không tìm thấy khế ước chi nhánh đang hiệu lực.' };
    const res = finishCovenant(state, cov, 'closed');
    return Object.assign({ ok: true }, res);
  }

  function branchNight(state, rng) {
    if (pathIdOf(state) !== 'tavern') return [];
    const b = branchStore(state);
    const B = DATA.branches || {};
    const maxStrikes = (B.unlock && B.unlock.maxStrikes) || 3;
    const variance = B.forecastVariance != null ? B.forecastVariance : 0.14;
    const events = [];
    for (const cov of b.covenants.slice()) {
      if (cov.active === false) continue;
      const site = F.branchSite(cov.siteId), type = F.branchType(cov.typeId);
      if (!site || !type) continue;
      const terms = F.branchTerms(state, site, type);
      const std = F.branchStandard(state, site, type);
      const stats = {
        day: state.day, siteId: site.id, typeId: type.id, siteName: site.name, typeName: type.name,
        open: false, guests: 0, seats: terms.seats, potential: 0, revenue: 0, rent: 0, wages: 0,
        localCost: 0, serviceCost: 0, share: 0, brandFee: 0, totalCost: 0, net: 0,
        strikes: cov.strikes || 0, beforeStrikes: cov.strikes || 0, terminated: false, terminatedReason: null,
        forfeitedDeposit: 0, refundedDeposit: 0, byDish: {}, notes: [],
      };
      let fixedPaid = 0;
      if (terms.operating) {
        if (terms.rent > 0) { pay(state, terms.rent, 'branchCost'); stats.rent = terms.rent; fixedPaid += terms.rent; }
        if (terms.wages > 0) { pay(state, terms.wages, 'branchCost'); stats.wages = terms.wages; fixedPaid += terms.wages; }
      }
      if (!std.passed) {
        cov.strikes = (cov.strikes || 0) + 1;
        stats.strikes = cov.strikes;
        stats.totalCost = fixedPaid; stats.net = fixedPaid > 0 ? -fixedPaid : 0;
        stats.notes.push('Không đạt chuẩn: cần ' + std.reqMenu + ' món đang bán và điểm TB ≥ ' + std.reqScore + ' (hiện ' + std.count + ' món, điểm TB ' + (std.count ? std.avgScore.toFixed(1) : '—') + ').');
        if (cov.strikes >= maxStrikes) {
          const res = finishCovenant(state, cov, 'breached', stats);
          stats.terminated = true; stats.terminatedReason = 'strikes';
          stats.forfeitedDeposit = res.forfeited;
          stats.totalCost += res.forfeited; stats.net -= res.forfeited;
          stats.notes.push('Vi phạm chuẩn ' + maxStrikes + ' đêm liên tiếp — khế ước bị chấm dứt, mất cọc ' + fmt.money(res.forfeited) + '.');
          state.reputation.payment = clamp((state.reputation.payment || 0) - 4, 0, 100);
          state.restaurant.reputation = clamp((state.restaurant.reputation || 0) - 2, 0, 100);
          const ev = Object.assign({ id: nextId(state, 'brEv'), type: 'breached', covenantId: cov.id, message: stats.notes[stats.notes.length - 1] }, stats);
          events.push(ev);
        } else {
          cov.lastStats = stats;
          const ev = Object.assign({ id: nextId(state, 'brEv'), type: 'strike', covenantId: cov.id, message: 'Chi nhánh ' + site.name + ' không đạt chuẩn (' + stats.strikes + '/' + maxStrikes + '): đêm nay không mở cửa' + (fixedPaid > 0 ? ', vẫn trả thuê + lương ' + fmt.money(fixedPaid) : ', không phát sinh phí thương hiệu') + '.' }, stats);
          addLog(state, ev.message, 'warn');
          events.push(ev);
        }
        continue;
      }
      cov.strikes = 0;
      if (!terms.operating) {
        const fee = terms.brandFee || 0;
        if (fee > 0) cashIn(state, fee, 'revenueBranch');
        stats.open = true; stats.brandFee = fee; stats.revenue = fee; stats.net = fee;
        stats.notes.push('Đối tác tự vận hành chi nhánh; phí thương hiệu tính theo danh tiếng quán.');
        cov.lastStats = stats;
        state.stats.branchRevenue = (state.stats.branchRevenue || 0) + fee;
        state.stats.branchBrandFees = (state.stats.branchBrandFees || 0) + fee;
        state.stats.branchNights = (state.stats.branchNights || 0) + 1;
        const ev = Object.assign({ id: nextId(state, 'brEv'), type: 'brandfee', covenantId: cov.id, message: 'Chi nhánh nhượng quyền ' + site.name + ' đạt chuẩn: nhận phí thương hiệu ' + fmt.money(fee) + '.' }, stats);
        addLog(state, ev.message, 'good');
        events.push(ev);
        continue;
      }
      // Chi nhánh tự vận hành: khách ăn tối, lấy nguyên liệu từ kho chung, thiếu thì mua tại chỗ.
      const est = F.branchGuestEstimate(state, site, type, std.menu);
      const g = clamp(Math.round(est.potential * randRange(rng, 1 - variance, 1 + variance)), 0, terms.seats);
      const items = std.items;
      let revenue = 0, localCost = 0;
      const byDish = {};
      const openForGuests = g > 0 && items.length > 0;
      stats.potential = est.potential;
      stats.open = openForGuests;
      stats.guests = openForGuests ? g : 0;
      if (openForGuests) {
        for (let i = 0; i < g; i++) {
          const chosen = pickWeighted(rng, items, it => it.appeal);
          revenue += chosen.price;
          byDish[chosen.id] = (byDish[chosen.id] || 0) + 1;
          for (const ing in chosen.dish.ingredients) {
            const need = chosen.dish.ingredients[ing];
            const taken = F.takeLots(state, ing, need);
            if (taken.cost > 0) addCogs(state, taken.cost);
            const shortQty = Math.max(0, need - taken.qty);
            if (shortQty > 1e-9) {
              const cost = Math.round(shortQty * F.branchLocalPrice(state, site, ing));
              if (cost > 0) { pay(state, cost, 'branchCost'); localCost += cost; }
            }
          }
        }
      }
      if (revenue > 0) cashIn(state, revenue, 'revenueBranch');
      const serviceCost = Math.round(stats.guests * (site.servicePerGuest || 0));
      if (serviceCost > 0) pay(state, serviceCost, 'branchCost');
      const share = Math.round(revenue * (terms.shareRate || 0));
      if (share > 0) pay(state, share, 'branchCost');
      stats.revenue = revenue; stats.localCost = localCost; stats.serviceCost = serviceCost; stats.share = share; stats.byDish = byDish;
      stats.totalCost = fixedPaid + localCost + serviceCost + share;
      stats.net = revenue - stats.totalCost;
      stats.notes.push('Doanh thu ' + fmt.money(revenue) + ' từ ' + stats.guests + ' khách (giá món TB ' + fmt.money(std.avgTicket) + ').');
      if (localCost > 0) stats.notes.push('Kho chung thiếu nguyên liệu — chi nhánh mua tại chỗ ' + fmt.money(localCost) + '.');
      if (stats.guests >= terms.seats && est.potential > terms.seats) stats.notes.push('Chi nhánh chật kín chỗ (' + terms.seats + ' chỗ) — khách tiềm năng ' + est.potential + ', nên mở rộng hoặc chọn địa điểm lớn hơn.');
      cov.lastStats = stats;
      state.stats.branchRevenue = (state.stats.branchRevenue || 0) + revenue;
      state.stats.branchNights = (state.stats.branchNights || 0) + 1;
      const ev = Object.assign({ id: nextId(state, 'brEv'), type: 'operating', covenantId: cov.id, message: site.name + ': ' + stats.guests + ' khách, doanh thu ' + fmt.money(revenue) + ', chi phí ' + fmt.money(stats.totalCost) + ', lãi ' + fmt.money(stats.net) + '.' }, stats);
      addLog(state, ev.message, stats.net >= 0 ? 'good' : 'warn');
      events.push(ev);
    }
    return events;
  }

  /* ================= Mô phỏng một ngày tửu lầu ================= */
  function makeCustomer(state, rng, isRegular, typeId) {
    const types = DATA.customerTypes;
    const t = typeId ? types.find(x => x.id === typeId) : pickWeighted(rng, types, x => x.weight);
    const reg = F.region(state.homeRegion);
    const name = DATA.customerNames[Math.floor(rng() * DATA.customerNames.length)];
    return {
      id: nextId(state, 'kh'), name, type: t.id, typeName: t.name, han: t.han,
      spend: Math.round(randRange(rng, t.spendMin, t.spendMax)),
      prefStrength: round1(randRange(rng, t.prefMin, t.prefMax)),
      budget: 0, favorite: randInt(rng, 0, 8), visits: 0, isRegular: !!isRegular,
      returnChance: 0, recommendChance: 0, lastVisitDay: 0, lastSatisfaction: 0,
    };
  }

  function restaurantDay(state, rng) {
    const R = state.restaurant, lv = F.restaurantLevel(state);
    const reg = F.region(state.homeRegion);
    const fixed = {
      rent: lv.rent + Math.max(0, R.tables - DATA.restaurant.startTables) * DATA.restaurant.extraTableRent,
      wages: (R.chefs || []).reduce((s, c) => s + c.wage, 0) + (R.servers || []).reduce((s, c) => s + c.wage, 0),
    };
    pay(state, fixed.rent, 'restaurantCost');
    pay(state, fixed.wages, 'laborCost');
    const stats = {
      open: false, guestsTotal: 0, guestsNew: 0, guestsReturning: 0, unserved: 0, dishServings: 0,
      wineVats: 0, revenueFood: 0, revenueWine: 0, ingredientCost: 0, fuelCost: 0, avgSat: 0, avgFav: 0,
      recommended: 0, satisfied: 0, wordOfMouth: 0, repDelta: 0, beforeRep: R.reputation, afterRep: R.reputation,
      byDish: {}, byType: {}, wineOrders: 0, avgWineScore: 0, fixedRent: fixed.rent, fixedWages: fixed.wages,
      menuAvgScore: 0, guestsPotential: 0, cleanlinessBefore: R.cleanliness, cleanlinessAfter: R.cleanliness,
      notes: [],
    };
    const menu = F.menuSummary(state);
    stats.menuAvgScore = menu.avgScore || 0;
    const est = F.estimateGuests(state, menu);
    stats.guestsPotential = est.potential;

    if (est.menuEmpty || !(R.chefs || []).length || !(R.tables > 0)) {
      if (est.menuEmpty) stats.notes.push('Thực đơn trống — không có khách nào được phục vụ.');
      if (!(R.chefs || []).length) stats.notes.push('Chưa có đầu bếp — bếp lạnh tanh.');
      R.lastDayStats = stats;
      // vẫn hao sạch sẽ và hết truyền miệng
      R.cleanliness = clamp(R.cleanliness - DATA.restaurant.cleanlinessDecay, 20, 100);
      R.wordOfMouth = 0;
      stats.cleanlinessAfter = R.cleanliness;
      state.ledger.stats = stats;
      return stats;
    }
    stats.open = true;

    // 1) Khách quen quay lại
    const N = est.guests;
    const returningPool = [];
    for (const c of state.customers) {
      const p = clamp((c.returnChance || 0) / 100, 0.05, 0.95);
      if (rng() < p) returningPool.push(c);
    }
    returningPool.sort((a, b) => b.favorite - a.favorite);
    const returning = returningPool.slice(0, N);
    const returningIds = new Set(returning.map(c => c.id));
    const guests = returning.map(c => Object.assign({}, c, { isRegular: true }));
    const newCount = Math.max(0, N - guests.length);
    for (let i = 0; i < newCount; i++) guests.push(makeCustomer(state, rng, false));

    // 2) Chuẩn bị thông tin món & phục vụ
    const dishInfo = {};
    for (const id in R.menu) {
      const m = R.menu[id]; const d = F.dish(id);
      if (!m.enabled || !d || R.level < d.level) continue;
      const refPrice = d.basePrice * reg.priceFactor;
      const bd = F.dishScoreBreakdown(state, d);
      dishInfo[id] = {
        id, dish: d, price: m.price, refPrice, ratio: m.price / refPrice, score: bd.score,
        appeal: Math.pow(bd.score / 100, 2) / Math.pow(Math.max(0.2, m.price / refPrice), 1.3),
      };
    }
    function dishAvailable(id) { return F.maxServingsOfDish(state, id) >= 1; }

    const avgServer = F.avgServerSkill(state);
    const serverCap = Math.max(1, (R.servers || []).length) * 18;
    let serviceScore = avgServer;
    if (N > serverCap) serviceScore -= Math.min(40, (N - serverCap) * 2.5);
    else if (serverCap >= N * 1.4) serviceScore += 5;
    if (!(R.servers || []).length) { serviceScore = 20; stats.notes.push('Không có nhân viên phục vụ — khách phải tự bưng bát.'); }
    serviceScore = clamp(serviceScore, 10, 100);
    const ambience = clamp(lv.ambienceBase + Math.max(0, R.tables - 5) * 1.2, 0, 100);
    const waitScore = clamp(100 - Math.max(0, N - serverCap * 1.25) * 3, 35, 100);
    const hygiene = clamp(R.cleanliness, 0, 100);
    const winePrice = R.winePrice || 40;

    let satSum = 0, favSum = 0, servedCount = 0, repos = 0, satisfied = 0, recSum = 0;
    let newFavSum = 0, newCountStat = 0, retFavSum = 0, retCountStat = 0;
    let ingredientCost = 0, fuelServings = 0, wineCost = 0;
    const newRegulars = [];
    let wineScoreSum = 0, wineOrders = 0;

    for (const g of guests) {
      const before = stats.guestsTotal; stats.guestsTotal = before + 1;
      // chọn món
      const options = [];
      for (const id in dishInfo) {
        const di = dishInfo[id];
        if (!dishAvailable(id)) continue;
        g.budget = 22 + g.spend * 0.78 + (g.isRegular ? 6 : 0);
        if (di.price > g.budget) continue;
        options.push(di);
      }
      let sat, newFav;
      if (!options.length) {
        stats.unserved++;
        sat = 18 + rng() * 8;
        newFav = clamp((g.favorite || 0) - 4 + (sat - 50) / 5, 0, 100);
        const noteNoDish = 'Có khách vào quán nhưng hết món phù hợp hoặc không đủ nguyên liệu.';
        if (!stats.notes.includes(noteNoDish)) stats.notes.push(noteNoDish);
      } else {
        const chosen = pickWeighted(rng, options, o => o.appeal);
        // tiêu hao nguyên liệu
        let costForDish = 0;
        for (const ing in chosen.dish.ingredients) {
          const taken = F.takeLots(state, ing, chosen.dish.ingredients[ing]);
          costForDish += taken.cost;
        }
        addCogs(state, costForDish);
        ingredientCost += costForDish;
        fuelServings++;
        stats.dishServings++;
        stats.revenueFood += chosen.price;
        cashIn(state, chosen.price, 'revenueFood');
        stats.byDish[chosen.id] = (stats.byDish[chosen.id] || 0) + 1;

        const priceScore = clamp(100 - (chosen.ratio - 1) * 130, 0, 100);

        // rượu
        let wineBonus = 0, tasteMatch = 0;
        const wineStock = state.wines.filter(w => w.qty > 0);
        if (wineStock.length) {
          const baseChance = 0.5 * (0.35 + g.spend / 100 * 0.65) * clamp(1.25 - winePrice / 40 * 0.6, 0.1, 1.2);
          if (rng() < baseChance) {
            let best = null, bestScore = -1;
            for (const w of wineStock) {
              const sc = clamp(100 - Math.abs(w.strength - g.prefStrength) * 2, 0, 100);
              if (sc > bestScore) { bestScore = sc; best = w; }
            }
            if (best) {
              const cost = best.qty <= 1 + 1e-9 ? best.totalCost : Math.min(best.totalCost, Math.round(best.totalCost / best.qty));
              best.qty -= 1; best.totalCost -= cost;
              if (best.qty <= 1e-9) state.wines = state.wines.filter(w => w.id !== best.id);
              addCogs(state, cost);
              wineCost += cost;
              stats.revenueWine += winePrice;
              stats.wineVats++;
              wineOrders++; wineScoreSum += bestScore;
              cashIn(state, winePrice, 'revenueWine');
              wineBonus = (bestScore - 70) * 0.15;
              tasteMatch = clamp((bestScore - 60) / 20, -3, 3);
              g.wineDrink = { name: best.name, strength: best.strength, score: bestScore, price: winePrice };
            }
          }
        }

        sat = (chosen.score * DATA.satisfactionWeights.dish) + (priceScore * DATA.satisfactionWeights.price) +
          (serviceScore * DATA.satisfactionWeights.service) + (ambience * DATA.satisfactionWeights.ambience) +
          (hygiene * DATA.satisfactionWeights.hygiene) + (waitScore * DATA.satisfactionWeights.wait) + wineBonus;
        sat = clamp(sat, 0, 100);
        const oldFav = g.isRegular ? g.favorite : (g.favorite || 0);
        const regularBonus = g.isRegular ? 1 : 0;
        const incident = sat < 30 ? 4 : 0;
        newFav = clamp(oldFav + (sat - 50) / 5 + tasteMatch + regularBonus - incident, 0, 100);
      }
      servedCount++; satSum += sat; favSum += newFav;
      if (g.isRegular) { retCountStat++; retFavSum += g.favorite; }
      else { newCountStat++; newFavSum += g.favorite; }
      const rec = clamp((sat - 50) * 1.6 + newFav * 0.3, 0, 100);
      recSum += rec;
      if (sat >= 70) satisfied++;
      const repDelta = Math.round((sat - 50) / 4);
      repos += repDelta;
      stats.byType[g.type] = (stats.byType[g.type] || 0) + 1;

      // cập nhật khách quen
      g.favorite = round1(newFav);
      g.lastSatisfaction = round1(sat);
      g.returnChance = clamp(g.favorite * 0.55 + sat * 0.35 + (g.isRegular ? 4 : 0), 0, 100);
      g.recommendChance = rec;
      g.lastVisitDay = state.day;
      if (!g.isRegular) {
        g.visits = 1;
        if (sat >= DATA.restaurant.regularMinSat && g.favorite >= DATA.restaurant.regularFavorite) {
          const chance = clamp((g.favorite - 60) / 100 + (sat - 70) / 150, 0, 0.85);
          if (rng() < chance) {
            g.id = nextId(state, 'kh');
            newRegulars.push(pruneGuestForSave(g));
          }
        }
      }
      if (g.isRegular && returningIds.has(g.id)) {
        const idx = state.customers.findIndex(c => c.id === g.id);
        if (idx >= 0) {
          if (g.favorite < 45) state.customers.splice(idx, 1); // khách quen thất vọng bỏ đi
          else state.customers[idx] = pruneGuestForSave(g);
        }
      }
      g.returnChance = round1(g.returnChance);
    }
    // gộp khách quen mới
    for (const nr of newRegulars) state.customers.push(nr);
    // dọn khách quen cũ không ghé lâu & giới hạn số lượng
    state.customers = state.customers.filter(c => state.day - c.lastVisitDay <= 10 && c.favorite >= 45);
    if (state.customers.length > DATA.restaurant.maxRegulars) {
      state.customers.sort((a, b) => b.favorite - a.favorite);
      state.customers.length = DATA.restaurant.maxRegulars;
    }

    // chi phí nhiên liệu
    const fuelCost = Math.round(fuelServings * DATA.dishFuelPerServing);
    if (fuelCost > 0) pay(state, fuelCost, 'restaurantCost');
    stats.fuelCost = fuelCost;

    // danh tiếng
    const maxGain = DATA.restaurant.maxRepGainPerDay, maxLoss = DATA.restaurant.maxRepLossPerDay;
    const repDelta = clamp(repos, -maxLoss, maxGain);
    const oldRep = R.reputation;
    R.reputation = clamp(R.reputation + repDelta, 0, 100);
    stats.repDelta = round1(R.reputation - oldRep);

    // truyền miệng cho ngày mai
    const wom = satisfied > 0 && servedCount > 0 ? satisfied * (recSum / Math.max(1, stats.guestsTotal)) * 0.05 : 0;
    R.wordOfMouth = round1(clamp(wom, 0, 100));
    stats.wordOfMouth = R.wordOfMouth;
    stats.ingredientCost = ingredientCost;
    stats.avgSat = servedCount ? round1(satSum / servedCount) : 0;
    stats.avgFav = servedCount ? round1(favSum / servedCount) : 0;
    stats.avgNewFav = newCountStat ? round1(newFavSum / newCountStat) : 0;
    stats.avgReturningFav = retCountStat ? round1(retFavSum / retCountStat) : 0;
    stats.guestsNew = Math.max(0, stats.guestsTotal - returning.length - 0);
    stats.guestsReturning = Math.min(returning.length, stats.guestsTotal);
    stats.recommended = Math.round(recSum / Math.max(1, stats.guestsTotal) / 10);
    stats.wineOrders = wineOrders;
    stats.avgWineScore = wineOrders ? round1(wineScoreSum / wineOrders) : 0;
    stats.newRegulars = newRegulars.length;
    stats.serviceScore = round1(serviceScore);
    stats.ambience = round1(ambience);
    stats.waitScore = round1(waitScore);
    stats.hygiene = round1(hygiene);
    if (stats.unserved > 0) stats.notes.push(stats.unserved + ' khách không được phục vụ (hết nguyên liệu/món phù hợp) — hãy bổ sung thực đơn và nguyên liệu.');
    if (ingredientCost + fuelCost + wineCost > stats.revenueFood + stats.revenueWine && stats.guestsTotal > 0) stats.notes.push('Doanh thu món không đủ bù chi phí nguyên liệu & nhiên liệu hôm nay.');
    if (stats.guestsTotal === 0) stats.notes.push('Hôm nay không có khách nào ghé quán.');

    R.cleanliness = clamp(R.cleanliness - DATA.restaurant.cleanlinessDecay, 20, 100);
    stats.cleanlinessAfter = R.cleanliness;
    R.lastDayStats = stats;
    state.ledger.stats = stats;
    addLog(state, 'Tửu lầu đón ' + stats.guestsTotal + ' khách (' + stats.guestsReturning + ' khách quen), bán ' + stats.dishServings + ' món, ' + stats.wineVats + ' vò rượu. Hài lòng TB ' + stats.avgSat + '/100, danh tiếng ' + (stats.repDelta >= 0 ? '+' : '') + stats.repDelta + ' → ' + Math.round(R.reputation) + '.', stats.repDelta >= 0 ? 'good' : 'warn');
    return stats;
  }
  function pruneGuestForSave(g) {
    return {
      id: g.id, name: g.name, type: g.type, typeName: g.typeName, han: g.han, spend: g.spend,
      prefStrength: round1(g.prefStrength), favorite: round1(g.favorite), visits: g.visits || 1,
      isRegular: true, returnChance: round1(g.returnChance || 0), recommendChance: round1(g.recommendChance || 0),
      lastVisitDay: g.lastVisitDay || 0, lastSatisfaction: round1(g.lastSatisfaction || 0),
    };
  }

  /* ================= Hao hụt kho hằng ngày ================= */
  function spoilWarehouse(state, rng) {
    let lostValue = 0; const lostBy = {};
    for (const id in state.inventory) {
      const c = F.commodity(id);
      const lots = state.inventory[id];
      const rate = F.dailySpoilageRate(state, id);
      for (const lot of lots) {
        // giảm độ tươi
        const freshnessLoss = 100 / Math.max(1, c.shelfLife) * (1 + (100 - state.warehouse.condition) / 150);
        lot.freshness = Math.max(0, lot.freshness - freshnessLoss);
        if (lot.qty <= 1e-9) continue;
        const spoilQty = lot.qty * rate;
        if (spoilQty <= 1e-9) continue;
        const keepQty = lot.qty - spoilQty;
        let cost;
        if (keepQty <= 1e-6) { cost = lot.totalCost; lot.qty = 0; lot.totalCost = 0; }
        else {
          cost = Math.min(lot.totalCost, Math.round(lot.totalCost * spoilQty / lot.qty));
          lot.qty = keepQty; lot.totalCost -= cost;
        }
        lostValue += cost;
        lostBy[id] = (lostBy[id] || 0) + spoilQty;
        lot.qty = round2(lot.qty);
      }
      state.inventory[id] = lots.filter(l => l.qty > 1e-6 && l.totalCost >= 0);
      // lot qty còn nhưng totalCost 0 thì vẫn giữ (hàng đã khấu hao hết)
    }
    if (lostValue > 0) {
      addSpoilage(state, lostValue);
      const parts = Object.keys(lostBy).map(id => fmt.qty(lostBy[id]) + ' ' + F.commodity(id).unit + ' ' + F.commodity(id).name.toLowerCase());
      addLog(state, 'Hao hụt trong kho: ' + parts.join(', ') + ' (giá trị ' + fmt.money(lostValue) + ').', 'warn');
    }
    return lostValue;
  }

  /* ================= 16. Báo cáo cuối ngày ================= */
  function buildReport(state) {
    const L = state.ledger;
    const totalRevenue = L.revenueTrade + L.revenueFood + L.revenueWine + L.revenueSide + L.revenueBranch;
    const totalExpense = L.cogs + L.spoilageLoss + L.transportCost + L.warehouseCost + L.laborCost + L.restaurantCost + L.branchCost + L.licenseCost + L.tax + L.otherCost;
    const netProfit = totalRevenue - totalExpense;
    const assetsEnd = assets(state);
    const stats = L.stats || null;
    const covs = ((state.branches && state.branches.covenants) || []).filter(c => c.active !== false);
    return {
      day: state.day, seasonName: F.getSeason(state.day).name, seasonHan: F.getSeason(state.day).han,
      eventName: state.todayEvent ? state.todayEvent.name : null,
      cashStart: state.cashStart, cashEnd: state.cash, assetsStart: state.assetsStart, assetsEnd,
      inventoryValue: inventoryValue(state),
      shipmentsValue: state.shipments.reduce((s, x) => s + x.basisCost, 0),
      prepaidValue: state.pending.reduce((s, x) => s + x.paid, 0),
      deliveryValue: (state.deliveries || []).reduce((s, x) => s + x.totalCost, 0),
      brewingValue: state.brews.reduce((s, x) => s + x.totalCost, 0),
      wineValue: state.wines.reduce((s, x) => s + x.totalCost, 0),
      branchDepositValue: F.branchDepositValue(state),
      revenueTrade: L.revenueTrade, revenueFood: L.revenueFood, revenueWine: L.revenueWine, revenueSide: L.revenueSide,
      revenueBranch: L.revenueBranch || 0,
      cogs: L.cogs, spoilageLoss: L.spoilageLoss, transportCost: L.transportCost, warehouseCost: L.warehouseCost,
      laborCost: L.laborCost, restaurantCost: L.restaurantCost, branchCost: L.branchCost || 0,
      licenseCost: L.licenseCost, tax: L.tax, otherCost: L.otherCost,
      cashIn: L.cashIn, cashOut: L.cashOut, purchasesCash: L.purchasesCash,
      depositOut: L.depositOut || 0, depositRefund: L.depositRefund || 0,
      branchEvents: (L.branchEvents || []).slice(),
      branchStats: {
        activeCount: covs.length, totalSigned: state.stats ? state.stats.branchesSigned || 0 : 0,
        totalRevenue: state.stats ? state.stats.branchRevenue || 0 : 0,
        totalBrandFees: state.stats ? state.stats.branchBrandFees || 0 : 0,
        depositHeld: F.branchDepositValue(state),
        cooldowns: state.branches && state.branches.cooldowns ? Object.assign({}, state.branches.cooldowns) : {},
        covenants: covs.map(c => ({ id: c.id, siteId: c.siteId, typeId: c.typeId, strikes: c.strikes || 0, signedDay: c.signedDay, lockInDay: c.lockInDay, depositHeld: c.depositHeld || 0 })),
      },
      totalRevenue, totalExpense, netProfit, reconciliation: assetsEnd - state.assetsStart,
      pressure: L.pressureInfo || F.pressureInfo(state),
      sideStats: state.stats ? Object.assign({}, state.stats) : null,
      hoRep: Math.round(state.reputation.ho || 0),
      merchantRep: Math.round(state.reputation.merchant), restaurantRep: Math.round(state.restaurant.reputation),
      customersNew: stats ? stats.guestsNew : 0, customersReturning: stats ? stats.guestsReturning : 0,
      avgFavorite: stats ? stats.avgFav : 0, avgSatisfaction: stats ? stats.avgSat : 0,
      restaurantStats: stats,
      reputation: Object.assign({}, state.reputation),
    };
  }

  function advanceToNextDay(state, rng) {
    state.day += 1;
    state.phase = 'morning';
    // biến động giá thị trường
    for (const r of DATA.regions) {
      const vol = r.id === 'thanh_nam' ? 1.7 : 1;
      for (const c of DATA.commodities) {
        const cur = state.market[r.id][c.id];
        const mean = DATA.marketIndexStart;
        const noise = (rng() - 0.5) * DATA.marketIndexNoise * vol;
        state.market[r.id][c.id] = round2(clamp(cur + (mean - cur) * DATA.marketIndexMeanReversion + noise, 0.7, 1.48));
      }
    }
    state.todayEvent = rollEvent(state, rng);
    const pid = pathIdOf(state);
    state.offers = pid === 'side' ? [] : F.generateOffers(state, rng);
    state.hoOffers = pid === 'side' ? F.generateHoOffers(state, rng) : [];
    state.guildBuyers = pid === 'side' ? F.generateGuildBuyers(state, rng) : [];
    if (pid === 'tavern' && (state.day - 1) % DATA.restaurant.staffRefreshDays === 0) generateStaffPool(state, rng);
    state.priceHistory = state.priceHistory || [];
    state.priceHistory.push(F.priceSnapshot(state));
    if (state.priceHistory.length > 12) state.priceHistory.shift();
    state.ledger = newLedger();
    state.cashStart = state.cash;
    state.assetsStart = assets(state);
    // Hàng thương nhân giao đến kho vào sáng ngày mới (trước khi người chơi mở quán)
    const arrivedDeliveries = opProcessDeliveries(state, rng);
    if (state.todayEvent) addLog(state, 'Hôm nay: ' + state.todayEvent.name + ' — ' + state.todayEvent.desc, 'event');
    return arrivedDeliveries;
  }

  /* ================= 16. Kết thúc ngày ================= */
  function endDay(state, rng) {
    rng = rng || Math.random;
    // 1) tửu lầu phục vụ khách hôm nay (chỉ con đường Tửu lầu)
    if (pathIdOf(state) === 'tavern') restaurantDay(state, rng);
    else state.ledger.stats = null;
    // 1b) khế ước chi nhánh hoạt động đêm (chỉ con đường Tửu lầu)
    // Đặt sau restaurantDay để chi nhánh dùng thực đơn/danh tiếng/công thức nấu của quán chính.
    const branchEvents = pathIdOf(state) === 'tavern' ? branchNight(state, rng) : [];
    state.ledger.branchEvents = branchEvents;
    // 2) điều phối giao hàng & đơn vận chuyển
    const resolvedPending = opProcessPending(state, rng);
    const resolvedShipments = opProcessShipments(state, rng);
    // 3) rượu chín
    const winesReady = [];
    for (const b of state.brews) b.daysLeft -= 1;
    const stillBreeds = [];
    for (const b of state.brews) {
      if (b.daysLeft <= 0) {
        const wine = {
          id: nextId(state, 'wine'), name: b.grainName + ' · ' + b.yeastName + ' · ủ ' + b.ageDays + ' ngày',
          strength: b.strength, qty: b.yieldVats, totalCost: b.totalCost,
          costPerVat: round1(b.totalCost / b.yieldVats), readyDay: state.day, sourceBrewId: b.id,
        };
        state.wines.push(wine); winesReady.push(wine);
        addLog(state, 'Rượu chín! ' + wine.name + ' — độ mạnh ' + wine.strength + ', ' + wine.qty + ' vò, giá vốn ' + fmt.money(wine.costPerVat) + '/vò.', 'good');
      } else stillBreeds.push(b);
    }
    state.brews = stillBreeds;
    // 4) hao hụt kho
    spoilWarehouse(state, rng);
    // 5) phí kho
    const fee = F.warehouseDailyFee(state);
    pay(state, fee, 'warehouseCost');
    // 5b) áp lực tăng trưởng nhẹ: phí giấy phép / thuế quan biên ải, đối thủ cạnh tranh
    const pressure = F.pressureInfo(state);
    state.ledger.pressureInfo = pressure;
    if (pressure.fee > 0) pay(state, pressure.fee, 'licenseCost');
    // 6) báo cáo
    const report = buildReport(state);
    state.reports.push(report);
    if (state.reports.length > 60) state.reports.shift();
    state.lastEndDay = { resolvedPending, resolvedShipments, winesReady, branchEvents, arrivedDeliveries: [] };
    // 7) sang ngày mới
    const arrivedDeliveries = advanceToNextDay(state, rng);
    state.lastEndDay.arrivedDeliveries = arrivedDeliveries || [];
    roundState(state);
    return report;
  }

  /* ================= API ================= */
  const api = {
    createGame, newLedger, assets, inventoryValue, endDay, buildReport,
    opBargain, opBuyOffer, opCloseMarket, opLocalSell, peekLots, opStartShipment, resolveShipment,
    opBuyHo, opBarterHo, opBuyTang, opSellGuild,
    opProcessShipments, opProcessPending, opProcessDeliveries, opStartBrew,
    opToggleDish, opSetDishPrice, opSetWinePrice, opAddTable, opUpgradeRestaurant, opCleanRestaurant,
    opHireStaff, opFireStaff, opUpgradeWarehouse, opMaintainWarehouse,
    opSignBranch, opTerminateBranch, branchNight,
    addLog, applyMarketImpact, addCash: cashIn, payCash: pay,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Sim = api;
})(typeof window !== 'undefined' ? window : globalThis);
