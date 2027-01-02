/* Kiểm thử logic: node tests/test.js */
const assert = require('assert');
const E = require('../engine.js');
const S = require('../sim.js');
const DATA = E.DATA;
const F = E.fn;
const fmt = F.fmt;

/* 0. Phiên bản & dữ liệu v3.0.0 */
assert.strictEqual(DATA.version, '3.0.0');
assert.strictEqual(DATA.paths.length, 3);
assert.strictEqual(DATA.paths.find(p => p.id === 'side').locked, undefined, 'Tuyến phụ Hồ thương phải được mở khóa');
assert.deepStrictEqual(DATA.sideCommodities, ['len_da', 'da_thu', 'ho_tieu', 'luu_ly', 'ho_phach', 'ngoc_thach']);
assert.deepStrictEqual(DATA.tangExports, ['tra', 'to_lua', 'gom_su']);
for (const cid of DATA.sideCommodities.concat(DATA.tangExports)) {
  assert(F.commodity(cid), 'Thiếu dữ liệu mặt hàng ' + cid);
  assert(DATA.commodityOrder.indexOf(cid) === -1, 'Không đưa hàng Hồ/Đường vào commodityOrder cơ sở');
}
assert.strictEqual(DATA.commodityOrder.length, 8);
assert.strictEqual(DATA.achievements.length, 13);
assert(DATA.growthPressure.trade && DATA.growthPressure.tavern && DATA.growthPressure.side);
assert(DATA.branches && DATA.branches.sites.length === 4 && DATA.branches.types.length === 3, 'Phải có 4 địa điểm và 3 loại khế ước chi nhánh');
assert.deepStrictEqual(DATA.branches.types.map(t => t.id), ['thue', 'chia', 'nhuong']);
assert.deepStrictEqual(DATA.branches.sites.map(s => s.id), ['dong', 'nam', 'tay', 'kinh_do']);
assert.strictEqual(DATA.branches.unlock.minLevel, 2);
assert.strictEqual(DATA.branches.unlock.maxStrikes, 3);
assert(F.branchSite('dong') && F.branchType('chia') && F.branchSite('kinh_do'));

function makeRng(seed) {
  let s = seed >>> 0;
  return function () { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}
function seqRng(values) {
  let i = 0;
  return function () { return values[Math.min(i++, values.length - 1)]; };
}
function round2(n) { return Math.round(n * 100) / 100; }

/* 1. Tiền tệ */
assert.strictEqual(fmt.money(0), '0 tiền');
assert.strictEqual(fmt.money(100), '1 mạch');
assert.strictEqual(fmt.money(1000), '1 quan');
assert.strictEqual(fmt.money(2435), '2 quan 4 mạch 35 tiền');
assert.strictEqual(fmt.money(10000), '1 vạn');
assert.strictEqual(fmt.money(12435), '1 vạn 2 quan 4 mạch 35 tiền');
assert.strictEqual(fmt.money(-315), '-3 mạch 15 tiền');
assert.strictEqual(fmt.money(100000 - 1), '9 vạn 9 quan 9 mạch 99 tiền');

/* 2. Mùa & giá */
assert.strictEqual(F.getSeasonId(1), 'xuan');
assert.strictEqual(F.getSeasonId(31), 'ha');
assert.strictEqual(F.getSeasonId(61), 'thu');
assert.strictEqual(F.getSeasonId(91), 'dong');
assert.strictEqual(F.getSeasonId(121), 'xuan');
assert.strictEqual(F.getSeasonDay(31), 1);

const rng0 = makeRng(42);
const st = S.createGame(rng0);
const pHome = F.sellPrice(st, 'huyen_thanh', 'gao', 65);
const pKinh = F.sellPrice(st, 'kinh_do', 'gao', 65);
const pLang = F.sellPrice(st, 'lang_que', 'gao', 65);
assert(pKinh > pHome && pHome > pLang, 'Giá bán phải tăng theo khu vực');
assert(F.sellPrice(st, 'huyen_thanh', 'gao', 90) > F.sellPrice(st, 'huyen_thanh', 'gao', 40), 'Chất lượng cao giá cao hơn');

/* 3. Tồn kho, FIFO, sức chứa */
const st2 = S.createGame(makeRng(7));
const before = S.assets(st2);
const sGao = F.inventoryStats(st2, 'gao');
assert.strictEqual(sGao.qty, 40);
const taken = F.takeLots(st2, 'gao', 15);
assert.strictEqual(taken.qty, 15);
assert.strictEqual(taken.cost, 15 * 8);
assert.strictEqual(F.inventoryStats(st2, 'gao').qty, 25);
F.addLot(st2, 'gao', { qty: 15, totalCost: taken.cost, quality: 66, freshness: 92, boughtDay: 1 });
assert.strictEqual(S.assets(st2), before, 'Lấy rồi thêm lại phải giữ nguyên tài sản');

/* 4. Vận chuyển: báo giá */
const q = F.transportQuote(st2, { commodityId: 'gao', qty: 30, regionId: 'kinh_do', vehicleId: 'xe_bo', guards: 1 }, makeRng(1));
assert(q.ok);
assert.strictEqual(q.days, 3);
assert.strictEqual(q.workerCount, undefined);
assert.strictEqual(q.workers, 2); // 30 khối lượng / năng suất 25 mỗi nhân công
assert.strictEqual(q.vehicleCount, 1);
assert(q.totalCost > 0 && q.expectedGross > 0);

/* 4b. Uy tín thương nhân: mua rẻ hơn, bán cao hơn */
const stRep = S.createGame(makeRng(11));
stRep.reputation.merchant = 80;
const pHigh = F.sellPrice(stRep, 'kinh_do', 'gao', 65);
const buyHigh = F.buyUnitPrice(stRep, { commodityId: 'gao', quality: 70, sellerRep: 60, relationship: 0, scarcity: 1 });
stRep.reputation.merchant = 20;
const pLow = F.sellPrice(stRep, 'kinh_do', 'gao', 65);
const buyLow = F.buyUnitPrice(stRep, { commodityId: 'gao', quality: 70, sellerRep: 60, relationship: 0, scarcity: 1 });
assert(pHigh >= pLow, 'Uy tín cao không làm giảm giá bán');
assert(buyHigh <= buyLow, 'Uy tín cao không làm tăng giá mua');
assert.strictEqual(F.merchantRepFactor(20), 1.08);
assert.strictEqual(F.merchantRepFactor(90), 1.01);
assert(Math.abs(F.merchantSellFactor(100) - 1.05) < 1e-9 && Math.abs(F.merchantSellFactor(0) - 0.95) < 1e-9);
assert(!F.transportQuote(st2, { commodityId: 'gao', qty: 999, regionId: 'kinh_do', vehicleId: 'xe_bo', guards: 0 }, makeRng(1)).ok);
assert(!F.transportQuote(st2, { commodityId: 'gao', qty: 10, regionId: 'huyen_thanh', vehicleId: 'xe_bo', guards: 0 }, makeRng(1)).ok);

/* 5. Mua hàng: đủ hình thức + giao hàng 1–2 ngày */
const st3 = S.createGame(makeRng(99));
const offer = st3.offers.find(o => o.commodityId === 'gao' && o.quantity >= 30) || st3.offers[0];
const q1 = F.purchaseQuote(st3, offer, 'instant', 10);
assert(q1.ok && q1.total === q1.unitPrice * 10);
assert([1, 2].includes(offer.deliveryDays), 'Người bán phải có thời gian giao 1–2 ngày');
assert.strictEqual(q1.deliveryDays, offer.deliveryDays);
assert.strictEqual(q1.arriveDay, st3.day + offer.deliveryDays);
const bulkMin = Math.max(20, Math.ceil(offer.quantity * 0.5));
assert(!F.purchaseQuote(st3, offer, 'bulk', bulkMin - 1).ok);
assert(F.purchaseQuote(st3, offer, 'bulk', Math.min(offer.quantity, bulkMin)).ok);
const thr = st3.reputation.merchant;
assert(thr < 55);
assert(!F.purchaseQuote(st3, offer, 'contract', 10).ok, 'Chưa đủ uy tín thì không ký hợp đồng được');

/* 5b. Con đường: chọn 1 khóa 2 đường kia */
const stTrade = S.createGame(makeRng(123), 'trade');
const stTav = S.createGame(makeRng(124), 'tavern');
assert.strictEqual(stTrade.path, 'trade');
assert.strictEqual(stTav.path, 'tavern');
assert.strictEqual(stTrade.phase, 'morning');
assert(!S.opStartBrew(stTrade, { grainId: 'gao', size: 10, yeastId: 'ngon', ageDays: 5 }, makeRng(1)).ok, 'Đường thương nhân không được nấu rượu');
assert(!S.opToggleDish(stTrade, 'com_ke', true).ok);
assert(!S.opAddTable(stTrade).ok);
assert(!S.opLocalSell(stTav, 'gao', 5, makeRng(1)).ok, 'Tửu lầu không được bán ở chợ');
assert(!S.opStartShipment(stTav, { commodityId: 'gao', qty: 5, regionId: 'kinh_do', vehicleId: 'xe_bo', guards: 0 }, makeRng(1)).ok, 'Tửu lầu không được vận chuyển xa');
{
  const s = S.createGame(makeRng(125), 'trade');
  const rep = S.endDay(s, makeRng(2));
  assert.strictEqual(rep.restaurantStats, null, 'Đường thương nhân không vận hành tửu lầu');
  assert.strictEqual(rep.restaurantCost, 0);
  assert.strictEqual(rep.laborCost, 0);
  assert.strictEqual(rep.netProfit, rep.reconciliation);
  assert.strictEqual(rep.revenueSide, 0);
  assert.strictEqual(rep.sideStats.hoBuys + rep.sideStats.hoBarters + rep.sideStats.tangBuys + rep.sideStats.guildRevenue, 0);
}

/* 5c. Phiên chợ sáng, tan chợ & giao hàng về kho */
{
  const s = S.createGame(makeRng(321), 'tavern');
  const o = s.offers[0];
  const cid = o.commodityId;
  s.inventory = {};
  s.assetsStart = S.assets(s);
  s.cashStart = s.cash;
  const qtyBefore = 0;
  const qty = Math.min(3, o.quantity);
  const beforeAssets = S.assets(s);
  const cashBefore = s.cash;
  const q = F.purchaseQuote(s, o, 'instant', qty);
  assert(q.ok);
  const r = S.opBuyOffer(s, o.id, 'instant', qty, makeRng(5));
  assert(r.ok, r.error);
  assert.strictEqual(s.deliveries.length, 1);
  assert.strictEqual(F.inventoryStats(s, cid).qty, qtyBefore, 'Hàng chưa về kho thì chưa có trong kho');
  assert.strictEqual(S.assets(s), beforeAssets, 'Tiền đổi thành hàng thương nhân đang giao, tổng tài sản không đổi');
  assert.strictEqual(s.cash, cashBefore - q.total);
  const rep1 = S.endDay(s, makeRng(6));
  assert.strictEqual(rep1.deliveryValue, q.total, 'Báo cáo phải ghi nhận hàng thương nhân đang giao');
  assert.strictEqual(rep1.netProfit, rep1.reconciliation);
  if (o.deliveryDays === 1) {
    assert.strictEqual(s.deliveries.length, 0);
    assert.strictEqual(s.lastEndDay.arrivedDeliveries.length, 1);
    assert.strictEqual(F.inventoryStats(s, cid).qty, qtyBefore + qty, 'Hàng về kho đúng số lượng vào sáng ngày kế');
  } else {
    assert.strictEqual(s.deliveries.length, 1);
    const rep2 = S.endDay(s, makeRng(7));
    assert.strictEqual(s.deliveries.length, 0);
    assert.strictEqual(s.lastEndDay.arrivedDeliveries.length, 1);
    assert.strictEqual(F.inventoryStats(s, cid).qty, qtyBefore + qty);
    assert.strictEqual(rep2.netProfit, rep2.reconciliation);
  }
}
{
  const s = S.createGame(makeRng(555), 'trade');
  const o = s.offers.find(x => x.quantity > 1);
  const rb = s.offers.find(x => x.canBargain);
  assert(S.opCloseMarket(s).ok);
  assert.strictEqual(s.phase, 'afternoon');
  assert(!S.opCloseMarket(s).ok);
  const res = S.opBuyOffer(s, o.id, 'instant', 1, makeRng(1));
  assert(!res.ok && /Chợ đã tan/.test(res.error), 'Chợ đã tan thì không mua được');
  assert(!S.opLocalSell(s, 'gao', 1, makeRng(1)).ok, 'Chợ đã tan thì không bán lẻ được');
  if (rb) assert(!S.opBargain(s, rb.id, 0.05, makeRng(1)).ok, 'Chợ đã tan thì không mặc cả được');
  S.endDay(s, makeRng(2));
  assert.strictEqual(s.phase, 'morning', 'Sang ngày mới chợ họp phiên sáng');
  assert(F.isBigMarketDay(5) && !F.isBigMarketDay(4));
  s.day = 5;
  const bigOffers = F.generateOffers(s, makeRng(3));
  assert(bigOffers.length >= 6 && bigOffers.every(x => x.bigMarket === true));
  assert(bigOffers.every(x => x.deliveryDays === DATA.market.bigDeliveryDays));
}

/* 5d. Tuyến phụ Hồ thương: dữ liệu khởi đầu, lịch đoàn, báo giá */
assert.strictEqual(F.isHoDay(1), true);
assert.strictEqual(F.isHoDay(2), false);
assert.strictEqual(F.isHoDay(3), false);
assert.strictEqual(F.isHoDay(4), true);
assert.strictEqual(F.isHoDay(7), true);
assert(!F.isHoDay(8));
assert.strictEqual(F.nextHoDay(1), 1);
assert.strictEqual(F.nextHoDay(2), 4);
assert.strictEqual(F.nextHoDay(3), 4);
assert.strictEqual(F.nextHoDay(5), 7);
assert.strictEqual(F.borderRisk({ reputation: { ho: 0 }, todayEvent: null }), 0.12);
assert.strictEqual(F.borderRisk({ reputation: { ho: 30 }, todayEvent: null }), 0.096);
assert.strictEqual(F.borderRisk({ reputation: { ho: 100 }, todayEvent: null }), 0.04);
assert.strictEqual(F.borderRisk({ reputation: { ho: 100 }, todayEvent: { riskMod: -1 } }), 0.03);
assert.strictEqual(F.borderRisk({ reputation: { ho: 30 }, todayEvent: { riskMod: 0.02 } }), 0.106);

{
  const s = S.createGame(makeRng(2026), 'side');
  assert.strictEqual(s.path, 'side');
  assert.strictEqual(s.cash, DATA.startCash);
  assert.strictEqual(s.cashStart, DATA.startCash);
  assert.strictEqual(S.inventoryValue(s), 632);
  assert.strictEqual(s.assetsStart, 5632);
  assert.strictEqual(F.inventoryStats(s, 'tra').qty, 12);
  assert.strictEqual(F.inventoryStats(s, 'to_lua').qty, 6);
  assert.strictEqual(F.inventoryStats(s, 'gom_su').qty, 4);
  assert.strictEqual(s.reputation.ho, DATA.ho.repStart);
  assert.strictEqual(s.offers.length, 0);
  assert(s.hoOffers.length >= 4 && s.hoOffers.length <= 6, 'Đoàn Hồ thương phải bày 4–6 chào hàng');
  assert.strictEqual(new Set(s.hoOffers.map(o => o.commodityId)).size, s.hoOffers.length, 'Chào hàng Hồ không trùng mặt hàng');
  for (const o of s.hoOffers) {
    assert(DATA.sideCommodities.includes(o.commodityId));
    assert(o.id.startsWith('ho1_'));
    assert(o.quantity > 0 && Number.isInteger(o.price) && o.price > 0);
    assert(o.minHoRep <= s.reputation.ho && o.repReq === o.minHoRep);
    assert(o.quality >= 30 && o.quality <= 98 && o.freshness >= 50 && o.freshness <= 100);
    assert.strictEqual(o.haggled, false);
    assert.strictEqual(o.bought, 0);
  }
  assert.strictEqual(s.guildBuyers.length, DATA.ho.buyerCount);
  assert.strictEqual(new Set(s.guildBuyers.map(b => b.archetypeId)).size, 3, '3 thương hội thu mua khác nhau');
  for (const b of s.guildBuyers) {
    const arche = DATA.ho.buyers.find(x => x.id === b.archetypeId);
    assert(arche);
    assert(b.id.startsWith('gb1_'));
    assert.strictEqual(b.name, arche.name);
    assert.strictEqual(b.regionId, arche.regionId);
    assert.strictEqual(b.priceFactor, arche.priceFactor);
    assert.strictEqual(b.taxRate, arche.taxRate);
    assert(DATA.sideCommodities.includes(b.commodityId));
    assert(b.quantity >= 4 && b.sold === 0);
    assert.strictEqual(b.regionName, F.region(b.regionId).name);
  }
  assert.strictEqual(F.tangBuyPrice(s, 'tra'), 25);
  assert.strictEqual(F.tangBuyPrice(s, 'to_lua'), 44);
  assert.strictEqual(F.tangBuyPrice(s, 'gom_su'), 34);
  const tq = F.tangQuote(s, 'tra', 5);
  assert(tq.ok && tq.unitPrice === 25 && tq.total === 125 && tq.risk === 0 && tq.arriveDay === s.day + DATA.ho.deliveryDays);
  assert(!F.tangQuote(s, 'gao', 5).ok, 'Quầy Đường chỉ bán hàng Đường');
  assert(!F.tangQuote(s, 'tra', 0).ok);

  const o = s.hoOffers[0];
  assert(!F.hoQuote(s, o, 0).ok);
  assert(!F.hoQuote(s, o, o.quantity + 1).ok);
  const hq = F.hoQuote(s, o, 1);
  assert(hq.ok);
  assert.strictEqual(hq.total, o.price);
  assert.strictEqual(hq.risk, F.borderRisk(s));
  assert.strictEqual(hq.arriveDay, s.day + DATA.ho.deliveryDays);
  const bq = F.hoBarterQuote(s, o, 1);
  assert(bq.ok && bq.barter === true);
  assert(DATA.tangExports.includes(bq.exportId));
  assert.strictEqual(bq.exportId, bq.export.commodityId);
  assert(Math.abs(bq.barterRatio - DATA.ho.barterRatio) < 1e-9);
  assert.strictEqual(bq.barterValue, Math.round(hq.total * DATA.ho.barterRatio));
  assert.strictEqual(bq.export.qtyNeeded, Math.max(1, Math.ceil((hq.total * DATA.ho.barterRatio) / bq.export.unitPrice - 1e-9)));
  assert.strictEqual(bq.export.shortage, Math.max(0, round2(bq.export.qtyNeeded - bq.export.available)));
  assert.strictEqual(bq.export.enough, bq.export.shortage <= 1e-9);

  // Ngày không có đoàn thì không sinh chào hàng
  const s2 = S.createGame(makeRng(2027), 'side');
  s2.day = 2;
  assert.deepStrictEqual(F.generateHoOffers(s2, makeRng(1)), []);
  // Uy tín cao mở thêm mặt hàng quý
  s2.reputation.ho = 60;
  s2.day = 4;
  const more = F.generateHoOffers(s2, makeRng(2));
  assert(more.length >= 4 && more.length <= 6);
  assert(more.every(x => x.minHoRep <= 60));
  assert.strictEqual(new Set(more.map(x => x.commodityId)).size, more.length);
  s2.reputation.ho = 0;
  s2.day = 7;
  const low = F.generateHoOffers(s2, makeRng(3));
  assert.deepStrictEqual(low.map(x => x.commodityId).sort(), ['da_thu', 'len_da'].sort(), 'Uy tín thấp chỉ có hàng minHoRep 0');

  // Thiếu hàng Đường để đổi
  const sShort = S.createGame(makeRng(2028), 'side');
  sShort.inventory.tra = []; sShort.inventory.to_lua = []; sShort.inventory.gom_su = [];
  const sq = F.hoBarterQuote(sShort, sShort.hoOffers[0], 1);
  assert(sq.ok && sq.export.enough === false && sq.export.shortage > 0);
  const fail = S.opBarterHo(sShort, sShort.hoOffers[0].id, 1, makeRng(1));
  assert(!fail.ok && /Không đủ/.test(fail.error));
  assert.strictEqual(sShort.deliveries.length, 0);

  // Chặn thao tác chéo con đường
  const tr = S.createGame(makeRng(2029), 'trade');
  assert.strictEqual(tr.offers.length > 0, true);
  assert.strictEqual(tr.hoOffers.length, 0);
  assert.strictEqual(tr.guildBuyers.length, 0);
  const guardMsg = /Chỉ con đường Thương nhân người Hồ/;
  assert(guardMsg.test(S.opBuyHo(tr, 'ho1_0', 1).error));
  assert(guardMsg.test(S.opBarterHo(tr, 'ho1_0', 1).error));
  assert(guardMsg.test(S.opBuyTang(tr, 'tra', 1).error));
  assert(guardMsg.test(S.opSellGuild(tr, 'kinh_do', 1).error));
  assert(guardMsg.test(S.opBuyHo(stTav, 'ho1_0', 1).error));
  assert(/không mua tại chợ nông dân/.test(S.opBuyOffer(s, 'x', 'instant', 1).error));
  assert(/không mua tại chợ nông dân/.test(S.opBargain(s, 'x', 0.05).error));
  assert(/không mở chợ bán/.test(S.opLocalSell(s, 'gao', 1).error));
  assert(/không mở vận chuyển xa/.test(S.opStartShipment(s, { commodityId: 'gao', qty: 5, regionId: 'kinh_do', vehicleId: 'xe_bo', guards: 0 }, makeRng(1)).error));
  assert(/không mở tửu lầu/.test(S.opStartBrew(s, { grainId: 'gao', size: 10, yeastId: 'ngon', ageDays: 5 }, makeRng(1)).error));
  assert(S.endDay(S.createGame(makeRng(2030), 'tavern'), makeRng(1)).restaurantStats);
}

/* 5e. Thao tác tuyến phụ: mua Hồ, đổi hàng, mua hàng Đường, bán thương hội */
{
  const s = S.createGame(makeRng(401), 'side');
  const o = s.hoOffers[0];
  const qty = 1;
  const hq = F.hoQuote(s, o, qty);
  const cash0 = s.cash, assets0 = S.assets(s), rep0 = s.reputation.ho, offerQty0 = o.quantity;
  const r = S.opBuyHo(s, o.id, qty, makeRng(5));
  assert(r.ok, r.error);
  assert.strictEqual(s.cash, cash0 - hq.total);
  assert.strictEqual(S.assets(s), assets0, 'Mua Hồ: tiền đổi thành hàng đang giao, tài sản không đổi');
  assert(Math.abs(s.reputation.ho - (rep0 + 0.7)) < 1e-9);
  assert.strictEqual(s.stats.hoBuys, 1);
  assert.strictEqual(s.stats.hoBoughtQty, qty);
  assert(Math.abs(o.quantity - (offerQty0 - qty)) < 1e-9);
  assert.strictEqual(o.bought, qty);
  assert.strictEqual(s.deliveries.length, 1);
  const d = s.deliveries[0];
  assert.strictEqual(d.kind, 'ho');
  assert.strictEqual(d.barter, false);
  assert.strictEqual(d.risk, hq.risk);
  assert.strictEqual(d.arriveDay, hq.arriveDay);
  assert.strictEqual(d.totalCost, hq.total);
  assert.strictEqual(d.commodityId, o.commodityId);
  assert(!S.opBuyHo(s, o.id, 0).ok);
  assert(!S.opBuyHo(s, 'missing', 1).ok);
}
{
  const s = S.createGame(makeRng(402), 'side');
  let chosen = null, bq = null;
  for (const o of s.hoOffers) {
    const qq = F.hoBarterQuote(s, o, 1);
    if (qq.ok && qq.export.enough) { chosen = o; bq = qq; break; }
  }
  assert(chosen, 'Phải có chào hàng đổi được bằng hàng Đường tồn kho');
  const cash0 = s.cash, assets0 = S.assets(s), rep0 = s.reputation.ho;
  const beforeExp = F.inventoryStats(s, bq.exportId).qty;
  const r = S.opBarterHo(s, chosen.id, 1, makeRng(1));
  assert(r.ok, r.error);
  assert.strictEqual(s.cash, cash0, 'Đổi hàng không dùng tiền mặt');
  assert.strictEqual(S.assets(s), assets0, 'Đổi hàng Đường lấy hàng Hồ đang giao: tài sản không đổi');
  assert.strictEqual(s.deliveries.length, 1);
  const d = s.deliveries[0];
  assert.strictEqual(d.kind, 'barter');
  assert.strictEqual(d.barter, true);
  assert.strictEqual(d.exportId, bq.exportId);
  assert.strictEqual(d.exportQty, bq.export.qtyNeeded);
  assert.strictEqual(d.risk, bq.risk);
  assert.strictEqual(d.arriveDay, bq.arriveDay);
  assert(Math.abs(F.inventoryStats(s, bq.exportId).qty - (beforeExp - bq.export.qtyNeeded)) < 1e-9);
  assert(Math.abs(s.reputation.ho - (rep0 + 1.0)) < 1e-9);
  assert.strictEqual(s.stats.hoBarters, 1);
  assert.strictEqual(s.stats.hoBoughtQty, 1);
  assert(Math.abs(chosen.quantity - (chosen.quantity)) < 1e-9);
}
{
  const s = S.createGame(makeRng(403), 'side');
  const cash0 = s.cash, assets0 = S.assets(s);
  const r = S.opBuyTang(s, 'tra', 5, makeRng(1));
  assert(r.ok, r.error);
  assert.strictEqual(r.quote.unitPrice, 25);
  assert.strictEqual(s.cash, cash0 - 125);
  assert.strictEqual(S.assets(s), assets0, 'Mua hàng Đường: tiền đổi thành hàng đang giao, tài sản không đổi');
  const d = s.deliveries[0];
  assert.strictEqual(d.kind, 'tang');
  assert.strictEqual(d.risk, 0);
  assert.strictEqual(d.barter, false);
  assert.strictEqual(d.commodityId, 'tra');
  assert.strictEqual(d.arriveDay, s.day + DATA.ho.deliveryDays);
  assert.strictEqual(s.stats.tangBuys, 1);
  assert(!S.opBuyTang(s, 'gao', 5).ok);
  assert(!S.opBuyTang(s, 'tra', 0).ok);
  const poor = S.createGame(makeRng(431), 'side');
  poor.cash = 10;
  const fail = S.opBuyTang(poor, 'tra', 5);
  assert(!fail.ok && /Không đủ tiền/.test(fail.error));
}
{
  const s = S.createGame(makeRng(404), 'side');
  const b = s.guildBuyers[0];
  F.addLot(s, b.commodityId, { qty: 10, totalCost: 420, quality: 70, freshness: 95, boughtDay: s.day });
  const qq = F.guildQuote(s, b.id, 2);
  assert(qq.ok, qq.error);
  const expUnit = F.guildPrice(s, b, 70);
  assert.strictEqual(qq.unitPrice, expUnit);
  assert.strictEqual(qq.gross, Math.round(expUnit * 2));
  assert.strictEqual(qq.tax, Math.round(qq.gross * b.taxRate));
  assert.strictEqual(qq.net, qq.gross - qq.tax);
  assert.strictEqual(qq.cogs, 84);
  assert.strictEqual(qq.quality, 70);
  const cash0 = s.cash, rep0 = s.reputation.ho, sold0 = b.sold;
  let rev = s.stats.guildRevenue;
  const r = S.opSellGuild(s, b.id, 2, makeRng(1));
  assert(r.ok, r.error);
  assert.strictEqual(s.cash, cash0 + qq.gross - qq.tax);
  assert.strictEqual(b.sold, sold0 + 2);
  assert.strictEqual(s.stats.guildRevenue, Math.round(rev + qq.net));
  assert.strictEqual(s.stats.guildSales, 2);
  assert(Math.abs(s.reputation.ho - (rep0 + 0.4)) < 1e-9);
  assert(Math.abs(r.cogs - 84) < 1e-9);
  assert.strictEqual(r.profit, qq.net - 84);
  assert(Math.abs(F.inventoryStats(s, b.commodityId).qty - 8) < 1e-9);
  // Bán quá hạn mức / quá tồn kho / thương hội lạ đều bị chặn
  assert(!F.guildQuote(s, b.id, 0).ok);
  assert(!F.guildQuote(s, b.id, b.quantity - b.sold + 1).ok);
  assert(!F.guildQuote(s, 'missing', 1).ok);
  assert(!S.opSellGuild(s, 'missing', 1).ok);
  // Giá thương hội phụ thuộc phẩm chất & uy tín
  const buyer = s.guildBuyers[1];
  assert(F.guildPrice(s, buyer, 80) >= F.guildPrice(s, buyer, 40));
  const before = F.guildPrice(s, buyer, 60);
  s.reputation.ho = 80;
  assert(F.guildPrice(s, buyer, 60) > before);
}

/* 5f. Rủi ro biên ải: mất hàng, ghi hao hụt, cân đối kế toán */
{
  const s = S.createGame(makeRng(900), 'side');
  s.day = 2;
  s.deliveries = [];
  const crafted = {
    id: 'crafted_risk', commodityId: 'ho_tieu', qty: 10, totalCost: 420,
    quality: 70, freshness: 95, arriveDay: 2, orderedDay: 1, kind: 'ho', risk: 0.5,
  };
  s.deliveries.push(crafted);
  const assets0 = S.assets(s);
  const qty0 = F.inventoryStats(s, 'ho_tieu').qty;
  const arrived = S.opProcessDeliveries(s, seqRng([0.1, 0.5]));
  assert.strictEqual(arrived.length, 1);
  const a = arrived[0];
  assert.strictEqual(a.outcome, 'arrived_lost');
  assert.strictEqual(a.lostQty, 1.75);
  assert.strictEqual(a.lossCost, 74);
  assert(a.text && /phục kích|cướp|mất/i.test(a.text));
  assert.strictEqual(s.ledger.spoilageLoss, 74);
  assert.strictEqual(S.assets(s), assets0 - 74, 'Hàng mất phải làm giảm tài sản đúng giá trị hao hụt');
  const stAfter = F.inventoryStats(s, 'ho_tieu');
  assert(Math.abs(stAfter.qty - (qty0 + 8.25)) < 1e-9);
  const lots = s.inventory.ho_tieu;
  assert.strictEqual(lots.reduce((x, l) => x + l.totalCost, 0), 346);
  assert.strictEqual(s.deliveries.length, 0);
}
{
  const s = S.createGame(makeRng(901), 'side');
  s.day = 2;
  s.deliveries = [{
    id: 'crafted_safe', commodityId: 'ho_tieu', qty: 10, totalCost: 420,
    quality: 70, freshness: 95, arriveDay: 2, orderedDay: 1, kind: 'ho', risk: 0.5,
  }];
  const assets0 = S.assets(s);
  const arrived = S.opProcessDeliveries(s, seqRng([0.9]));
  assert.strictEqual(arrived.length, 1);
  assert.strictEqual(arrived[0].outcome, 'arrived');
  assert.strictEqual(arrived[0].lostQty, 0);
  assert.strictEqual(s.ledger.spoilageLoss, 0);
  assert.strictEqual(S.assets(s), assets0);
  assert(Math.abs(F.inventoryStats(s, 'ho_tieu').qty - 10) < 1e-9);
  assert.strictEqual(s.deliveries.length, 0);
}
{
  // End-to-end: mua Hồ ngày 1, rủi ro biên ải xảy ra sáng ngày 2, hạch toán ghi nhận đúng
  const s = S.createGame(makeRng(77), 'side');
  const o = s.hoOffers[0];
  const qty = Math.min(2, o.quantity);
  const hq = F.hoQuote(s, o, qty);
  const buy = S.opBuyHo(s, o.id, qty, makeRng(1));
  assert(buy.ok, buy.error);
  const r1 = S.endDay(s, () => 0);
  assert.strictEqual(r1.netProfit, r1.reconciliation);
  assert.strictEqual(r1.deliveryValue, hq.total);
  assert.strictEqual(s.day, 2);
  const arr = s.lastEndDay.arrivedDeliveries;
  assert.strictEqual(arr.length, 1);
  assert.strictEqual(arr[0].outcome, 'arrived_lost');
  assert(arr[0].lostQty > 0 && arr[0].lostQty <= qty);
  assert(arr[0].lossCost > 0 && arr[0].lossCost < hq.total);
  assert.strictEqual(s.ledger.spoilageLoss, arr[0].lossCost);
  assert.strictEqual(S.assets(s), r1.assetsEnd - arr[0].lossCost);
  assert(Math.abs(F.inventoryStats(s, o.commodityId).qty - (qty - arr[0].lostQty)) < 1e-9);
  const r2 = S.endDay(s, makeRng(5));
  assert.strictEqual(r2.netProfit, r2.reconciliation);
  assert.strictEqual(r2.assetsStart, r1.assetsEnd);
  assert(r2.spoilageLoss >= arr[0].lossCost);
}

/* 5g. Áp lực tăng trưởng nhẹ */
{
  const tr = S.createGame(makeRng(501), 'trade');
  let pi = F.pressureInfo(tr);
  assert.strictEqual(pi.active, false);
  assert.strictEqual(pi.fee, 0);
  assert.strictEqual(pi.rivalGuestFactor, 1);
  tr.cash = 40000; tr.cashStart = tr.cash; tr.assetsStart = S.assets(tr);
  pi = F.pressureInfo(tr);
  assert.strictEqual(pi.active, true);
  assert.strictEqual(pi.fee, DATA.growthPressure.trade.fee);
  assert.strictEqual(pi.label, DATA.growthPressure.trade.label);
  assert.strictEqual(pi.rivalGuestFactor, 1);
  assert(pi.reason.length > 0);
  const r = S.endDay(tr, makeRng(3));
  assert.strictEqual(r.licenseCost, 40);
  assert(r.pressure && r.pressure.active === true);
  assert.strictEqual(r.netProfit, r.reconciliation);
  assert.strictEqual(r.totalExpense, r.cogs + r.spoilageLoss + r.transportCost + r.warehouseCost + r.laborCost + r.restaurantCost + r.licenseCost + r.tax + r.otherCost);
}
{
  const sd = S.createGame(makeRng(502), 'side');
  sd.cash = 30200; sd.cashStart = sd.cash; sd.assetsStart = S.assets(sd);
  const pi = F.pressureInfo(sd);
  assert.strictEqual(pi.active, true);
  assert.strictEqual(pi.fee, DATA.growthPressure.side.fee);
  assert.strictEqual(pi.label, DATA.growthPressure.side.label);
  const r = S.endDay(sd, makeRng(4));
  assert.strictEqual(r.licenseCost, 35);
  assert(r.pressure && r.pressure.active === true);
  assert.strictEqual(r.netProfit, r.reconciliation);
}
{
  const tv = S.createGame(makeRng(503), 'tavern');
  let pi = F.pressureInfo(tv);
  assert.strictEqual(pi.active, false);
  assert.strictEqual(pi.fee, 0);
  let est = F.estimateGuests(tv, F.menuSummary(tv));
  assert.strictEqual(est.pressureActive, false);
  assert.strictEqual(est.rivalF, 1);
  tv.restaurant.reputation = 76;
  pi = F.pressureInfo(tv);
  assert.strictEqual(pi.active, true);
  assert.strictEqual(pi.fee, DATA.growthPressure.tavern.fee);
  assert.strictEqual(pi.rivalGuestFactor, 0.88);
  assert.strictEqual(pi.label, DATA.growthPressure.tavern.label);
  est = F.estimateGuests(tv, F.menuSummary(tv));
  assert.strictEqual(est.pressureActive, true);
  assert.strictEqual(est.rivalF, 0.88);
  tv.restaurant.reputation = 100;
  tv.restaurant.cleanliness = 100;
  const r = S.endDay(tv, makeRng(5));
  assert.strictEqual(r.licenseCost, 30);
  assert(r.pressure && r.pressure.active === true && r.pressure.rivalGuestFactor === 0.88);
  assert.strictEqual(r.netProfit, r.reconciliation);
}

/* 5h. Lịch sử giá & biểu đồ */
{
  const ph = S.createGame(makeRng(601), 'trade');
  assert.strictEqual(ph.priceHistory.length, 1);
  const snap0 = ph.priceHistory[0];
  assert.strictEqual(snap0.day, 1);
  const ids = DATA.commodityOrder.filter(id => id !== 'ruou').concat(DATA.sideCommodities);
  assert.deepStrictEqual(Object.keys(snap0.prices).sort(), DATA.regions.map(r => r.id).sort());
  for (const rid of Object.keys(snap0.prices)) {
    assert.deepStrictEqual(Object.keys(snap0.prices[rid]).sort(), ids.slice().sort());
    for (const cid of ids) {
      const v = snap0.prices[rid][cid];
      assert(Number.isInteger(v) && v > 0, 'Giá lịch sử phải là số nguyên dương');
    }
    assert(!('ruou' in snap0.prices[rid]));
    for (const cid of DATA.sideCommodities) {
      assert(Number.isInteger(snap0.prices[rid][cid]) && snap0.prices[rid][cid] > 0, 'Lịch sử giá phải có hàng Hồ cho thẻ thương hội');
    }
    for (const cid of DATA.tangExports) {
      assert(!(cid in snap0.prices[rid]), 'Hàng Đường không có giá bán lẻ khu vực');
    }
  }
  assert.deepStrictEqual(F.priceSnapshot(ph).prices, snap0.prices);
  for (let i = 0; i < 14; i++) S.endDay(ph, makeRng(700 + i));
  assert.strictEqual(ph.day, 15);
  assert.strictEqual(ph.priceHistory.length, 12, 'Lịch sử giá chỉ giữ tối đa 12 ngày');
  assert.strictEqual(ph.priceHistory[ph.priceHistory.length - 1].day, ph.day);
  for (let i = 1; i < ph.priceHistory.length; i++) {
    assert(ph.priceHistory[i].day > ph.priceHistory[i - 1].day, 'Lịch sử giá phải theo thứ tự ngày');
    assert.strictEqual(ph.priceHistory[i].day, ph.priceHistory[i - 1].day + 1);
  }
  for (const h of ph.priceHistory) {
    for (const rid in h.prices) for (const cid in h.prices[rid]) assert(Number.isInteger(h.prices[rid][cid]) && h.prices[rid][cid] > 0);
  }
  // Các con đường khác cũng có lịch sử giá
  for (const p of ['tavern', 'side']) {
    const s = S.createGame(makeRng(610), p);
    assert.strictEqual(s.priceHistory.length, 1);
    for (const cid of DATA.sideCommodities) {
      assert(Number.isInteger(s.priceHistory[0].prices[s.homeRegion][cid]) && s.priceHistory[0].prices[s.homeRegion][cid] > 0, 'Lịch sử giá tuyến ' + p + ' phải có hàng Hồ');
    }
  }
}

/* 5i. Mục tiêu ván & thành tựu xuyên ván */
{
  const gTrade = S.createGame(makeRng(701), 'trade');
  let gs = F.goalsFor(gTrade);
  assert.strictEqual(gs.length, 5);
  assert(gs.every(g => g.id && g.label && g.desc && g.target > 0 && typeof g.done === 'boolean' && typeof g.current === 'number'));
  let gm = Object.fromEntries(gs.map(g => [g.id, g]));
  assert.deepStrictEqual(Object.keys(gm).sort(), ['trade_assets_10k', 'trade_first_profit', 'trade_rep_60', 'trade_shipments_2', 'trade_warehouse_up'].sort());
  assert.strictEqual(gm.trade_first_profit.done, false);
  assert.strictEqual(gm.trade_assets_10k.done, false);
  assert.strictEqual(gm.trade_warehouse_up.done, false);
  gTrade.reports.push({ netProfit: 10 });
  gTrade.reputation.merchant = 60;
  gTrade.shipmentsHistory = [{ id: 's1' }, { id: 's2' }];
  gTrade.warehouse.capacity = 900;
  gTrade.cash = 10000;
  gs = F.goalsFor(gTrade);
  gm = Object.fromEntries(gs.map(g => [g.id, g]));
  assert.strictEqual(gm.trade_first_profit.done, true);
  assert.strictEqual(gm.trade_rep_60.done, true);
  assert.strictEqual(gm.trade_shipments_2.done, true);
  assert.strictEqual(gm.trade_warehouse_up.done, true);
  assert.strictEqual(gm.trade_warehouse_up.current, 900);
  assert.strictEqual(gm.trade_warehouse_up.target, 1100);
  assert.strictEqual(gm.trade_assets_10k.done, true);

  const gTav = S.createGame(makeRng(702), 'tavern');
  gs = F.goalsFor(gTav);
  assert.strictEqual(gs.length, 6, 'Chủ tửu lầu có 6 mục tiêu (thêm mục tiêu khế ước chi nhánh)');
  gm = Object.fromEntries(gs.map(g => [g.id, g]));
  assert.deepStrictEqual(Object.keys(gm).sort(), ['tav_first_brew', 'tav_first_branch', 'tav_first_guest', 'tav_level_2', 'tav_menu_4', 'tav_rep_50'].sort());
  assert.strictEqual(gm.tav_menu_4.current, 3, 'Thực đơn khởi đầu có 3 món');
  assert.strictEqual(gm.tav_menu_4.done, false);
  assert.strictEqual(gm.tav_first_branch.current, 0);
  assert.strictEqual(gm.tav_first_branch.target, 1);
  assert.strictEqual(gm.tav_first_branch.done, false);
  gTav.restaurant.menu.banh_mi.enabled = true;
  gTav.reports.push({ restaurantStats: { guestsTotal: 3 } });
  gTav.restaurant.level = 2;
  gTav.stats.brewsStarted = 1;
  gTav.stats.branchesSigned = 1;
  gTav.restaurant.reputation = 50;
  gs = F.goalsFor(gTav);
  gm = Object.fromEntries(gs.map(g => [g.id, g]));
  assert.strictEqual(gm.tav_menu_4.done, true);
  assert.strictEqual(gm.tav_first_guest.done, true);
  assert.strictEqual(gm.tav_level_2.done, true);
  assert.strictEqual(gm.tav_level_2.current, 2);
  assert.strictEqual(gm.tav_first_brew.done, true);
  assert.strictEqual(gm.tav_rep_50.done, true);
  assert.strictEqual(gm.tav_first_branch.done, true);
  assert.strictEqual(gm.tav_first_branch.current, 1);

  const gSide = S.createGame(makeRng(703), 'side');
  gs = F.goalsFor(gSide);
  gm = Object.fromEntries(gs.map(g => [g.id, g]));
  assert.deepStrictEqual(Object.keys(gm).sort(), ['side_assets_10k', 'side_first_barter', 'side_first_ho', 'side_guild_1000', 'side_ho_rep'].sort());
  assert(gs.every(g => !g.done), 'Ván mới tuyến Hồ chưa đạt mục tiêu nào');
  gSide.stats.hoBuys = 1;
  gm = Object.fromEntries(F.goalsFor(gSide).map(g => [g.id, g]));
  assert.strictEqual(gm.side_first_ho.done, true);
  assert.strictEqual(gm.side_first_barter.done, false);
  gSide.stats.hoBarters = 1;
  gSide.stats.guildRevenue = 1000;
  gSide.reputation.ho = 50;
  gSide.cash = 10000;
  gm = Object.fromEntries(F.goalsFor(gSide).map(g => [g.id, g]));
  assert(gm.side_first_ho.done && gm.side_first_barter.done && gm.side_guild_1000.done && gm.side_ho_rep.done && gm.side_assets_10k.done);
}
{
  const profEmpty = { version: '3.0.0', achievements: {}, pathsPlayed: [] };
  const done = (list, id) => list.find(a => a.id === id).done;
  const side = S.createGame(makeRng(704), 'side');
  let list = F.achievementList(side, profEmpty);
  assert.strictEqual(list.length, 13);
  assert(list.every(a => a.id && a.name && a.han && typeof a.done === 'boolean'));
  assert.strictEqual(done(list, 'first_ho'), false);
  assert.strictEqual(done(list, 'first_barter'), false);
  assert.strictEqual(done(list, 'guild_3000'), false);
  assert.strictEqual(done(list, 'asset_10k'), false);
  assert.strictEqual(done(list, 'three_paths'), false);
  side.stats.hoBuys = 1;
  list = F.achievementList(side, profEmpty);
  assert.strictEqual(done(list, 'first_ho'), true);
  assert.strictEqual(done(list, 'first_barter'), false);
  side.stats.hoBarters = 1;
  list = F.achievementList(side, profEmpty);
  assert.strictEqual(done(list, 'first_barter'), true);
  side.stats.guildRevenue = 3000;
  list = F.achievementList(side, profEmpty);
  assert.strictEqual(done(list, 'guild_3000'), true);
  side.cash = 10000;
  list = F.achievementList(side, profEmpty);
  assert.strictEqual(done(list, 'asset_10k'), true);
  assert.strictEqual(done(list, 'asset_30k'), false);
  side.cash = 30000;
  list = F.achievementList(side, profEmpty);
  assert.strictEqual(done(list, 'asset_30k'), true);
  side.reports.push({ netProfit: 5 });
  list = F.achievementList(side, profEmpty);
  assert.strictEqual(done(list, 'first_profit'), true);
  list = F.achievementList(side, { version: '3.0.0', achievements: {}, pathsPlayed: ['trade', 'tavern', 'side'] });
  assert.strictEqual(done(list, 'three_paths'), true);
  list = F.achievementList(side, { version: '3.0.0', achievements: {}, pathsPlayed: ['trade', 'tavern'] });
  assert.strictEqual(done(list, 'three_paths'), false);
  // Tuyến Hồ không thể mở khóa thành tựu chi nhánh
  side.stats.branchesSigned = 5; side.stats.branchRevenue = 50000;
  list = F.achievementList(side, profEmpty);
  assert.strictEqual(done(list, 'branch_first'), false);
  assert.strictEqual(done(list, 'branch_three'), false);
  assert.strictEqual(done(list, 'branch_10k'), false);

  const tav = S.createGame(makeRng(705), 'tavern');
  let lt = F.achievementList(tav, profEmpty);
  assert.strictEqual(done(lt, 'tavern_level2'), false);
  assert.strictEqual(done(lt, 'first_brew'), false);
  assert.strictEqual(done(lt, 'first_regular'), false);
  tav.restaurant.level = 2;
  tav.stats.brewsStarted = 1;
  tav.restaurant.lastDayStats = { guestsReturning: 1 };
  lt = F.achievementList(tav, profEmpty);
  assert.strictEqual(done(lt, 'tavern_level2'), true);
  assert.strictEqual(done(lt, 'first_brew'), true);
  assert.strictEqual(done(lt, 'first_regular'), true);
  const sideState2 = S.createGame(makeRng(707), 'side');
  assert.strictEqual(done(F.achievementList(sideState2, profEmpty), 'tavern_level2'), false);

  // Thành tựu khế ước chi nhánh (v3.0)
  const tavAch = S.createGame(makeRng(708), 'tavern');
  let la = F.achievementList(tavAch, profEmpty);
  assert.strictEqual(done(la, 'branch_first'), false);
  assert.strictEqual(done(la, 'branch_three'), false);
  assert.strictEqual(done(la, 'branch_10k'), false);
  tavAch.stats.branchesSigned = 1;
  la = F.achievementList(tavAch, profEmpty);
  assert.strictEqual(done(la, 'branch_first'), true);
  assert.strictEqual(done(la, 'branch_three'), false);
  tavAch.stats.branchRevenue = 9999;
  assert.strictEqual(done(F.achievementList(tavAch, profEmpty), 'branch_10k'), false);
  tavAch.stats.branchRevenue = 10000;
  assert.strictEqual(done(F.achievementList(tavAch, profEmpty), 'branch_10k'), true);
  tavAch.branches.covenants.push(
    { id: 'c1', siteId: 'dong', typeId: 'thue', active: true, depositHeld: 240, strikes: 0 },
    { id: 'c2', siteId: 'nam', typeId: 'chia', active: true, depositHeld: 192, strikes: 0 },
    { id: 'c3', siteId: 'tay', typeId: 'nhuong', active: true, depositHeld: 0, strikes: 0 }
  );
  la = F.achievementList(tavAch, profEmpty);
  assert.strictEqual(done(la, 'branch_three'), true, '3 chi nhánh đang hiệu lực phải mở khóa thành tựu branch_three');

  // Thành tựu đã lưu trong hồ sơ luôn được giữ, không phụ thuộc ván hiện tại
  const prof = { version: '3.0.0', achievements: { first_profit: true, three_paths: true, branch_first: true }, pathsPlayed: ['trade'] };
  const freshTrade = S.createGame(makeRng(706), 'trade');
  const lp = F.achievementList(freshTrade, prof);
  assert.strictEqual(done(lp, 'first_profit'), true);
  assert.strictEqual(done(lp, 'three_paths'), true);
  assert.strictEqual(done(lp, 'first_ho'), false);
}

/* 5j. Khế ước chi nhánh (v3.0) */
function freshTav(seed, opts) {
  opts = opts || {};
  const st = S.createGame(makeRng(seed), 'tavern');
  st.restaurant.level = opts.level || 3;
  st.restaurant.reputation = opts.rep != null ? opts.rep : 80;
  if (opts.cash != null) st.cash = opts.cash;
  if (opts.extra !== false) {
    for (const id of ['ca_chao', 'thit_kho']) if (st.restaurant.menu[id]) st.restaurant.menu[id].enabled = true;
  }
  if (opts.keepMenu) setMenuEnabled(st, opts.keepMenu);
  st.cashStart = st.cash;
  st.assetsStart = S.assets(st);
  return st;
}
function setMenuEnabled(st, ids) {
  for (const id in st.restaurant.menu) st.restaurant.menu[id].enabled = ids.indexOf(id) >= 0;
}
{
  // (a) Chặn theo con đường: thương nhân & Hồ thương không được ký khế ước chi nhánh
  for (const p of ['trade', 'side']) {
    const s = S.createGame(makeRng(801), p);
    s.cash = 50000; s.cashStart = 50000; s.assetsStart = S.assets(s);
    const el = F.branchEligibility(s, 'dong', 'thue');
    assert.strictEqual(el.ok, false);
    assert.strictEqual(el.pathOk, false);
    assert(/không ký khế ước chi nhánh/.test(el.error), 'Thông báo chặn tuyến ' + p + ': ' + el.error);
    const snap = JSON.stringify({ cash: s.cash, assets: S.assets(s), covs: s.branches.covenants.length });
    const r = S.opSignBranch(s, 'dong', 'thue');
    assert.strictEqual(r.ok, false);
    assert(/không ký khế ước chi nhánh/.test(r.error));
    assert.strictEqual(JSON.stringify({ cash: s.cash, assets: S.assets(s), covs: s.branches.covenants.length }), snap, 'Tuyến ' + p + ' không được thay đổi tiền/tài sản khi thử ký');
    assert.deepStrictEqual(S.branchNight(s, makeRng(1)), []);
    assert.strictEqual(S.opTerminateBranch(s, 'br1').ok, false);
    const rep = S.endDay(s, makeRng(2));
    assert.strictEqual(rep.revenueBranch, 0);
    assert.strictEqual(rep.branchCost, 0);
    assert.strictEqual(rep.branchDepositValue, 0);
    assert.strictEqual(rep.branchEvents.length, 0);
    assert.strictEqual(rep.branchStats.activeCount, 0);
    assert.strictEqual(s.stats.branchesSigned, 0);
  }
}
{
  // (b) Điều khoản tính hoàn toàn từ dữ liệu
  const st = freshTav(802, { level: 3, rep: 80, cash: 5000 });
  let t = F.branchTerms(st, 'dong', 'thue');
  assert.deepStrictEqual(
    { deposit: t.deposit, openingCost: t.openingCost, upfront: t.upfront, rent: t.rent, wages: t.wages, share: t.shareRate, brandFee: t.brandFee, lock: t.lockInDays, reqMenu: t.reqMenu, reqScore: t.reqScore, seats: t.seats, operating: t.operating },
    { deposit: 240, openingCost: 170, upfront: 410, rent: 48, wages: 40, share: 0, brandFee: 0, lock: 4, reqMenu: 3, reqScore: 48, seats: 28, operating: true }
  );
  t = F.branchTerms(st, 'dong', 'chia');
  assert.deepStrictEqual(
    { deposit: t.deposit, openingCost: t.openingCost, upfront: t.upfront, rent: t.rent, wages: t.wages, share: t.shareRate, lock: t.lockInDays, reqMenu: t.reqMenu, reqScore: t.reqScore, operating: t.operating, demandMult: t.demandMult },
    { deposit: 144, openingCost: 119, upfront: 263, rent: 31, wages: 32, share: 0.12, lock: 4, reqMenu: 3, reqScore: 52, operating: true, demandMult: 1.08 }
  );
  t = F.branchTerms(st, 'dong', 'nhuong');
  assert.deepStrictEqual(
    { deposit: t.deposit, openingCost: t.openingCost, upfront: t.upfront, rent: t.rent, wages: t.wages, brandFeeBase: t.brandFeeBase, brandFee: t.brandFee, lock: t.lockInDays, reqMenu: t.reqMenu, reqScore: t.reqScore, operating: t.operating },
    { deposit: 0, openingCost: 136, upfront: 136, rent: 0, wages: 0, brandFeeBase: 80, brandFee: 94, lock: 3, reqMenu: 4, reqScore: 56, operating: false }
  );
  assert.strictEqual(F.branchDepositValue(st), 0);
  // Phí thương hiệu thay đổi theo danh tiếng quán
  t = F.branchTerms(st, 'dong', 'nhuong'); // rep 80
  st.restaurant.reputation = 20;
  assert.strictEqual(F.branchTerms(st, 'dong', 'nhuong').brandFee, 66, 'Phí hiệu tại rep 20 = 80 × (0,7 + 0,12) = 65,6 → 66');
  st.restaurant.reputation = 100;
  assert.strictEqual(F.branchTerms(st, 'dong', 'nhuong').brandFee, 104, 'Phí hiệu tại rep 100 = 80 × 1,3');
  // Nhà Kinh đô đắt hơn hẳn
  const k = F.branchTerms(st, 'kinh_do', 'thue');
  assert.deepStrictEqual([k.deposit, k.openingCost, k.rent, k.wages, k.seats], [950, 650, 140, 105, 56]);
  // Phí mua nguyên liệu tại chỗ theo khu vực × hệ số địa điểm
  assert.strictEqual(F.branchLocalPrice(st, 'dong', 'gao'), Math.round(F.commodity('gao').baseBuy * F.region('thanh_dong').priceFactor * 1.15));
  assert(F.branchLocalPrice(st, 'kinh_do', 'gao') > F.branchLocalPrice(st, 'dong', 'gao'));
}
{
  // (c) Điều kiện mở & hạn mức theo cấp
  const low = S.createGame(makeRng(803), 'tavern');
  assert.strictEqual(F.branchMaxActive(low), 0);
  let e = F.branchEligibility(low, 'dong', 'thue');
  assert.strictEqual(e.ok, false);
  assert.strictEqual(e.checks.length, 9);
  assert.deepStrictEqual(e.checks.map(c => c.id), ['path', 'level', 'rep', 'slots', 'site', 'cooldown', 'menu', 'score', 'cash']);
  assert(e.checks.every(c => c.id && c.label && c.detail && typeof c.ok === 'boolean'));
  assert.strictEqual(e.checks.find(c => c.id === 'level').ok, false);
  assert.strictEqual(e.checks.find(c => c.id === 'slots').ok, false);
  assert.strictEqual(S.opSignBranch(low, 'dong', 'thue').ok, false);
  low.restaurant.level = 2; low.restaurant.reputation = 40; low.cash = 5000; low.cashStart = 5000; low.assetsStart = S.assets(low);
  assert.strictEqual(F.branchMaxActive(low), 1);
  e = F.branchEligibility(low, 'dong', 'thue');
  assert.strictEqual(e.ok, true, 'Tửu lầu cấp 2, rep 40, 3 món mặc định phải đủ điều kiện Thành Đông thuê quán: ' + e.error);
  assert(e.checks.every(c => c.ok));
  // Kinh đô/Thành Tây yêu cầu cấp 3, Thành Nam cần rep 35
  assert.strictEqual(F.branchEligibility(low, 'tay', 'thue').checks.find(c => c.id === 'level').ok, false);
  assert.strictEqual(F.branchEligibility(low, 'kinh_do', 'thue').checks.find(c => c.id === 'level').ok, false);
  low.restaurant.reputation = 30;
  assert.strictEqual(F.branchEligibility(low, 'nam', 'thue').checks.find(c => c.id === 'rep').ok, false);
  assert.strictEqual(F.branchEligibility(low, 'dong', 'thue').checks.find(c => c.id === 'rep').ok, true);
  // Nhượng quyền đòi 4 món; thực đơn mặc định 3 món nên chưa đủ chuẩn
  low.restaurant.reputation = 40;
  e = F.branchEligibility(low, 'dong', 'nhuong');
  assert.strictEqual(e.ok, false);
  assert.strictEqual(e.standard.menuOk, false);
  assert.strictEqual(e.checks.find(c => c.id === 'menu').ok, false);
  // Thiếu tiền mặt so với cọc + phí mở
  low.cash = 409;
  e = F.branchEligibility(low, 'dong', 'thue');
  assert.strictEqual(e.ok, false);
  assert.strictEqual(e.checks.find(c => c.id === 'cash').ok, false);
  const r = S.opSignBranch(low, 'dong', 'thue');
  assert.strictEqual(r.ok, false);
  assert.strictEqual(low.cash, 409);
  assert.strictEqual(low.branches.covenants.length, 0);
  // Hạn mức cấp 2 chỉ 1 chi nhánh
  low.cash = 5000; low.cashStart = 5000; low.assetsStart = S.assets(low);
  assert.strictEqual(S.opSignBranch(low, 'dong', 'thue').ok, true);
  e = F.branchEligibility(low, 'nam', 'thue');
  assert.strictEqual(e.ok, false);
  assert.strictEqual(e.checks.find(c => c.id === 'slots').ok, false);
  assert.strictEqual(e.activeCount, 1);
  assert.strictEqual(e.maxActive, 1);
  assert.strictEqual(S.opSignBranch(low, 'nam', 'thue').ok, false);
  assert.strictEqual(low.branches.covenants.length, 1);
}
{
  // (d) Ký khế ước: cọc thành tài sản, phí mở vào chi phí, phí mở làm giảm tài sản ròng
  const st = freshTav(804, { level: 3, rep: 80, cash: 5000 });
  const beforeAssets = S.assets(st);
  assert.strictEqual(F.totalAssetsSnapshot(st), beforeAssets);
  const r = S.opSignBranch(st, 'dong', 'thue');
  assert.strictEqual(r.ok, true, r.error);
  const cov = r.covenant;
  assert.strictEqual(cov.siteId, 'dong'); assert.strictEqual(cov.typeId, 'thue');
  assert.strictEqual(cov.signedDay, st.day); assert.strictEqual(cov.lockInDay, st.day + 4);
  assert.strictEqual(cov.deposit, 240); assert.strictEqual(cov.depositHeld, 240);
  assert.strictEqual(cov.strikes, 0); assert.strictEqual(cov.active, true); assert.strictEqual(cov.lastStats, null);
  assert.strictEqual(st.cash, 5000 - 410);
  assert.strictEqual(st.ledger.depositOut, 240, 'Cọc ghi vào dòng tiền depositOut');
  assert.strictEqual(st.ledger.branchCost, 170, 'Phí mở ghi vào chi phí branchCost');
  assert.strictEqual(st.ledger.cashOut, 410);
  assert.strictEqual(st.ledger.depositRefund, 0);
  assert.strictEqual(F.branchDepositValue(st), 240);
  assert.strictEqual(S.assets(st), beforeAssets - 170, 'Tài sản ròng chỉ giảm đúng phí mở, cọc vẫn là tài sản');
  assert.strictEqual(F.totalAssetsSnapshot(st), S.assets(st));
  assert.strictEqual(st.branches.covenants.length, 1);
  assert.strictEqual(st.branches.totalSigned, 1);
  assert.strictEqual(st.stats.branchesSigned, 1);
  // Mỗi địa điểm chỉ 1 khế ước hiệu lực
  let e = F.branchEligibility(st, 'dong', 'chia');
  assert.strictEqual(e.ok, false);
  assert.strictEqual(e.checks.find(c => c.id === 'site').ok, false);
  assert.strictEqual(S.opSignBranch(st, 'dong', 'chia').ok, false);
  // Ký thêm 2 chi nhánh khác (cấp 3 tối đa 3)
  const r2 = S.opSignBranch(st, 'nam', 'chia');
  assert.strictEqual(r2.ok, true, r2.error);
  const r3 = S.opSignBranch(st, 'tay', 'nhuong');
  assert.strictEqual(r3.ok, true, r3.error);
  assert.strictEqual(st.branches.covenants.length, 3);
  assert.strictEqual(st.ledger.branchCost, 170 + 161 + 288);
  assert.strictEqual(st.ledger.depositOut, 240 + 192 + 0);
  assert.strictEqual(F.branchDepositValue(st), 432);
  assert.strictEqual(st.cash, 5000 - 410 - 353 - 288);
  assert.strictEqual(S.assets(st), beforeAssets - 619);
  e = F.branchEligibility(st, 'kinh_do', 'thue');
  assert.strictEqual(e.ok, false, 'Đủ 3 chi nhánh thì không ký thêm được');
  assert.strictEqual(e.checks.find(c => c.id === 'slots').ok, false);
  assert.strictEqual(e.checks.find(c => c.id === 'cash').ok, true);
  assert.strictEqual(S.opSignBranch(st, 'kinh_do', 'thue').ok, false);
  assert.strictEqual(st.branches.covenants.length, 3);
  const sum = F.branchSummary(st);
  assert.strictEqual(sum.activeCount, 3); assert.strictEqual(sum.maxActive, 3); assert.strictEqual(sum.depositHeld, 432);
  assert.strictEqual(sum.covenants.length, 3);
  assert(sum.covenants.every(x => x.site && x.type && x.terms && x.standard && x.forecast));
}
{
  // (e) Dự phóng đầy đủ trước khi ký
  const st = freshTav(812, { level: 3, rep: 80, cash: 6000 });
  let fc = F.branchForecast(st, 'dong', 'thue');
  assert.strictEqual(fc.eligible, true);
  let f = fc.forecast;
  assert.strictEqual(f.kind, 'operating'); assert.strictEqual(f.standardPassed, true);
  assert.strictEqual(f.seats, 28);
  assert.strictEqual(f.share, 0); assert.strictEqual(f.brandFee, 0);
  assert.strictEqual(f.totalCost, f.localIngredientCost + f.serviceCost + f.rent + f.wages + f.share);
  assert.strictEqual(f.net, f.revenue - f.totalCost);
  assert(f.lowGuests <= f.highGuests && f.lowRevenue <= f.highRevenue);
  assert.strictEqual(f.lowNet, f.lowRevenue - f.lowTotalCost);
  assert.strictEqual(f.highNet, f.highRevenue - f.highTotalCost);
  assert(fc.warnings.some(w => /kho chung/.test(w)), 'Cần cảnh báo dự phóng nguyên liệu tính theo giá mua tại chỗ');
  // Chưa đủ điều kiện vẫn có dự phóng để xem
  const stLow = freshTav(818, { level: 2, rep: 40 });
  let fcLocked = F.branchForecast(stLow, 'kinh_do', 'thue');
  assert.strictEqual(fcLocked.eligible, false);
  assert.strictEqual(fcLocked.forecast.kind, 'operating');
  // Chưa đạt chuẩn vận hành → không mở cửa, vẫn mất thuê + lương
  setMenuEnabled(st, ['chao_gao']);
  fc = F.branchForecast(st, 'dong', 'thue');
  assert.strictEqual(fc.standardPassed, false);
  assert.strictEqual(fc.eligible, false);
  f = fc.forecast;
  assert.strictEqual(f.standardPassed, false);
  assert.strictEqual(f.guests, 0); assert.strictEqual(f.revenue, 0);
  assert.strictEqual(f.totalCost, 88); assert.strictEqual(f.net, -88);
  assert(fc.warnings.length > 0);
  // Nhượng quyền: doanh thu = phí thương hiệu, không có chi phí vận hành
  const sn = freshTav(813, { level: 3, rep: 80, cash: 6000 });
  fc = F.branchForecast(sn, 'tay', 'nhuong');
  assert.strictEqual(fc.eligible, true, fc.eligibility.error);
  f = fc.forecast;
  assert.strictEqual(f.kind, 'nhuong'); assert.strictEqual(f.standardPassed, true);
  assert.strictEqual(f.brandFee, 195, 'Thành Tây nhuong: brandFeeBase 165 × 1,18 = 194,7 → 195');
  assert.strictEqual(f.revenue, f.brandFee); assert.strictEqual(f.totalCost, 0); assert.strictEqual(f.net, f.brandFee);
  assert.strictEqual(f.guests, 0);
  setMenuEnabled(sn, ['chao_gao', 'com_gao', 'rau_xao']);
  fc = F.branchForecast(sn, 'tay', 'nhuong');
  assert.strictEqual(fc.standardPassed, false);
  assert.strictEqual(fc.forecast.revenue, 0); assert.strictEqual(fc.forecast.net, 0);
  assert(fc.warnings.length > 0);
  const nf = F.branchNightForecast(st);
  assert.strictEqual(nf.items.length, 0);
  assert.strictEqual(nf.expectedRevenue, 0); assert.strictEqual(nf.expectedCost, 0); assert.strictEqual(nf.expectedNet, 0);
}
{
  // (f) Đêm vận hành chi nhánh Thuê quán & Hợp tác chia lãi + đối chiếu báo cáo
  const st = freshTav(807, { level: 3, rep: 80, cash: 5000 });
  const r = S.opSignBranch(st, 'dong', 'thue');
  assert.strictEqual(r.ok, true, r.error);
  const report = S.endDay(st, makeRng(8807));
  assert.strictEqual(report.netProfit, report.reconciliation, 'Lợi nhuận phải bằng thay đổi tài sản');
  assert.strictEqual(report.assetsEnd, report.assetsStart + report.netProfit);
  assert.strictEqual(report.cashEnd, report.cashStart + report.cashIn - report.cashOut);
  assert.strictEqual(report.branchEvents.length, 1);
  const ev = report.branchEvents[0];
  assert.strictEqual(ev.type, 'operating'); assert.strictEqual(ev.siteId, 'dong');
  assert(ev.guests > 0 && ev.guests <= 28, 'Số khách chi nhánh phải trong 0..28: ' + ev.guests);
  assert.strictEqual(ev.rent, 48); assert.strictEqual(ev.wages, 40);
  assert.strictEqual(ev.share, 0); assert.strictEqual(ev.brandFee, 0);
  assert.strictEqual(ev.serviceCost, ev.guests * 2);
  assert(ev.localCost >= 0);
  assert.strictEqual(ev.totalCost, ev.rent + ev.wages + ev.localCost + ev.serviceCost + ev.share);
  assert.strictEqual(ev.net, ev.revenue - ev.totalCost);
  assert(ev.revenue > 0);
  assert.strictEqual(report.revenueBranch, ev.revenue, 'Chỉ có 1 chi nhánh nên doanh thu chi nhánh = doanh thu đêm của nó');
  assert.strictEqual(report.branchCost, 170 + ev.totalCost, 'Chi phí chi nhánh = phí mở hôm ký + chi phí đêm');
  assert.strictEqual(report.branchDepositValue, 240);
  assert.strictEqual(report.depositOut, 240);
  assert.strictEqual(report.depositRefund, 0);
  assert.strictEqual(report.branchStats.activeCount, 1);
  assert.strictEqual(report.branchStats.depositHeld, 240);
  assert.strictEqual(report.branchStats.totalRevenue, ev.revenue);
  assert.strictEqual(report.totalRevenue, report.revenueTrade + report.revenueFood + report.revenueWine + report.revenueSide + report.revenueBranch);
  assert.strictEqual(report.totalExpense, report.cogs + report.spoilageLoss + report.transportCost + report.warehouseCost + report.laborCost + report.restaurantCost + report.branchCost + report.licenseCost + report.tax + report.otherCost);
  assert.strictEqual(st.lastEndDay.branchEvents.length, 1);
  assert.strictEqual(st.branches.covenants[0].lastStats.revenue, ev.revenue);
  assert.strictEqual(st.assetsStart, report.assetsEnd, 'Cọc chi nhánh phải được giữ trong tài sản đầu ngày kế tiếp');
  assert.strictEqual(st.stats.branchRevenue, ev.revenue);
  assert(st.stats.branchNights >= 1);
  assert.strictEqual(st.ledger.revenueBranch, 0, 'Sổ ngày mới phải reset doanh thu chi nhánh');
  assert.strictEqual(st.ledger.branchCost, 0, 'Sổ ngày mới phải reset chi phí chi nhánh');

  // Hợp tác chia lãi: thuê/lương thấp hơn, chia 12% doanh thu, sức hút +8%
  const sc = freshTav(808, { level: 3, rep: 80, cash: 5000 });
  const rc = S.opSignBranch(sc, 'nam', 'chia');
  assert.strictEqual(rc.ok, true, rc.error);
  const repc = S.endDay(sc, makeRng(8808));
  assert.strictEqual(repc.netProfit, repc.reconciliation);
  const evc = repc.branchEvents[0];
  assert.strictEqual(evc.type, 'operating');
  assert(evc.guests > 0 && evc.guests <= 32);
  assert.strictEqual(evc.rent, 36); assert.strictEqual(evc.wages, 37);
  assert.strictEqual(evc.share, Math.round(evc.revenue * 0.12));
  assert(evc.share > 0, 'Chi nhánh chia lãi có khách phải chia 12% doanh thu');
  assert.strictEqual(evc.totalCost, evc.rent + evc.wages + evc.localCost + evc.serviceCost + evc.share);
  assert.strictEqual(evc.net, evc.revenue - evc.totalCost);
  assert.strictEqual(repc.revenueBranch, evc.revenue);
  assert.strictEqual(repc.branchCost, 161 + evc.totalCost);
  assert.strictEqual(repc.totalRevenue, repc.revenueTrade + repc.revenueFood + repc.revenueWine + repc.revenueSide + repc.revenueBranch);
  assert.strictEqual(repc.totalExpense, repc.cogs + repc.spoilageLoss + repc.transportCost + repc.warehouseCost + repc.laborCost + repc.restaurantCost + repc.branchCost + repc.licenseCost + repc.tax + repc.otherCost);
}
{
  // (g) Đêm nhượng quyền: không thuê/lương/nguyên liệu, nhận phí thương hiệu theo danh tiếng
  const st = freshTav(809, { level: 3, rep: 80, cash: 5000 });
  const r = S.opSignBranch(st, 'tay', 'nhuong');
  assert.strictEqual(r.ok, true, r.error);
  assert.strictEqual(st.cash, 5000 - 288);
  assert.strictEqual(st.ledger.branchCost, 288);
  const report = S.endDay(st, makeRng(8809));
  assert.strictEqual(report.netProfit, report.reconciliation);
  assert.strictEqual(report.branchEvents.length, 1);
  const ev = report.branchEvents[0];
  assert.strictEqual(ev.type, 'brandfee');
  assert.strictEqual(ev.guests, 0); assert.strictEqual(ev.open, true);
  assert(ev.brandFee > 0); assert.strictEqual(ev.revenue, ev.brandFee); assert.strictEqual(ev.net, ev.brandFee);
  assert.strictEqual(ev.totalCost, 0);
  assert.strictEqual(ev.rent, 0); assert.strictEqual(ev.wages, 0); assert.strictEqual(ev.share, 0);
  assert.strictEqual(ev.localCost, 0); assert.strictEqual(ev.serviceCost, 0);
  assert.strictEqual(report.revenueBranch, ev.brandFee);
  assert.strictEqual(report.branchCost, 288, 'Nhượng quyền không phát sinh chi phí vận hành ban đêm');
  assert.strictEqual(report.branchDepositValue, 0);
  assert.strictEqual(report.depositOut, 0);
  assert.strictEqual(st.stats.branchRevenue, ev.brandFee);
  assert.strictEqual(st.stats.branchBrandFees, ev.brandFee);
  assert.strictEqual(report.totalRevenue, report.revenueFood + report.revenueWine + report.revenueBranch);
  assert.strictEqual(report.totalExpense, report.cogs + report.spoilageLoss + report.transportCost + report.warehouseCost + report.laborCost + report.restaurantCost + report.branchCost + report.licenseCost + report.tax + report.otherCost);
}
{
  // (h) Không đạt chuẩn: strike → hồi phục khi đạt lại; 3 strike liên tiếp → tự chấm dứt, mất cọc
  const st = freshTav(810, { level: 2, rep: 40, cash: 5000 });
  const r = S.opSignBranch(st, 'dong', 'thue');
  assert.strictEqual(r.ok, true, r.error);
  const cov = r.covenant;
  setMenuEnabled(st, ['chao_gao']);
  assert.strictEqual(F.branchStandard(st, 'dong', 'thue').passed, false);
  let evs = S.branchNight(st, makeRng(8810));
  assert.strictEqual(evs.length, 1);
  assert.strictEqual(evs[0].type, 'strike');
  assert.strictEqual(evs[0].strikes, 1); assert.strictEqual(evs[0].beforeStrikes, 0);
  assert.strictEqual(evs[0].open, false); assert.strictEqual(evs[0].guests, 0); assert.strictEqual(evs[0].revenue, 0);
  assert.strictEqual(evs[0].totalCost, 88); assert.strictEqual(evs[0].net, -88);
  assert.strictEqual(cov.strikes, 1);
  assert.strictEqual(st.cash, 5000 - 410 - 88, 'Đêm không đạt chuẩn vẫn phải trả thuê + lương');
  assert.strictEqual(st.ledger.branchCost, 170 + 88);
  // Đạt chuẩn trở lại → strike về 0
  setMenuEnabled(st, ['chao_gao', 'com_gao', 'rau_xao']);
  evs = S.branchNight(st, makeRng(8811));
  assert.strictEqual(evs[0].type, 'operating');
  assert.strictEqual(cov.strikes, 0);
  assert(evs[0].revenue > 0);
  // Mất chuẩn 3 đêm liên tiếp → chấm dứt, mất toàn bộ cọc, trừ uy tín
  setMenuEnabled(st, ['chao_gao']);
  const payBefore = st.reputation.payment, repBefore = st.restaurant.reputation;
  const costBefore = st.ledger.branchCost, cashBefore = st.cash;
  const ev1 = S.branchNight(st, makeRng(8812))[0];
  const ev2 = S.branchNight(st, makeRng(8813))[0];
  const ev3 = S.branchNight(st, makeRng(8814))[0];
  assert.deepStrictEqual([ev1.type, ev2.type, ev3.type], ['strike', 'strike', 'breached']);
  assert.deepStrictEqual([ev1.strikes, ev2.strikes, ev3.strikes], [1, 2, 3]);
  assert.strictEqual(ev3.terminated, true); assert.strictEqual(ev3.terminatedReason, 'strikes');
  assert.strictEqual(ev3.forfeitedDeposit, 240);
  assert.strictEqual(ev3.totalCost, 88 + 240, 'Chi phí đêm vi phạm gồm thuê + lương + cọc bị mất');
  assert.strictEqual(ev3.net, -ev3.totalCost);
  assert.strictEqual(st.branches.covenants.length, 0);
  assert.strictEqual(st.branches.totalBreached, 1); assert.strictEqual(st.branches.totalClosed, 0);
  assert.strictEqual(st.branches.history[0].action, 'breached');
  assert.strictEqual(st.branches.history[0].forfeited, 240);
  assert.strictEqual(st.branches.history[0].refunded, 0);
  assert.strictEqual(st.reputation.payment, payBefore - 4);
  assert.strictEqual(st.restaurant.reputation, repBefore - 2);
  assert.strictEqual(st.branches.cooldowns.dong, st.day + 3);
  assert.strictEqual(st.cash, cashBefore - 3 * 88, 'Mất cọc là bút toán xóa tài sản, không phải dòng tiền');
  assert.strictEqual(st.ledger.branchCost, costBefore + 3 * 88 + 240, 'Cọc bị mất ghi vào chi phí chi nhánh');
  assert.strictEqual(st.ledger.depositRefund, 0);
  assert.strictEqual(F.branchDepositValue(st), 0);
  assert.strictEqual(S.branchNight(st, makeRng(8815)).length, 0, 'Không còn khế ước hiệu lực thì không chạy đêm nữa');
  // Đang trong thời gian chờ 3 ngày → không ký lại được
  const eBlocked = F.branchEligibility(st, 'dong', 'thue');
  assert.strictEqual(eBlocked.ok, false);
  assert.strictEqual(eBlocked.checks.find(c => c.id === 'cooldown').ok, false);
  assert.strictEqual(S.opSignBranch(st, 'dong', 'thue').ok, false);
}
{
  // (i) Nhượng quyền không đạt chuẩn → 0 phí + strike (không mất tiền vì không cọc/lương)
  const st = freshTav(811, { level: 3, rep: 80, cash: 5000 });
  const r = S.opSignBranch(st, 'tay', 'nhuong');
  assert.strictEqual(r.ok, true, r.error);
  setMenuEnabled(st, ['chao_gao', 'com_gao', 'rau_xao']);
  assert.strictEqual(F.branchStandard(st, 'tay', 'nhuong').passed, false);
  const cashBefore = st.cash, costBefore = st.ledger.branchCost;
  const ev = S.branchNight(st, makeRng(8816))[0];
  assert.strictEqual(ev.type, 'strike');
  assert.strictEqual(ev.revenue, 0); assert.strictEqual(ev.totalCost, 0); assert.strictEqual(ev.net, 0);
  assert.strictEqual(st.cash, cashBefore);
  assert.strictEqual(st.ledger.branchCost, costBefore);
  assert.strictEqual(st.branches.covenants[0].strikes, 1);
  // Vi phạm đủ 3 đêm: chấm dứt, không có cọc để mất
  S.branchNight(st, makeRng(8817));
  const ev3 = S.branchNight(st, makeRng(8818))[0];
  assert.strictEqual(ev3.type, 'breached'); assert.strictEqual(ev3.forfeitedDeposit, 0);
  assert.strictEqual(st.branches.covenants.length, 0);
  assert.strictEqual(st.branches.totalBreached, 1);
  assert.strictEqual(st.branches.cooldowns.tay, st.day + 3);
  assert.strictEqual(st.ledger.depositRefund, 0);
}
{
  // (j) Chấm dứt trước khóa → mất cọc; sau khóa → hoàn cọc, không ảnh hưởng lãi lỗ
  const st = freshTav(814, { level: 3, rep: 80, cash: 5000 });
  let r = S.opSignBranch(st, 'dong', 'thue');
  assert.strictEqual(r.ok, true, r.error);
  const cov = r.covenant;
  const cashAfterSign = st.cash, assetsAfterSign = S.assets(st), costAfterSign = st.ledger.branchCost;
  let res = S.opTerminateBranch(st, cov.id);
  assert.strictEqual(res.ok, true);
  assert.strictEqual(res.locked, true);
  assert.strictEqual(res.refunded, 0); assert.strictEqual(res.forfeited, 240);
  assert.strictEqual(res.cooldownUntil, st.day + 3);
  assert.strictEqual(st.cash, cashAfterSign, 'Chấm dứt sớm không hoàn cọc → không có dòng tiền vào');
  assert.strictEqual(st.ledger.branchCost, costAfterSign + 240, 'Cọc mất ghi chi phí');
  assert.strictEqual(st.ledger.depositRefund, 0);
  assert.strictEqual(S.assets(st), assetsAfterSign - 240);
  assert.strictEqual(st.branches.covenants.length, 0);
  assert.strictEqual(st.branches.totalClosed, 1); assert.strictEqual(st.branches.totalBreached, 0);
  assert.strictEqual(st.branches.history[0].action, 'closed');
  assert.strictEqual(st.branches.history[0].locked, true);
  assert.strictEqual(st.branches.history[0].forfeited, 240);
  assert.strictEqual(F.branchDepositValue(st), 0);
  assert.strictEqual(st.branches.cooldowns.dong, st.day + 3);
  assert.strictEqual(S.opTerminateBranch(st, cov.id).ok, false);
  assert.strictEqual(S.opSignBranch(st, 'dong', 'thue').ok, false, 'Đang cooldown không được ký lại');
  // Hết cooldown → ký lại được
  st.day = st.branches.cooldowns.dong;
  assert.strictEqual(F.branchEligibility(st, 'dong', 'thue').checks.find(c => c.id === 'cooldown').ok, true);
  assert.strictEqual(S.opSignBranch(st, 'dong', 'thue').ok, true);

  // Sau khóa: hoàn cọc, không có chi phí mới
  const s2 = freshTav(815, { level: 3, rep: 80, cash: 5000 });
  r = S.opSignBranch(s2, 'dong', 'thue');
  assert.strictEqual(r.ok, true, r.error);
  const cov2 = r.covenant;
  s2.day = cov2.lockInDay;
  const cashBefore2 = s2.cash, assetsBefore2 = S.assets(s2), costBefore2 = s2.ledger.branchCost;
  res = S.opTerminateBranch(s2, cov2.id);
  assert.strictEqual(res.ok, true);
  assert.strictEqual(res.locked, false);
  assert.strictEqual(res.refunded, 240); assert.strictEqual(res.forfeited, 0);
  assert.strictEqual(s2.cash, cashBefore2 + 240, 'Hoàn cọc vào tiền mặt');
  assert.strictEqual(s2.ledger.depositRefund, 240);
  assert.strictEqual(s2.ledger.cashIn, 240);
  assert.strictEqual(s2.ledger.branchCost, costBefore2, 'Hoàn cọc không ghi chi phí');
  assert.strictEqual(S.assets(s2), assetsBefore2, 'Hoàn cọc chỉ chuyển từ tài sản cọc sang tiền mặt');
  assert.strictEqual(F.branchDepositValue(s2), 0);
  assert.strictEqual(res.cooldownUntil, s2.day + 3);
  assert.strictEqual(s2.branches.history[0].locked, false);
  assert.strictEqual(s2.branches.history[0].refunded, 240);
}
{
  // (k) Tích hợp 3 chi nhánh cùng đêm + thành tựu + báo cáo
  const st = freshTav(816, { level: 3, rep: 80, cash: 6000 });
  assert.strictEqual(S.opSignBranch(st, 'dong', 'thue').ok, true);
  assert.strictEqual(S.opSignBranch(st, 'nam', 'chia').ok, true);
  assert.strictEqual(S.opSignBranch(st, 'tay', 'nhuong').ok, true);
  const nf = F.branchNightForecast(st);
  assert.strictEqual(nf.items.length, 3);
  assert.strictEqual(nf.expectedRevenue, nf.items.reduce((s, x) => s + x.fc.revenue, 0));
  assert.strictEqual(nf.expectedCost, nf.items.reduce((s, x) => s + x.fc.totalCost, 0));
  assert.strictEqual(nf.expectedNet, nf.expectedRevenue - nf.expectedCost);
  assert.strictEqual(nf.failing.length, 0);
  const rep = S.endDay(st, makeRng(8816));
  assert.strictEqual(rep.netProfit, rep.reconciliation);
  assert.strictEqual(rep.assetsEnd, rep.assetsStart + rep.netProfit);
  assert.strictEqual(rep.cashEnd, rep.cashStart + rep.cashIn - rep.cashOut);
  assert.strictEqual(rep.branchEvents.length, 3);
  assert.deepStrictEqual(rep.branchEvents.map(e => e.type).sort(), ['brandfee', 'operating', 'operating']);
  assert.strictEqual(rep.branchDepositValue, 432);
  assert.strictEqual(rep.branchStats.activeCount, 3);
  assert.strictEqual(rep.branchStats.totalSigned, 3);
  assert.strictEqual(rep.branchStats.depositHeld, 432);
  assert.strictEqual(rep.branchStats.totalRevenue, st.stats.branchRevenue);
  assert(rep.branchStats.totalBrandFees > 0);
  assert(rep.revenueBranch > 0);
  assert(rep.branchCost >= 619, 'Chi phí chi nhánh phải gồm phí mở 3 khế ước (170 + 161 + 288) + chi phí đêm');
  assert.strictEqual(rep.totalRevenue, rep.revenueTrade + rep.revenueFood + rep.revenueWine + rep.revenueSide + rep.revenueBranch);
  assert.strictEqual(rep.totalExpense, rep.cogs + rep.spoilageLoss + rep.transportCost + rep.warehouseCost + rep.laborCost + rep.restaurantCost + rep.branchCost + rep.licenseCost + rep.tax + rep.otherCost);
  const la = F.achievementList(st, { version: '3.0.0', achievements: {}, pathsPlayed: ['tavern'] });
  const doneA = id => la.find(a => a.id === id).done;
  assert.strictEqual(doneA('branch_first'), true);
  assert.strictEqual(doneA('branch_three'), true);
  assert.strictEqual(doneA('branch_10k'), rep.branchStats.totalRevenue >= 10000);
}

/* 6. Fuzz nhiều ngày, kiểm tra cân đối kế toán */
function checkState(state, label) {
  const json = JSON.stringify(state);
  assert(!/NaN|undefined/.test(json), label + ': state chứa NaN/undefined');
  for (const id in state.inventory) {
    for (const lot of state.inventory[id]) {
      assert(lot.qty >= -1e-9, label + ': tồn âm ' + id);
      assert(lot.totalCost >= -1e-9, label + ': giá vốn âm ' + id);
      assert(lot.quality >= 0 && lot.quality <= 100, label + ': quality sai');
      assert(lot.freshness >= 0 && lot.freshness <= 100, label + ': freshness sai');
    }
  }
  assert(F.warehouseUsed(state) <= state.warehouse.capacity + 1.01, label + ': vượt sức chứa kho ' + F.warehouseUsed(state) + '/' + state.warehouse.capacity);
  assert(state.cash === Math.round(state.cash), label + ': tiền mặt lẻ');
  assert(state.restaurant.reputation >= 0 && state.restaurant.reputation <= 100);
  for (const k in state.reputation) {
    assert(state.reputation[k] >= -0.01 && state.reputation[k] <= 100.01, label + ': uy tín ' + k + ' ngoài khoảng');
  }
  assert(state.restaurant.cleanliness >= 0 && state.restaurant.cleanliness <= 100);
  for (const w of state.wines) { assert(w.qty >= -1e-9, label + ': rượu âm'); assert(w.totalCost >= -1e-9, label + ': giá vốn rượu âm'); }
  for (const dl of state.deliveries || []) {
    assert(dl.qty > 0 && dl.totalCost >= 0, label + ': đơn giao hàng sai');
    assert(dl.arriveDay > state.day, label + ': hàng giao phải còn đang chờ');
    assert(dl.risk === undefined || (dl.risk >= 0 && dl.risk <= 1), label + ': rủi ro đơn sai');
  }
  assert(Array.isArray(state.priceHistory) && state.priceHistory.length >= 1 && state.priceHistory.length <= 12, label + ': lịch sử giá sai số lượng');
  assert.strictEqual(state.priceHistory[state.priceHistory.length - 1].day, state.day, label + ': lịch sử giá phải có hôm nay');
  for (const h of state.priceHistory) {
    for (const rid in h.prices) for (const cid in h.prices[rid]) {
      assert(Number.isInteger(h.prices[rid][cid]) && h.prices[rid][cid] > 0, label + ': giá lịch sử sai');
    }
  }
  assert(state.stats && typeof state.stats.hoBuys === 'number' && typeof state.stats.guildRevenue === 'number');
  // Khế ước chi nhánh (v3.0)
  assert(state.branches && Array.isArray(state.branches.covenants) && state.branches.cooldowns && Array.isArray(state.branches.history), label + ': thiếu kho khế ước chi nhánh');
  const maxStrikes = DATA.branches.unlock.maxStrikes;
  let depositSum = 0;
  for (const c of state.branches.covenants) {
    assert(c.active !== false, label + ': khế ước đã đóng còn trong danh sách');
    assert(c.id && F.branchSite(c.siteId) && F.branchType(c.typeId), label + ': khế ước sai địa điểm/loại');
    assert(Number.isInteger(c.deposit) && c.deposit >= 0, label + ': cọc khế ước phải là số nguyên không âm');
    assert(Number.isInteger(c.depositHeld) && c.depositHeld === c.deposit, label + ': cọc đang giữ phải bằng cọc ban đầu');
    if (c.typeId === 'nhuong') assert.strictEqual(c.deposit, 0, label + ': nhượng quyền không có cọc');
    assert(Number.isInteger(c.strikes) && c.strikes >= 0 && c.strikes < maxStrikes, label + ': số lỗi vi phạm khế ước sai');
    assert(c.lockInDay > c.signedDay, label + ': ngày khóa khế ước sai');
    depositSum += c.depositHeld;
  }
  assert.strictEqual(new Set(state.branches.covenants.map(c => c.siteId)).size, state.branches.covenants.length, label + ': mỗi địa điểm chỉ 1 khế ước hiệu lực');
  assert.strictEqual(F.branchDepositValue(state), depositSum, label + ': tổng cọc chi nhánh không khớp');
  if (state.path === 'tavern') {
    assert(state.branches.covenants.length <= F.branchMaxActive(state), label + ': vượt hạn mức chi nhánh theo cấp');
    assert.strictEqual(state.stats.branchesSigned, state.branches.totalSigned, label + ': thống kê khế ước đã ký không khớp');
    assert(Number.isInteger(state.stats.branchRevenue) && state.stats.branchRevenue >= 0, label + ': doanh thu chi nhánh phải là số nguyên không âm');
  } else {
    assert.strictEqual(state.branches.covenants.length, 0, label + ': tuyến khác không được có khế ước chi nhánh');
    assert.strictEqual(state.stats.branchesSigned, 0, label + ': tuyến khác không được ký khế ước chi nhánh');
    assert.strictEqual(state.stats.branchRevenue, 0, label + ': tuyến khác không có doanh thu chi nhánh');
  }
  if (state.path === 'side') {
    assert.strictEqual(state.offers.length, 0, label + ': tuyến Hồ không có chợ nông dân');
    assert.strictEqual(state.guildBuyers.length, DATA.ho.buyerCount, label + ': thương hội phải có 3 nơi');
    for (const b of state.guildBuyers) {
      assert(b.quantity > 0, label + ': hạn mức thương hội phải dương');
      assert(b.sold >= -1e-9 && b.sold <= b.quantity + 1e-6, label + ': bán vượt hạn mức thương hội');
      assert(DATA.sideCommodities.includes(b.commodityId), label + ': thương hội mua hàng ngoài tuyến Hồ');
      assert(b.sold === 0 || true);
    }
    if (!F.isHoDay(state.day)) {
      assert.strictEqual(state.hoOffers.length, 0, label + ': ngày không có đoàn phải hết chào hàng');
    } else {
      assert(state.hoOffers.length >= 4 && state.hoOffers.length <= 6, label + ': số chào hàng Hồ sai');
    }
    for (const o of state.hoOffers) {
      assert(o.quantity >= -1e-9, label + ': số lượng chào hàng Hồ âm');
      assert(Number.isInteger(o.price) && o.price >= 1, label + ': giá chào Hồ sai');
      assert(o.minHoRep <= state.reputation.ho + 1e-9, label + ': chào hàng vượt uy tín');
      assert(DATA.sideCommodities.includes(o.commodityId), label + ': chào hàng ngoài tuyến Hồ');
    }
  } else {
    assert.strictEqual(state.hoOffers.length, 0, label + ': tuyến khác không có chợ Hồ');
    assert.strictEqual(state.guildBuyers.length, 0, label + ': tuyến khác không có thương hội');
    assert.strictEqual(state.stats.hoBuys + state.stats.hoBarters + state.stats.tangBuys + state.stats.guildRevenue, 0, label + ': thống kê Hồ phải bằng 0');
  }
}

function fuzz(seed, days, path) {
  const rng = makeRng(seed);
  const state = S.createGame(rng, path);
  const log = [];
  let prevAssetsEnd = null, prevCashEnd = null;
  for (let d = 0; d < days; d++) {
    // Chủ tửu lầu: hành động chi nhánh có chủ đích (ký khi đủ điều kiện, thỉnh thoảng chấm dứt)
    if (path === 'tavern') {
      try {
        if (state.branches.covenants.length && state.day >= 9 && rng() < 0.15) {
          const c = state.branches.covenants[0];
          const res = S.opTerminateBranch(state, c.id);
          if (res.ok) log.push('chấm dứt ' + c.siteId + (res.refunded ? ' hoàn ' + res.refunded : ' mất ' + res.forfeited));
        } else {
          let progressed = true, guard = 0;
          while (progressed && guard++ < 4 && state.branches.covenants.length < F.branchMaxActive(state)) {
            progressed = false;
            const types = DATA.branches.types;
            for (let ti = 0; ti < types.length && !progressed; ti++) {
              const type = types[(ti + state.day) % types.length];
              for (const site of DATA.branches.sites) {
                if (F.branchEligibility(state, site.id, type.id).ok) {
                  const res = S.opSignBranch(state, site.id, type.id);
                  if (res.ok) { log.push('ký ' + site.id + ' ' + type.id); progressed = true; }
                  break;
                }
              }
            }
          }
        }
      } catch (err) {
        console.error('LỖI thao tác chi nhánh seed=' + seed + ' ngày ' + state.day, err);
        throw err;
      }
      checkState(state, 'seed ' + seed + ' đường ' + path + ' ngày ' + state.day + ' sau thao tác chi nhánh');
    }
    // hành động ngẫu nhiên trong ngày (chỉ dùng tính năng con đường cho phép)
    for (let step = 0; step < 14; step++) {
      const r = rng();
      try {
        if (path === 'side') {
          if (r < 0.30) {
            const avail = (state.hoOffers || []).filter(o => o.quantity > 0.004);
            if (!avail.length) continue;
            const o = avail[Math.floor(rng() * avail.length)];
            const qty = Math.max(1, Math.min(o.quantity, 1 + Math.floor(rng() * Math.max(1, Math.min(o.quantity, 10)))));
            const res = S.opBuyHo(state, o.id, qty, rng);
            if (res.ok) log.push('mua Hồ ' + o.commodityId + ' ' + qty);
          } else if (r < 0.45) {
            const avail = (state.hoOffers || []).filter(o => o.quantity > 0.004);
            if (!avail.length) continue;
            const o = avail[Math.floor(rng() * avail.length)];
            const qty = Math.max(1, Math.min(o.quantity, 1 + Math.floor(rng() * 3)));
            const res = S.opBarterHo(state, o.id, qty, rng);
            if (res.ok) log.push('đổi ' + o.commodityId + ' ' + qty);
          } else if (r < 0.62) {
            const cid = DATA.tangExports[Math.floor(rng() * DATA.tangExports.length)];
            const qty = 1 + Math.floor(rng() * 8);
            const res = S.opBuyTang(state, cid, qty, rng);
            if (res.ok) log.push('mua Đường ' + cid + ' ' + qty);
          } else if (r < 0.86) {
            const actives = state.guildBuyers.filter(b => b.quantity - (b.sold || 0) > 0.004 && F.inventoryStats(state, b.commodityId).qty > 1);
            if (!actives.length) continue;
            const b = actives[Math.floor(rng() * actives.length)];
            const rem = round2(b.quantity - (b.sold || 0));
            const stock = F.inventoryStats(state, b.commodityId).qty;
            const qty = round2(Math.min(rem, stock, 1 + Math.floor(rng() * 10)));
            if (!(qty > 0)) continue;
            const res = S.opSellGuild(state, b.id, qty, rng);
            if (res.ok) log.push('bán hội ' + b.commodityId + ' ' + qty);
          } else if (r < 0.93) {
            S.opUpgradeWarehouse(state);
          } else {
            S.opMaintainWarehouse(state);
          }
        } else if (r < 0.28) {
          // mua hàng
          if (state.phase !== 'morning') continue;
          const avail = state.offers.filter(o => o.quantity > 0);
          if (!avail.length) continue;
          const o = avail[Math.floor(rng() * avail.length)];
          const modes = ['instant', 'bulk', 'seasonal', 'support', 'contract'];
          const mode = modes[Math.floor(rng() * modes.length)];
          let qty = Math.max(1, Math.round(rng() * Math.min(o.quantity, 50)));
          if (mode === 'bulk') qty = Math.max(20, Math.ceil(o.quantity * 0.5));
          if (mode === 'contract') qty = Math.min(o.quantity, Math.max(30, qty));
          if (mode === 'seasonal') qty = Math.max(10, Math.min(o.quantity, qty));
          if (mode === 'support') qty = Math.max(20, Math.min(o.quantity, qty));
          if (qty > o.quantity) qty = o.quantity;
          const res = S.opBuyOffer(state, o.id, mode, qty, rng);
          if (res.ok) log.push('mua ' + o.commodityId + ' ' + mode + ' ' + qty);
        } else if (r < 0.34) {
          if (path !== 'tavern') continue;
          const o = state.offers[Math.floor(rng() * state.offers.length)];
          if (o) S.opBargain(state, o.id, [0.03, 0.06, 0.1, 0.14][Math.floor(rng() * 4)], rng);
        } else if (r < 0.42) {
          if (path === 'trade') {
            // bán tại chỗ
            const id = DATA.commodityOrder[Math.floor(rng() * 7)];
            const s = F.inventoryStats(state, id);
            if (s.qty > 1) S.opLocalSell(state, id, Math.min(s.qty, 1 + Math.floor(rng() * 20)), rng);
          } else {
            // thực đơn
            const d = DATA.dishes[Math.floor(rng() * DATA.dishes.length)];
            S.opToggleDish(state, d.id, rng() < 0.7);
          }
        } else if (r < 0.55) {
          if (path === 'trade') {
            // lập đơn vận chuyển
            const choices = ['gao', 'ke', 'lua_mi', 'muoi', 'rau_cu', 'ca', 'thit'].filter(id => F.inventoryStats(state, id).qty >= 5);
            if (!choices.length) continue;
            const cid = choices[Math.floor(rng() * choices.length)];
            const regs = DATA.regions.filter(x => x.id !== state.homeRegion);
            const reg = regs[Math.floor(rng() * regs.length)];
            const veh = DATA.vehicles[Math.floor(rng() * DATA.vehicles.length)];
            const s = F.inventoryStats(state, cid);
            const qty = Math.max(1, Math.min(Math.round(s.qty), 5 + Math.floor(rng() * 60)));
            const res = S.opStartShipment(state, { commodityId: cid, qty, regionId: reg.id, vehicleId: veh.id, guards: Math.floor(rng() * 3) }, rng);
            if (res.ok) log.push('ship ' + cid + ' ' + qty + ' ' + reg.id + ' ' + veh.id);
          } else {
            // nấu rượu
            const grain = ['gao', 'ke', 'lua_mi'][Math.floor(rng() * 3)];
            const size = [10, 20, 30][Math.floor(rng() * 3)];
            const yeast = ['thuong', 'ngon', 'thuong_hang'][Math.floor(rng() * 3)];
            const age = [3, 5, 8][Math.floor(rng() * 3)];
            const res = S.opStartBrew(state, { grainId: grain, size, yeastId: yeast, ageDays: age }, rng);
            if (res.ok) log.push('brew ' + grain + ' ' + size);
          }
        } else if (r < 0.64) {
          if (path === 'tavern') {
            const act = rng();
            if (act < 0.4) {
              const grain = ['gao', 'ke', 'lua_mi'][Math.floor(rng() * 3)];
              const size = [10, 20, 30][Math.floor(rng() * 3)];
              const res = S.opStartBrew(state, { grainId: grain, size, yeastId: 'ngon', ageDays: 5 }, rng);
              if (res.ok) log.push('brew ' + grain + ' ' + size);
            } else if (act < 0.7) {
              const d = DATA.dishes[Math.floor(rng() * DATA.dishes.length)];
              if (state.restaurant.menu[d.id].enabled) S.opSetDishPrice(state, d.id, Math.max(5, Math.round(d.basePrice * (0.8 + rng() * 0.6))));
            } else S.opSetWinePrice(state, 28 + Math.floor(rng() * 24));
          } else if (rng() < 0.45) {
            S.opUpgradeWarehouse(state);
          } else {
            S.opMaintainWarehouse(state);
          }
        } else if (r < 0.76) {
          if (path === 'tavern') {
            const d = DATA.dishes[Math.floor(rng() * DATA.dishes.length)];
            S.opToggleDish(state, d.id, rng() < 0.75);
            if (state.restaurant.menu[d.id].enabled) S.opSetDishPrice(state, d.id, Math.max(5, Math.round(d.basePrice * (0.8 + rng() * 0.6))));
          } else {
            S.opMaintainWarehouse(state);
          }
        } else if (r < 0.88) {
          const act = Math.floor(rng() * 4);
          if (path === 'tavern') {
            if (act === 0) S.opAddTable(state);
            else if (act === 1) S.opCleanRestaurant(state);
            else if (act === 2) S.opUpgradeRestaurant(state);
            else S.opMaintainWarehouse(state);
          } else {
            S.opUpgradeWarehouse(state);
          }
        } else if (r < 0.94) {
          if (path === 'tavern') {
            const role = rng() < 0.5 ? 'chef' : 'server';
            const pool = state.staffPool[role];
            if (pool.length && rng() < 0.6) S.opHireStaff(state, role, pool[Math.floor(rng() * pool.length)].id);
            else {
              const list = role === 'chef' ? state.restaurant.chefs : state.restaurant.servers;
              if (list.length > 1) S.opFireStaff(state, role, list[list.length - 1].id);
            }
          } else if (rng() < 0.5) {
            S.opMaintainWarehouse(state);
          } else if (state.phase === 'morning') {
            S.opCloseMarket(state);
          }
        } else {
          if (state.phase === 'morning' && rng() < 0.5) S.opCloseMarket(state);
          else if (path === 'trade') S.opMaintainWarehouse(state);
          else S.opSetWinePrice(state, 28 + Math.floor(rng() * 24));
        }
      } catch (err) {
        console.error('LỖI thao tác seed=' + seed + ' đường ' + path + ' ngày ' + state.day + ' step ' + step + ' r=' + r, err);
        throw err;
      }
      checkState(state, 'seed ' + seed + ' đường ' + path + ' ngày ' + state.day + ' step ' + step);
    }
    const assetsStartAtDay = state.assetsStart;
    const cashStartAtDay = state.cashStart;
    const repBefore = state.reports.length;
    const report = S.endDay(state, rng);
    assert.strictEqual(state.reports.length, repBefore + 1);
    assert.strictEqual(report.netProfit, report.reconciliation,
      'seed ' + seed + ' đường ' + path + ' ngày ' + report.day + ': lợi nhuận ' + report.netProfit + ' ≠ thay đổi tài sản ' + report.reconciliation + ' | log ' + JSON.stringify(log.slice(-6)));
    assert.strictEqual(report.assetsStart, assetsStartAtDay, 'assetsStart đầu ngày phải khớp');
    assert.strictEqual(report.cashStart, cashStartAtDay, 'cashStart đầu ngày phải khớp');
    assert.strictEqual(report.assetsEnd, report.assetsStart + report.netProfit, 'Tài sản cuối = đầu + lợi nhuận');
    assert.strictEqual(report.cashEnd, report.cashStart + report.cashIn - report.cashOut, 'Dòng tiền không khớp');
    if (prevAssetsEnd != null) {
      assert.strictEqual(report.assetsStart, prevAssetsEnd, 'Tài sản đầu ngày phải nối tiếp cuối ngày trước');
      assert.strictEqual(report.cashStart, prevCashEnd, 'Tiền mặt đầu ngày phải nối tiếp cuối ngày trước');
    }
    prevAssetsEnd = report.assetsEnd;
    prevCashEnd = report.cashEnd;
    assert.strictEqual(report.totalRevenue, report.revenueTrade + report.revenueFood + report.revenueWine + report.revenueSide + report.revenueBranch);
    assert.strictEqual(report.totalExpense, report.cogs + report.spoilageLoss + report.transportCost + report.warehouseCost + report.laborCost + report.restaurantCost + report.branchCost + report.licenseCost + report.tax + report.otherCost);
    assert(Number.isInteger(report.revenueBranch) && report.revenueBranch >= 0, 'Doanh thu chi nhánh phải là số nguyên không âm');
    assert(Number.isInteger(report.branchCost) && report.branchCost >= 0, 'Chi phí chi nhánh phải là số nguyên không âm');
    assert(Number.isInteger(report.branchDepositValue) && report.branchDepositValue >= 0);
    assert.strictEqual(report.branchDepositValue, F.branchDepositValue(state), 'Cọc chi nhánh trong báo cáo phải khớp trạng thái');
    assert(report.branchStats && Array.isArray(report.branchEvents));
    assert.strictEqual(report.branchStats.activeCount, state.branches.covenants.length);
    assert.strictEqual(report.branchStats.depositHeld, report.branchDepositValue);
    assert.strictEqual(report.branchStats.totalSigned, state.branches.totalSigned);
    assert(report.pressure && typeof report.pressure.active === 'boolean');
    assert(report.hoRep != null);
    if (path !== 'tavern') {
      assert.strictEqual(report.revenueBranch, 0, 'Tuyến ' + path + ' không được có doanh thu chi nhánh');
      assert.strictEqual(report.branchCost, 0, 'Tuyến ' + path + ' không được có chi phí chi nhánh');
      assert.strictEqual(report.branchDepositValue, 0);
      assert.strictEqual(report.branchEvents.length, 0);
      assert.strictEqual(report.branchStats.activeCount, 0);
      assert.strictEqual(report.depositOut, 0);
      assert.strictEqual(report.depositRefund, 0);
    } else {
      assert(Array.isArray(state.lastEndDay.branchEvents), 'lastEndDay phải có branchEvents');
      assert.strictEqual(state.lastEndDay.branchEvents.length, report.branchEvents.length);
      assert(report.branchStats.activeCount <= F.branchMaxActive(state), 'Báo cáo vượt hạn mức chi nhánh');
    }
    if (path === 'trade') {
      assert.strictEqual(report.restaurantStats, null, 'Đường thương nhân không có vận hành tửu lầu');
      assert.strictEqual(report.revenueFood, 0);
      assert.strictEqual(report.revenueWine, 0);
      assert.strictEqual(report.revenueSide, 0);
      assert.strictEqual(report.sideStats.hoBuys + report.sideStats.hoBarters + report.sideStats.tangBuys + report.sideStats.guildRevenue, 0);
      assert.strictEqual(state.stats.hoBuys + state.stats.hoBarters + state.stats.tangBuys + state.stats.guildRevenue, 0);
    } else if (path === 'tavern') {
      assert.strictEqual(report.transportCost, 0, 'Tửu lầu không có chi phí vận chuyển xa');
      assert.strictEqual(report.revenueSide, 0);
      assert.strictEqual(report.sideStats.hoBuys + report.sideStats.hoBarters + report.sideStats.tangBuys + report.sideStats.guildRevenue, 0);
      assert.strictEqual(report.revenueTrade, 0, 'Tửu lầu không bán ở chợ nông sản');
      assert(state.shipmentsHistory.length === 0);
      assert(report.restaurantStats);
    } else {
      assert.strictEqual(report.restaurantStats, null, 'Tuyến Hồ không vận hành tửu lầu');
      assert.strictEqual(report.revenueFood, 0);
      assert.strictEqual(report.revenueWine, 0);
      assert.strictEqual(report.transportCost, 0, 'Tuyến Hồ không có vận chuyển xa');
      assert.strictEqual(report.laborCost, 0);
      assert.strictEqual(report.restaurantCost, 0);
      assert(state.shipmentsHistory.length === 0);
      assert(state.pending.length === 0);
      assert.strictEqual(state.offers.length, 0);
      assert(report.sideStats, 'Báo cáo tuyến Hồ phải có sideStats');
      assert.strictEqual(report.sideStats.brewsStarted, 0);
    }
    checkState(state, 'seed ' + seed + ' đường ' + path + ' cuối ngày ' + report.day);
    // lưu/đọc JSON
    assert.strictEqual(JSON.stringify(JSON.parse(JSON.stringify(state))), JSON.stringify(state), 'State không round-trip JSON');
  }
  return state;
}

const fuzzStates = [];
for (const seed of [1, 2, 3, 7, 11]) {
  fuzzStates.push(fuzz(seed, 22, 'trade'));
  fuzzStates.push(fuzz(seed, 22, 'tavern'));
  fuzzStates.push(fuzz(seed, 22, 'side'));
}

/* 7. Kết quả trung bình sau 22 ngày fuzz × 3 con đường × 5 seed */
const totalReports = fuzzStates.reduce((s, x) => s + x.reports.length, 0);
const totalDishes = fuzzStates.reduce((s, x) => s + x.reports.reduce((a, r) => a + (r.restaurantStats ? r.restaurantStats.dishServings : 0), 0), 0);
const totalShip = fuzzStates.reduce((s, x) => s + x.shipmentsHistory.length, 0);
const totalWine = fuzzStates.reduce((s, x) => s + x.reports.reduce((a, r) => a + (r.restaurantStats ? r.restaurantStats.wineVats : 0), 0), 0);
const sideStates = fuzzStates.filter(x => x.path === 'side');
const totalHoBuys = sideStates.reduce((s, x) => s + x.stats.hoBuys, 0);
const totalHoBarters = sideStates.reduce((s, x) => s + x.stats.hoBarters, 0);
const totalTangBuys = sideStates.reduce((s, x) => s + x.stats.tangBuys, 0);
const totalGuildRev = sideStates.reduce((s, x) => s + x.stats.guildRevenue, 0);
const tavernStates = fuzzStates.filter(x => x.path === 'tavern');
const totalBranchSigned = tavernStates.reduce((s, x) => s + x.stats.branchesSigned, 0);
const totalBranchRevenue = tavernStates.reduce((s, x) => s + x.stats.branchRevenue, 0);
const totalBranchNights = tavernStates.reduce((s, x) => s + x.stats.branchNights, 0);
const totalBranchEvents = tavernStates.reduce((s, x) => s + x.reports.reduce((a, r) => a + r.branchEvents.length, 0), 0);
assert.strictEqual(totalReports, 330, '3 con đường × 5 seed × 22 ngày = 330 báo cáo');
assert(totalDishes > 100, 'Phải có nhiều món được bán: ' + totalDishes);
assert(totalShip > 10, 'Phải có nhiều đơn vận chuyển hoàn tất: ' + totalShip);
assert(totalWine > 5, 'Phải có rượu được bán: ' + totalWine);
assert(totalHoBuys > 0, 'Fuzz phải có giao dịch mua Hồ thương');
assert(totalHoBarters > 0, 'Fuzz phải có giao dịch đổi hàng Đường');
assert(totalTangBuys > 0, 'Fuzz phải có mua hàng Đường');
assert(totalGuildRev > 0, 'Fuzz phải có doanh thu bán thương hội');
assert(totalBranchSigned > 0, 'Fuzz Chủ tửu lầu phải ký được khế ước chi nhánh: ' + totalBranchSigned);
assert(totalBranchNights > 0, 'Fuzz phải có đêm chi nhánh vận hành: ' + totalBranchNights);
assert(totalBranchRevenue > 0, 'Fuzz phải có doanh thu chi nhánh: ' + totalBranchRevenue);
assert(totalBranchEvents > 0, 'Fuzz phải có sự kiện chi nhánh trong báo cáo: ' + totalBranchEvents);

console.log('✅ Tất cả kiểm thử đạt:', {
  reports: totalReports, dishes: totalDishes, shipments: totalShip, wineVats: totalWine,
  hoBuys: totalHoBuys, hoBarters: totalHoBarters, tangBuys: totalTangBuys, guildRevenue: totalGuildRev,
  branchSigned: totalBranchSigned, branchNights: totalBranchNights, branchRevenue: totalBranchRevenue, branchEvents: totalBranchEvents,
});
