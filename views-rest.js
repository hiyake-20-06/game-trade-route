/* Giao diện Tửu lầu, Báo cáo, cùng các modal cuối ngày / trợ giúp. */
(function () {
  'use strict';
  const App = window.App, E = App.E, S = App.S, DATA = App.DATA, F = App.F;
  const { esc, money, moneyShort, qty, signedMoney, pct, clsSign, bar, barTone, chip, hanBadge } = App.H;

  /* ============================================================
     TỬU LẦU
  ============================================================ */
  function restaurantHead() {
    const st = App.state, r = st.restaurant, lv = F.restaurantLevel(st), menu = F.menuSummary(st), est = F.estimateGuests(st, menu);
    const tabs = [['ops', 'Điều hành', '政'], ['menu', 'Thực đơn', '菜'], ['wine', 'Rượu &amp; ủ', '酒'], ['staff', 'Nhân sự', '人'], ['branches', 'Chi nhánh', '分']];
    return `<div class="page-head">
      <div><div class="eyebrow">樓 · TỬU LẦU</div><h2>${esc(r.name)} <span class="level-chip">Cấp ${lv.level} · ${esc(lv.name)}</span></h2><p class="page-sub">Nấu ăn, bán rượu và giữ khách. Chất lượng món, giá cả, phục vụ, không gian và vệ sinh quyết định mức hài lòng — từ đó sinh ra danh tiếng, khách quen và truyền miệng.</p></div>
      <div class="page-meta"><span class="chip ${est.guests ? 'gold' : ''}">Dự kiến ${est.guests} khách / ${est.seats} chỗ</span><span class="chip ${barTone(r.reputation) === 'good' ? 'good' : 'gold'}">Danh tiếng ${Math.round(r.reputation)}/100</span></div>
    </div>
    <div class="rest-strip card">
      <div class="rest-stat"><span>Danh tiếng</span><strong>${Math.round(r.reputation)}<small>/100</small></strong>${bar(r.reputation, 100, barTone(r.reputation))}</div>
      <div class="rest-stat"><span>Sạch sẽ</span><strong>${Math.round(r.cleanliness)}<small>/100</small></strong>${bar(r.cleanliness, 100, barTone(r.cleanliness))}</div>
      <div class="rest-stat"><span>Bàn / sức chứa</span><strong>${r.tables}<small> bàn · ${r.tables * DATA.restaurant.seatsPerTable} chỗ</small></strong><span class="hint">Tối đa cấp này: ${lv.maxTables} bàn</span></div>
      <div class="rest-stat"><span>Đầu bếp / phục vụ</span><strong>${r.chefs.length}<small> / ${lv.maxChefs}</small> · ${r.servers.length}<small> / ${lv.maxServers}</small></strong><span class="hint">Kỹ năng TB: bếp ${Math.round(F.avgChefSkill(st))} · phục vụ ${Math.round(F.avgServerSkill(st))}</span></div>
      <div class="rest-stat"><span>Khách quen</span><strong>${st.customers.length}<small> người</small></strong><span class="hint">Truyền miệng hôm qua: ${(r.wordOfMouth || 0).toFixed(1)}</span></div>
      <div class="rest-stat"><span>Rượu trong kho</span><strong>${st.wines.reduce((s, w) => s + w.qty, 0)}<small> vò</small></strong><span class="hint">${st.brews.length} mẻ đang ủ · giá bán ${money(r.winePrice)}/vò</span></div>
    </div>
    <div class="subtabs">
      ${tabs.map(t => `<button class="subtab ${App.ui.restaurantTab === t[0] ? 'active' : ''}" data-action="rest-subtab" data-sub="${t[0]}"><span>${t[2]}</span>${t[1]}</button>`).join('')}
    </div>`;
  }
  App.actions['rest-subtab'] = function (el) { App.ui.restaurantTab = el.dataset.sub; App.render(); };

  App.views.restaurant = function () {
    const sub = App.ui.restaurantTab || 'ops';
    const body = sub === 'menu' ? menuTab() : sub === 'wine' ? wineTab() : sub === 'staff' ? staffTab() : sub === 'branches' ? branchesTab() : opsTab();
    return restaurantHead() + body;
  };

  /* ----- Điều hành ----- */
  function opsTab() {
    const st = App.state, r = st.restaurant, lv = F.restaurantLevel(st), menu = F.menuSummary(st), est = F.estimateGuests(st, menu);
    const last = r.lastDayStats;
    const fixedRent = lv.rent + Math.max(0, r.tables - DATA.restaurant.startTables) * DATA.restaurant.extraTableRent;
    const fixedWages = r.chefs.reduce((s, c) => s + c.wage, 0) + r.servers.reduce((s, c) => s + c.wage, 0);
    const nextLv = DATA.restaurant.levels.find(l => l.level === lv.level + 1);
    const unlocked = nextLv ? DATA.dishes.filter(d => d.level === nextLv.level) : [];
    const totalServings = menu.enabled.reduce((s, it) => s + it.maxServings, 0);
    const stockShort = est.guests > totalServings;
    const regs = st.customers.slice().sort((a, b) => b.favorite - a.favorite).slice(0, 5);
    return `
    <div class="grid-2">
      <section class="card">
        <div class="card-head"><h3>Dự báo kinh doanh hôm nay</h3><span class="chip ${est.menuEmpty ? 'bad' : stockShort ? 'warn' : 'good'}">${est.guests} khách</span></div>
        <div class="estimate-breakdown">
          <div class="q-row"><span>Dân số Huyện thành × hệ số khu vực × thời điểm</span><span>${est.base}</span></div>
          <div class="q-row"><span>Hệ số danh tiếng (${Math.round(r.reputation)}/100)</span><span>×${est.repF}</span></div>
          <div class="q-row"><span>Hệ số chất lượng món (TB ${menu.enabled.length ? menu.avgScore.toFixed(1) : '—'})</span><span>×${est.qualityF}</span></div>
          <div class="q-row"><span>Hệ số giá (giá TB ${menu.enabled.length ? Math.round(menu.avgPriceRatio * 100) : 100}% giá gợi ý)</span><span>×${est.priceF}</span></div>
          <div class="q-row"><span>Hệ số truyền miệng (${(r.wordOfMouth || 0).toFixed(1)} điểm)</span><span>×${est.wordF}</span></div>
          <div class="q-row"><span>Giới hạn sức chứa (${r.tables} bàn × ${DATA.restaurant.seatsPerTable} chỗ)</span><span>${est.seats}</span></div>
          <div class="q-row total"><span>Khách dự kiến phục vụ</span><strong>${est.guests} khách</strong></div>
        </div>
        ${stockShort ? `<div class="tip warn"><span class="tip-dot"></span><span>Nguyên liệu hiện chỉ đủ cho ${totalServings} suất — thiếu ${est.guests - totalServings} suất so với dự kiến. Khách không có món sẽ phàn nàn và danh tiếng giảm.</span></div>` : ''}
        ${!menu.enabled.length ? `<div class="tip bad"><span class="tip-dot"></span><span>Chưa bật món nào — quán mở cửa nhưng không có gì để bán. Hãy sang tab Thực đơn.</span></div>` : ''}
        ${!r.chefs.length ? `<div class="tip bad"><span class="tip-dot"></span><span>Chưa có đầu bếp — quán không thể phục vụ. Hãy thuê ở tab Nhân sự.</span></div>` : ''}
        <div class="fixed-costs">
          <div><span>Thuê mặt bằng/đêm</span><strong>${money(fixedRent)}</strong></div>
          <div><span>Lương nhân viên/đêm</span><strong>${money(fixedWages)}</strong></div>
          <div><span>Tổng chi phí cố định/đêm</span><strong class="bad-text">${money(fixedRent + fixedWages)}</strong></div>
        </div>
        <p class="hint">Các khoản cố định được trừ mỗi tối kể cả khi quán vắng khách. Nhiên liệu tính thêm 1,5 tiền mỗi suất món được phục vụ.</p>
      </section>

      <section class="card">
        <div class="card-head"><h3>Nâng cấp &amp; chăm sóc</h3></div>
        ${nextLv ? `<div class="upgrade-box">
          <div class="upgrade-title"><div><strong>Lên cấp ${nextLv.level}: ${esc(nextLv.name)}</strong><span class="hint">Tối đa ${nextLv.maxTables} bàn · ${nextLv.maxChefs} đầu bếp · ${nextLv.maxServers} nhân viên · bếp +${nextLv.kitchenBonus} điểm chế biến · không gian ${nextLv.ambienceBase}</span></div>${chip(money(nextLv.upgradeCost), 'gold')}</div>
          <div class="unlock-list"><span class="muted">Mở khóa món:</span> ${unlocked.map(d => `<span class="mini-chip">${esc(d.name)}</span>`).join('') || '<span class="muted">—</span>'}</div>
          <div class="req-row"><span class="${r.reputation >= nextLv.repReq ? 'good-text' : 'bad-text'}">Danh tiếng ${Math.round(r.reputation)}/${nextLv.repReq}</span><span class="${st.cash >= nextLv.upgradeCost ? 'good-text' : 'bad-text'}">Tiền mặt ${money(st.cash)}/${money(nextLv.upgradeCost)}</span></div>
          <button class="btn gold btn-block" data-action="upgrade-restaurant" ${(r.reputation < nextLv.repReq || st.cash < nextLv.upgradeCost) ? 'disabled' : ''}>Nâng cấp tửu lầu</button>
        </div>` : `<div class="tip good"><span class="tip-dot"></span><span>Tửu lầu đã đạt cấp cao nhất — dồn tiền mở rộng thực đơn, khách quen và thương lộ.</span></div>`}
        <div class="action-tiles">
          <div class="action-tile"><div><strong>Kê thêm bàn</strong><span>+1 bàn (${DATA.restaurant.seatsPerTable} chỗ/ngày), thuê thêm ${money(DATA.restaurant.extraTableRent)}/đêm · hiện ${r.tables}/${lv.maxTables}</span></div><button class="btn ghost" data-action="add-table" ${r.tables >= lv.maxTables || st.cash < DATA.restaurant.tableCost ? 'disabled' : ''}>${money(DATA.restaurant.tableCost)}</button></div>
          <div class="action-tile"><div><strong>Dọn dẹp quán</strong><span>+${DATA.restaurant.cleanGain} sạch sẽ (hiện ${Math.round(r.cleanliness)}/100) · mỗi ngày tự giảm ${DATA.restaurant.cleanlinessDecay}</span></div><button class="btn ghost" data-action="clean-restaurant" ${r.cleanliness >= 98 || st.cash < DATA.restaurant.cleanCost ? 'disabled' : ''}>${money(DATA.restaurant.cleanCost)}</button></div>
        </div>
      </section>
    </div>

    ${branchOpsBanner()}

    <div class="grid-2">
      <section class="card">
        <div class="card-head"><h3>Đêm qua</h3>${last ? `<span class="chip ${last.repDelta >= 0 ? 'good' : 'bad'}">Danh tiếng ${last.repDelta >= 0 ? '+' : ''}${last.repDelta}</span>` : ''}</div>
        ${last ? `
        <div class="mini-stats">
          <div><span>Khách</span><strong>${last.guestsTotal}</strong></div>
          <div><span>Khách mới / quen</span><strong>${last.guestsNew} / ${last.guestsReturning}</strong></div>
          <div><span>Món bán</span><strong>${last.dishServings}</strong></div>
          <div><span>Vò rượu</span><strong>${last.wineVats}</strong></div>
          <div><span>Hài lòng TB</span><strong>${last.avgSat}</strong></div>
          <div><span>Không phục vụ được</span><strong class="${last.unserved ? 'bad-text' : ''}">${last.unserved}</strong></div>
        </div>
        <div class="last-detail">
          <div class="q-row"><span>Doanh thu món ăn</span><span>${money(last.revenueFood)}</span></div>
          <div class="q-row"><span>Doanh thu rượu</span><span>${money(last.revenueWine)}</span></div>
          <div class="q-row"><span>Giá vốn nguyên liệu món</span><span>-${money(last.ingredientCost)}</span></div>
          <div class="q-row"><span>Nhiên liệu</span><span>-${money(last.fuelCost)}</span></div>
          <div class="q-row"><span>Chi phí cố định (thuê + lương)</span><span>-${money(last.fixedRent + last.fixedWages)}</span></div>
          <div class="q-row total"><span>Lãi vận hành tửu lầu (chưa tính giá vốn rượu)</span><strong class="${clsSign(last.revenueFood + last.revenueWine - last.ingredientCost - last.fuelCost - last.fixedRent - last.fixedWages)}">${signedMoney(last.revenueFood + last.revenueWine - last.ingredientCost - last.fuelCost - last.fixedRent - last.fixedWages)}</strong></div>
        </div>
        ${(last.notes || []).length ? `<ul class="notes-list">${last.notes.slice(-4).map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
        ` : `<p class="hint">Chưa có kết quả kinh doanh. Bấm <strong>Kết thúc ngày</strong> để quán đón khách lần đầu.</p>`}
      </section>

      <section class="card">
        <div class="card-head"><h3>Thực đơn đang bán</h3><button class="btn ghost small" data-action="rest-subtab" data-sub="menu">Sửa thực đơn →</button></div>
        ${menu.enabled.length ? `<div class="menu-brief-list">${menu.enabled.map(it => `<div class="menu-brief"><span class="menu-brief-name">${esc(it.dish.name)}</span><span class="muted">${money(it.price)} · điểm ${it.score} · còn ${it.maxServings} suất</span></div>`).join('')}</div>` : `<p class="hint">Chưa bật món nào.</p>`}
        <div class="card-head sub"><h3>Khách quen thân thiết</h3><span class="muted">${st.customers.length} người</span></div>
        ${regs.length ? `<div class="regulars">${regs.map(c => `<div class="regular-row"><span class="han-badge sm" style="--c:#b0453a">${esc(c.han || '客')}</span><div><strong>${esc(c.name)}</strong><small>${esc(c.typeName)} · ưa rượu độ mạnh ~${c.prefStrength} · ${c.visits} lần ghé</small></div><div class="regular-fav"><span>Yêu thích</span>${bar(c.favorite, 100, barTone(c.favorite))}<b>${Math.round(c.favorite)}</b></div></div>`).join('')}</div>` : `<p class="hint">Chưa có khách quen. Khách hài lòng ≥ 70 và yêu thích ≥ 70 sẽ có cơ hội trở thành khách quen quay lại.</p>`}
      </section>
    </div>`;
  }

  function ingredientChips(d) {
    const st = App.state;
    return Object.keys(d.ingredients).map(id => {
      const c = F.commodity(id); const need = d.ingredients[id]; const have = F.inventoryStats(st, id).qty;
      const ok = have >= need - 1e-9;
      return `<span class="ing-chip ${ok ? '' : 'short'}">${esc(c.name)} ${qty(need)} ${esc(c.unit)} <small>(còn ${qty(have)})</small></span>`;
    }).join('');
  }
  function scoreDetails(d) {
    const bd = F.dishScoreBreakdown(App.state, d);
    const names = { freshness: 'Độ tươi nguyên liệu', chefSkill: 'Kỹ năng đầu bếp', doneness: 'Độ chín', heat: 'Độ lửa', seasoning: 'Độ đậm vị', recipe: 'Công thức món', presentation: 'Trình bày', hygiene: 'Vệ sinh' };
    return `<details class="score-details"><summary>Chi tiết điểm chất lượng: <b>${bd.score.toFixed(1)}</b></summary><div class="score-breakdown">${Object.keys(bd.parts).map(k => { const p = bd.parts[k]; return `<div class="score-part"><span>${names[k]} <small>(${Math.round(p.weight * 100)}%)</small></span><div class="score-bar">${bar(p.value, 100, barTone(p.value))}</div><b>${p.value}</b></div>`; }).join('')}</div></details>`;
  }

  /* ----- Thực đơn ----- */
  function menuTab() {
    const st = App.state, r = st.restaurant, lv = F.restaurantLevel(st), menu = F.menuSummary(st), est = F.estimateGuests(st, menu);
    return `
    <p class="hint menu-hint">Bật/tắt món và đặt giá bán. Điểm món ăn = Độ tươi×25% + Kỹ năng đầu bếp×20% + Độ chín×15% + Độ lửa×10% + Độ đậm vị×10% + Công thức×10% + Trình bày×5% + Vệ sinh×5%. Khách chọn món theo độ ngon so với giá; món quá đắt với khách bình dân sẽ bị bỏ qua.</p>
    <div class="menu-grid">
      ${menu.items.sort((a, b) => a.dish.level - b.dish.level).map(it => {
        const d = it.dish, m = r.menu[d.id], locked = it.locked;
        const maxServ = it.maxServings;
        const ingCost = it.ingredientCost;
        const fuel = DATA.dishFuelPerServing;
        const margin = m.price - ingCost - fuel;
        const ratio = m.price / it.refPrice;
        const statusChip = maxServ <= 0 ? chip('Hết nguyên liệu', 'bad') : maxServ < est.guests ? chip('Còn ' + maxServ + ' suất', 'warn') : chip('Còn ' + maxServ + ' suất', 'good');
        return `<article class="card dish-card ${locked ? 'locked' : ''} ${m.enabled && !locked ? 'active-dish' : ''}">
          <header class="dish-head">
            <span class="han-badge lg" style="--c:#b0453a">${esc(d.han)}</span>
            <div class="dish-title"><h3>${esc(d.name)}</h3><span class="muted">${esc(d.desc)}</span></div>
            ${locked ? chip('Cần cấp ' + d.level, 'indigo') : chip('Cấp ' + d.level, 'neutral')}
          </header>
          <div class="ing-row">${ingredientChips(d)}</div>
          <div class="dish-quality">
            <div class="score-big"><span>Điểm chất lượng</span><strong>${it.score.toFixed(1)}</strong>${bar(it.score, 100, barTone(it.score))}</div>
            ${statusChip}
          </div>
          ${scoreDetails(d)}
          <div class="dish-econ">
            <div><span>Giá vốn nguyên liệu</span><strong>${money(Math.round(ingCost))}</strong></div>
            <div><span>Nhiên liệu/suất</span><strong>${money(fuel)}</strong></div>
            <div><span>Lãi gộp/suất</span><strong class="${margin >= 0 ? 'good-text' : 'bad-text'}">${signedMoney(Math.round(margin))}</strong></div>
            <div><span>Giá gợi ý</span><strong>${money(Math.round(it.refPrice))}</strong></div>
          </div>
          <footer class="dish-foot">
            <label class="price-field"><span>Giá bán (tiền)</span><input type="number" class="input sm" min="1" max="999" step="1" value="${m.price}" data-change="dish-price" data-dish="${d.id}" ${locked ? 'disabled' : ''} aria-label="Giá bán ${esc(d.name)}"></label>
            <span class="price-ratio ${ratio > 1.15 ? 'bad-text' : ratio < 0.9 ? 'good-text' : 'muted'}">${Math.round(ratio * 100)}% giá gợi ý</span>
            ${locked ? `<button class="btn sm ghost" disabled>Khóa</button>` : `<button class="btn sm ${m.enabled ? 'jade' : 'gold'}" data-action="toggle-dish" data-dish="${d.id}" data-enable="${m.enabled ? '0' : '1'}">${m.enabled ? '✓ Đang bán' : 'Bật bán'}</button>`}
          </footer>
        </article>`;
      }).join('')}
    </div>`;
  }
  App.changes['dish-price'] = function (el) {
    const r = S.opSetDishPrice(App.state, el.dataset.dish, el.value);
    if (!r.ok) { App.toast(r.error, 'bad'); App.render(); return; }
    App.commit(null);
  };
  App.actions['toggle-dish'] = function (el) {
    const on = el.dataset.enable === '1';
    const r = S.opToggleDish(App.state, el.dataset.dish, on);
    if (!r.ok) return App.toast(r.error, 'bad');
    App.commit((on ? 'Đã bật bán: ' : 'Đã tắt bán: ') + F.dish(el.dataset.dish).name, on ? 'good' : 'info');
  };

  /* ----- Rượu & ủ ----- */
  function getBrewForm() {
    const st = App.state;
    if (!App.ui.brew) {
      const b = DATA.brewing;
      const stockGrain = b.grains.slice().sort((a, c) => F.inventoryStats(st, c).qty - F.inventoryStats(st, a).qty)[0];
      const s = F.inventoryStats(st, stockGrain).qty;
      App.ui.brew = { grainId: stockGrain, size: s >= 30 ? 20 : s >= 20 ? 20 : 10, yeastId: 'ngon', ageDays: 5 };
    }
    return App.ui.brew;
  }
  function brewQuoteHtml() {
    const st = App.state, form = getBrewForm();
    const q = F.brewQuote(st, form);
    if (!q.ok) return `<div class="quote-box"><div class="quote-error">${esc(q.error)}</div></div>`;
    const extras = q.totalCost - q.grainCost;
    const price = st.restaurant.winePrice;
    const margin = price - q.costPerVat;
    return `<div class="quote-box">
      <div class="quote-title">Dự toán mẻ ủ</div>
      <div class="q-row"><span>Ngũ cốc: ${q.size} đấu ${esc(q.grainName.toLowerCase())} (giá vốn TB ${q.grainAvgCost})</span><span>${money(q.grainCost)}</span></div>
      <div class="q-row"><span>Men: ${esc(q.yeastName)}</span><span>${money(q.yeastCost)}</span></div>
      <div class="q-row"><span>Nhiên liệu</span><span>${money(q.fuel)}</span></div>
      <div class="q-row"><span>Tiền công nấu</span><span>${money(q.labor)}</span></div>
      <div class="q-row"><span>Bình chứa (${q.yieldVats} vò × ${DATA.brewing.extrasPer10.jars})</span><span>${money(q.jars)}</span></div>
      <div class="q-row"><span>Phí kho ủ (${q.ageDays} ngày)</span><span>${money(q.cellar)}</span></div>
      <div class="q-row total"><span>Tổng chi phí mẻ ủ</span><strong>${money(q.totalCost)}</strong></div>
      <div class="quote-grid">
        <div><span>Số vò thành phẩm</span><strong>${q.yieldVats} vò</strong></div>
        <div><span>Giá vốn mỗi vò</span><strong>${money(Math.round(q.costPerVat))}</strong></div>
        <div><span>Độ mạnh dự kiến</span><strong>${Math.round(q.estStrength)} <small>(±${DATA.brewing.errorMax / 2})</small></strong></div>
        <div><span>Thời gian ủ</span><strong>${q.days} ngày</strong></div>
      </div>
      <div class="q-row ${margin >= 0 ? 'good-text' : 'bad-text'}"><span>Lãi gộp mỗi vò nếu bán ở giá ${money(price)}</span><strong>${signedMoney(Math.round(margin))}</strong></div>
      <div class="q-row"><span>Phụ phí cần trả ngay (men, nồi, công, bình, kho)</span><span>${money(extras)}</span></div>
      ${st.cash < extras ? `<div class="quote-error">Không đủ tiền mặt trả phụ phí (${money(extras)}).</div>` : ''}
      ${F.inventoryStats(st, form.grainId).qty < form.size ? `<div class="quote-error">Không đủ ${esc(F.commodity(form.grainId).name.toLowerCase())} trong kho.</div>` : ''}
      <button class="btn gold btn-block" data-action="start-brew" ${(st.cash < extras || !q.ok) ? 'disabled' : ''}>Bắt đầu ủ ${q.yieldVats} vò</button>
      <p class="hint">Ngũ cốc lấy từ kho (chuyển thành tài sản đang ủ), phụ phí trả bằng tiền mặt. Khi chín, rượu vào kho thành phẩm và được bán trong thực đơn rượu.</p>
    </div>`;
  }
  function refreshBrewQuote() {
    const box = document.getElementById('brew-quote');
    if (box) box.innerHTML = brewQuoteHtml();
  }
  App.changes['brew-field'] = function (el) {
    const f = getBrewForm();
    const key = el.dataset.field;
    f[key] = key === 'size' || key === 'ageDays' ? Number(el.value) : el.value;
    refreshBrewQuote();
  };
  App.actions['start-brew'] = function () {
    const f = getBrewForm();
    const r = S.opStartBrew(App.state, { grainId: f.grainId, size: Number(f.size), yeastId: f.yeastId, ageDays: Number(f.ageDays) }, Math.random);
    if (!r.ok) return App.toast(r.error, 'bad');
    App.ui.brew = null;
    App.commit(`Đã bắt đầu ủ ${r.brew.grainName.toLowerCase()} ${r.brew.size} đấu — ${r.brew.yieldVats} vò sẽ chín cuối ngày ${r.brew.readyDay}.`, 'good');
  };
  function wineTab() {
    const st = App.state, r = st.restaurant, f = getBrewForm(), b = DATA.brewing;
    const last = r.lastDayStats;
    return `
    <div class="transport-layout">
      <section class="card">
        <div class="card-head"><h3>Nấu một mẻ rượu</h3></div>
        <div class="form-grid">
          <label class="field"><span>Ngũ cốc</span>
            <select class="input" data-change="brew-field" data-field="grainId">
              ${b.grains.map(g => { const c = F.commodity(g), s = F.inventoryStats(st, g); return `<option value="${g}" ${g === f.grainId ? 'selected' : ''}>${esc(c.name)} — còn ${qty(s.qty)} ${esc(c.unit)} · giá vốn TB ${Math.round(s.avgCost || c.baseBuy)}</option>`; }).join('')}
            </select>
          </label>
          <label class="field"><span>Mẻ nấu</span>
            <select class="input" data-change="brew-field" data-field="size">
              ${b.sizes.map(sz => `<option value="${sz}" ${Number(f.size) === sz ? 'selected' : ''}>${sz} đấu → ~${Math.round(sz * b.yieldRate)} vò</option>`).join('')}
            </select>
          </label>
          <label class="field"><span>Loại men</span>
            <select class="input" data-change="brew-field" data-field="yeastId">
              ${b.yeasts.map(y => `<option value="${y.id}" ${y.id === f.yeastId ? 'selected' : ''}>${esc(y.name)} — độ mạnh +${y.bonus} · ${money(y.costPer10)}/10 đấu</option>`).join('')}
            </select>
          </label>
          <label class="field"><span>Thời gian ủ</span>
            <select class="input" data-change="brew-field" data-field="ageDays">
              ${b.ages.map(a => `<option value="${a}" ${Number(f.ageDays) === a ? 'selected' : ''}>${a} ngày — độ mạnh +${a * b.ageBonusPerDay}, chín cuối ngày ${st.day + a - 1}</option>`).join('')}
            </select>
          </label>
        </div>
        <p class="hint">Độ mạnh rượu = nền 36 + chất lượng men + thời gian ủ + kỹ năng đầu bếp (${Math.round(F.avgChefSkill(st))}) − sai số ngẫu nhiên tối đa ${b.errorMax}. Khách ưa độ mạnh càng gần càng thích: điểm rượu = 100 − |độ lệch| × 2.</p>
        <div class="taste-ref"><span>Khẩu vị khách:</span>${DATA.customerTypes.map(t => `<span class="mini-chip">${esc(t.name)} ưa ${t.prefMin}–${t.prefMax}</span>`).join('')}</div>
      </section>
      <div id="brew-quote">${brewQuoteHtml()}</div>
    </div>

    <div class="grid-2">
      <section class="card">
        <div class="card-head"><h3>Mẻ đang ủ</h3><span class="muted">${st.brews.length} mẻ</span></div>
        ${st.brews.length ? `<div class="brew-list">${st.brews.map(x => { const p = ((x.ageDays - x.daysLeft) / x.ageDays) * 100; return `<div class="brew-card"><div class="brew-top"><div><strong>${esc(x.grainName)} ${x.size} đấu · ${esc(x.yeastName)}</strong><span class="muted">Bắt đầu ngày ${x.startedDay} · chín cuối ngày ${x.readyDay} · ${x.yieldVats} vò</span></div><span class="chip gold">${x.daysLeft} ngày nữa</span></div><div class="bar"><span style="width:${p}%"></span></div><div class="ship-meta"><span>Chi phí đã bỏ vào: ${money(x.totalCost)}</span><span>Độ mạnh: chưa lộ</span></div></div>`; }).join('')}</div>` : `<p class="hint">Chưa có mẻ ủ nào. Chọn nguyên liệu, men và thời gian ở trên rồi bắt đầu ủ — rượu thành phẩm sẽ được bán tại tửu lầu.</p>`}
      </section>
      <section class="card">
        <div class="card-head"><h3>Rượu thành phẩm &amp; giá bán</h3></div>
        <div class="wine-price-row">
          <label class="price-field"><span>Giá bán mỗi vò (tiền)</span><input type="number" class="input sm" min="1" max="999" step="1" value="${r.winePrice}" data-change="wine-price" aria-label="Giá bán rượu"></label>
          <span class="hint">Giá cao → ít khách gọi rượu hơn. Khách có khả năng chi trả càng cao càng dễ gọi.</span>
        </div>
        ${st.wines.length ? `<div class="wine-list">${st.wines.map(w => `<div class="wine-row"><span class="wine-han">酒</span><div><strong>${esc(w.name)}</strong><small>Độ mạnh ${w.strength} · ${w.qty} vò · giá vốn ${money(Math.round(w.costPerVat))}/vò · sẵn từ ngày ${w.readyDay}</small></div><span class="chip ${r.winePrice - w.costPerVat >= 0 ? 'good' : 'bad'}">${signedMoney(Math.round(r.winePrice - w.costPerVat))}/vò</span></div>`).join('')}</div>` : `<p class="hint">Chưa có vò rượu nào. Rượu ngon sẽ làm tăng mức hài lòng và danh tiếng của tửu lầu.</p>`}
        ${last && last.wineVats ? `<div class="mini-stats"><div><span>Vò bán đêm qua</span><strong>${last.wineVats}</strong></div><div><span>Khách gọi rượu</span><strong>${last.wineOrders || 0}</strong></div><div><span>Điểm rượu TB</span><strong>${last.avgWineScore || 0}</strong></div></div>` : ''}
      </section>
    </div>`;
  }
  App.changes['wine-price'] = function (el) {
    const r = S.opSetWinePrice(App.state, el.value);
    if (!r.ok) { App.toast(r.error, 'bad'); App.render(); return; }
    App.commit(null);
  };

  /* ----- Nhân sự ----- */
  function staffTab() {
    const st = App.state, r = st.restaurant, lv = F.restaurantLevel(st);
    const roleBlock = (role, title, list, pool, max, han) => `
      <section class="card">
        <div class="card-head"><h3><span class="head-han">${han}</span> ${title} <span class="muted">${list.length}/${max}</span></h3><span class="hint">${role === 'chef' ? 'Kỹ năng bếp tăng điểm món ăn & độ mạnh rượu.' : 'Kỹ năng phục vụ tăng điểm phục vụ; mỗi người phục vụ ~18 khách/ngày.'}</span></div>
        <div class="staff-list">
          ${list.length ? list.map(c => `<div class="staff-row"><span class="han-badge sm" style="--c:#b0453a">${role === 'chef' ? '廚' : '侍'}</span><div class="staff-info"><strong>${esc(c.name)}</strong><small>Kỹ năng ${c.skill} · lương ${money(c.wage)}/ngày</small><div class="staff-meter">${bar(c.skill, 100, barTone(c.skill))}</div></div><button class="btn ghost small" data-action="ask-fire" data-role="${role}" data-id="${c.id}">Cho nghỉ</button></div>`).join('') : `<p class="hint">Chưa có người làm — quán sẽ không hoạt động tốt!</p>`}
        </div>
        <div class="card-head sub"><h3>Ứng viên hôm nay</h3><span class="muted">Làm mới mỗi ${DATA.restaurant.staffRefreshDays} ngày</span></div>
        <div class="staff-list">
          ${pool.length ? pool.map(c => `<div class="staff-row candidate"><span class="han-badge sm" style="--c:#3f5872">${role === 'chef' ? '廚' : '侍'}</span><div class="staff-info"><strong>${esc(c.name)}</strong><small>Kỹ năng ${c.skill} · lương ${money(c.wage)}/ngày</small><div class="staff-meter">${bar(c.skill, 100, barTone(c.skill))}</div></div><button class="btn gold small" data-action="hire-staff" data-role="${role}" data-id="${c.id}" ${list.length >= max ? 'disabled' : ''}>${list.length >= max ? 'Đã đủ người' : 'Thuê'}</button></div>`).join('') : `<p class="hint">Hết ứng viên hôm nay, chờ đợt sau.</p>`}
        </div>
      </section>`;
    return `<div class="grid-2">
      ${roleBlock('chef', 'Đầu bếp', r.chefs, st.staffPool.chef || [], lv.maxChefs, '廚')}
      ${roleBlock('server', 'Nhân viên phục vụ', r.servers, st.staffPool.server || [], lv.maxServers, '侍')}
    </div>
    <p class="hint">Lương được trả vào cuối mỗi ngày. Nâng cấp tửu lầu để tăng số người tối đa. Kỹ năng cao đòi lương cao; đầu bếp giỏi (kỹ năng 75+) có thể đẩy chất lượng món và rượu lên đáng kể.</p>`;
  }
  App.actions['hire-staff'] = function (el) {
    const r = S.opHireStaff(App.state, el.dataset.role, el.dataset.id);
    if (!r.ok) return App.toast(r.error, 'bad');
    App.commit('Đã thuê nhân sự mới.', 'good');
  };
  App.actions['ask-fire'] = function (el) {
    const role = el.dataset.role, id = el.dataset.id;
    const list = role === 'chef' ? App.state.restaurant.chefs : App.state.restaurant.servers;
    const c = list.find(x => x.id === id); if (!c) return;
    App.openModal(`<div class="modal-head center"><h2>Cho ${esc(c.name)} nghỉ việc?</h2><p class="hint">Người này sẽ rời tửu lầu và không quay lại nhóm ứng viên. Lương ngày hôm nay không phải trả cho họ.</p></div><div class="modal-actions center"><button class="btn ghost" data-action="close-modal">Giữ lại</button><button class="btn primary" data-action="confirm-fire" data-role="${role}" data-id="${id}">Cho nghỉ</button></div>`);
  };
  App.actions['confirm-fire'] = function (el) {
    const r = S.opFireStaff(App.state, el.dataset.role, el.dataset.id);
    App.closeModal();
    if (!r.ok) return App.toast(r.error, 'bad');
    App.commit('Đã cho nhân sự nghỉ việc.', 'info');
  };
  App.actions['add-table'] = function () { const r = S.opAddTable(App.state); if (!r.ok) return App.toast(r.error, 'bad'); App.commit('Đã kê thêm bàn.', 'good'); };
  App.actions['clean-restaurant'] = function () { const r = S.opCleanRestaurant(App.state); if (!r.ok) return App.toast(r.error, 'bad'); App.commit('Tửu lầu đã được dọn dẹp.', 'good'); };
  App.actions['upgrade-restaurant'] = function () { const r = S.opUpgradeRestaurant(App.state); if (!r.ok) return App.toast(r.error, 'bad'); App.commit('Tửu lầu đã lên cấp mới!', 'good'); };

  /* ============================================================
     KHẾ ƯỚC CHI NHÁNH (v3.0)
  ============================================================ */
  const BRANCH_TONE = { thue: 'indigo', chia: 'jade', nhuong: 'gold' };

  function branchStoreOf(st) {
    return (st && st.branches) || { covenants: [], cooldowns: {}, history: [] };
  }
  function branchActiveAt(st, siteId) {
    return (branchStoreOf(st).covenants || []).find(c => c.active !== false && c.siteId === siteId) || null;
  }
  function branchTermsChips(terms) {
    const out = [];
    out.push(`<span class="btag">Cọc <b>${money(terms.deposit)}</b></span>`);
    out.push(`<span class="btag">Phí mở <b>${money(terms.openingCost)}</b></span>`);
    if (terms.operating) {
      out.push(`<span class="btag">Thuê <b>${money(terms.rent)}</b>/đêm</span>`);
      out.push(`<span class="btag">Lương <b>${money(terms.wages)}</b>/đêm</span>`);
      if (terms.shareRate > 0) out.push(`<span class="btag">Chia <b>${Math.round(terms.shareRate * 100)}%</b> doanh thu</span>`);
    } else {
      out.push(`<span class="btag">Phí hiệu <b>${money(terms.brandFee)}</b>/đêm</span>`);
    }
    out.push(`<span class="btag">Khóa <b>${terms.lockInDays} ngày</b></span>`);
    out.push(`<span class="btag">Chuẩn <b>≥${terms.reqMenu} món · điểm ≥${terms.reqScore}</b></span>`);
    return out.join('');
  }
  function strikeDots(strikes, max) {
    let h = '';
    for (let i = 0; i < max; i++) h += `<span class="strike-dot ${i < strikes ? 'on' : ''}"></span>`;
    return `<span class="strike-dots" title="${strikes}/${max} lỗi vi phạm">${h}</span>`;
  }

  function branchOpsBanner() {
    const st = App.state, sum = F.branchSummary(st), B = DATA.branches;
    let tone = 'idle', title = 'Khế ước chi nhánh', desc;
    let chipHtml;
    if (sum.activeCount > 0) {
      const bf = F.branchNightForecast(st);
      tone = bf.failing.length ? 'warn' : 'active';
      chipHtml = chip(sum.activeCount + '/' + sum.maxActive + ' chi nhánh', bf.failing.length ? 'warn' : 'good');
      title = 'Mạng lưới chi nhánh theo khế ước';
      desc = 'Cọc đang giữ ' + money(sum.depositHeld) + ' (tính vào tài sản). Dự phóng đêm nay: doanh thu ' + money(bf.expectedRevenue) + ', chi phí ' + money(bf.expectedCost) + ', lãi trước giá vốn kho ' + signedMoney(bf.expectedNet) + '.';
      if (bf.failing.length) desc += ' Có ' + bf.failing.length + ' chi nhánh chưa đạt chuẩn — xem ngay kẻo mất cọc.';
    } else if (sum.maxActive <= 0) {
      chipHtml = chip('Cần cấp ' + (B.unlock.minLevel || 2), 'neutral');
      desc = 'Nâng tửu lầu lên cấp ' + (B.unlock.minLevel || 2) + ' để ký khế ước mở chi nhánh đầu tiên. Cấp 2 giữ tối đa 1 chi nhánh, cấp 3 giữ tối đa 3.';
    } else {
      title = 'Sẵn sàng mở chi nhánh';
      chipHtml = chip('0/' + sum.maxActive + ' chi nhánh', 'indigo');
      let sample = null;
      for (const site of B.sites) {
        if (branchActiveAt(st, site.id)) continue;
        for (const type of B.types) {
          if (F.branchEligibility(st, site.id, type.id).ok) { sample = { site, type }; break; }
        }
        if (sample) break;
      }
      desc = sample
        ? 'Bạn đủ điều kiện ký ' + sample.type.name.toLowerCase() + ' tại ' + sample.site.name + ' — xem đầy đủ điều khoản, cọc và dự phóng lãi/lỗ trước khi ký.'
        : 'Xem điều kiện từng địa điểm và loại khế ước (danh tiếng, thực đơn, điểm món, tiền cọc). Mọi khoản cọc, thuê, lương, chia lãi và phí thương hiệu đều được dự phóng trước khi ký.';
    }
    return `<section class="card branch-banner ${tone}">
      <div class="branch-banner-icon" aria-hidden="true">契</div>
      <div class="branch-banner-body"><div class="branch-banner-title"><h3>${esc(title)}</h3>${chipHtml}</div><p>${esc(desc)}</p></div>
      <button class="btn ghost small" data-action="rest-subtab" data-sub="branches">Khế ước chi nhánh →</button>
    </section>`;
  }

  function branchesTab() {
    const st = App.state, r = st.restaurant, lv = F.restaurantLevel(st), B = DATA.branches;
    const sum = F.branchSummary(st), bs = branchStoreOf(st);
    const maxStrikes = (B.unlock && B.unlock.maxStrikes) || 3;
    const maxActive = sum.maxActive;
    const activeBySite = {};
    sum.covenants.forEach(x => { activeBySite[x.site.id] = x; });

    const activeHtml = sum.covenants.map(x => {
      const cov = x.covenant, site = x.site, type = x.type, terms = x.terms, std = x.standard;
      const locked = st.day < cov.lockInDay;
      const stdOk = std.passed;
      const last = cov.lastStats;
      const lastLine = !last
        ? 'Chưa có đêm vận hành — kết thúc ngày để chi nhánh hoạt động.'
        : !last.open
          ? 'Đêm qua không mở cửa · chi phí ' + money(last.totalCost || 0) + ' · lãi ' + signedMoney(last.net || 0) + ((last.notes || [])[0] ? ' — ' + last.notes[0] : '')
          : (last.brandFee > 0
            ? 'Đêm qua: phí thương hiệu +' + money(last.brandFee) + '.'
            : 'Đêm qua: ' + last.guests + ' khách · doanh thu ' + money(last.revenue) + ' · chi phí ' + money(last.totalCost) + ' · lãi ' + signedMoney(last.net) + ' (trước giá vốn kho).');
      const failNote = stdOk ? '' : `<div class="cov-warn">Chưa đạt chuẩn hôm nay: cần ≥${terms.reqMenu} món, điểm TB ≥${terms.reqScore} (hiện ${std.count} món, điểm TB ${std.count ? std.avgScore.toFixed(1) : '—'}). Đêm nay sẽ ghi 1 lỗi vi phạm${terms.operating ? ' và vẫn trả thuê + lương' : ''}; đủ ${maxStrikes} lỗi liên tiếp sẽ mất cọc.</div>`;
      return `<article class="cov-card ${stdOk ? '' : 'failing'}">
        <div class="cov-main">
          <span class="han-badge big">${esc(site.han || '分')}</span>
          <div class="cov-info">
            <div class="cov-title"><strong>${esc(site.name)}</strong><span class="chip ${BRANCH_TONE[type.id] || ''}">${esc(type.name)}</span>${locked ? chip('Khóa đến hết ngày ' + (cov.lockInDay - 1), 'warn') : chip('Có thể chấm dứt', 'good')}${stdOk ? chip('Đạt chuẩn', 'good') : chip('Chưa đạt chuẩn', 'bad')}</div>
            <div class="btags">${branchTermsChips(terms)}</div>
            <div class="cov-strikes"><span class="hint">Lỗi vi phạm liên tiếp:</span>${strikeDots(cov.strikes || 0, maxStrikes)}<span class="hint">${cov.strikes || 0}/${maxStrikes}</span></div>
            <div class="cov-last ${!last ? 'muted' : (last.net || 0) >= 0 ? 'good-text' : 'bad-text'}">${esc(lastLine)}</div>
            ${failNote}
          </div>
        </div>
        <div class="cov-side">
          <div class="cov-side-row"><span>Cọc đang giữ</span><strong>${money(cov.depositHeld || 0)}</strong></div>
          <div class="cov-side-row"><span>Ký ngày ${cov.signedDay}</span><span class="hint">${locked ? 'Còn ' + (cov.lockInDay - st.day) + ' ngày khóa' : 'Đã hết khóa'}</span></div>
          <button class="btn ghost small" data-action="ask-terminate-branch" data-id="${esc(cov.id)}">Chấm dứt khế ước…</button>
        </div>
      </article>`;
    }).join('');

    const sitesHtml = B.sites.map(site => {
      const active = activeBySite[site.id];
      const cdUntil = (sum.cooldowns && sum.cooldowns[site.id]) || 0;
      const cdActive = st.day < cdUntil;
      const region = F.region(site.regionId) || {};
      const siteRepOk = r.reputation >= (site.reqRep || 0) - 1e-9;
      const siteLvOk = lv.level >= (site.reqLevel || 1);
      const statusChip = active ? chip('Đang hoạt động', 'good') : cdActive ? chip('Nghỉ đến ngày ' + cdUntil, 'warn') : chip('Địa điểm trống', maxActive <= 0 ? 'neutral' : 'indigo');
      let optionsHtml;
      if (active) {
        optionsHtml = `<div class="site-active-note"><span class="hint">Đang vận hành theo <b>${esc(active.type.name)}</b> từ ngày ${active.covenant.signedDay}.${st.day < active.covenant.lockInDay ? ' Còn khóa đến hết ngày ' + (active.covenant.lockInDay - 1) + '.' : ' Đã hết thời gian khóa.'} Theo dõi hoặc chấm dứt ở danh sách chi nhánh phía trên.</span></div>`;
      } else {
        optionsHtml = B.types.map(type => {
          const fc = F.branchForecast(st, site, type);
          if (!fc || !fc.terms) return '';
          const f = fc.forecast, terms = fc.terms;
          let prev;
          if (!f.standardPassed) {
            prev = `<span class="warn-text">Chưa đạt chuẩn hôm nay — đêm nay không mở cửa${terms.operating ? ', vẫn trả thuê + lương ' + money(terms.rent + terms.wages) : ', phí thương hiệu bằng 0'}</span>`;
          } else if (terms.operating) {
            prev = `Dự kiến đêm nay: <b>${f.guests} khách</b> · doanh thu ${money(f.revenue)} · lãi <b class="${clsSign(f.net)}">${signedMoney(f.net)}</b> <span class="muted">(trước giá vốn kho)</span>`;
          } else {
            prev = `Dự kiến đêm nay: phí thương hiệu <b class="good-text">+${money(f.net)}</b>`;
          }
          return `<div class="btype-option ${fc.eligible ? 'ok' : 'locked'}">
            <div class="btype-top"><span class="btype-han">${esc(type.han || '契')}</span><div class="btype-name"><strong>${esc(type.name)}</strong><span class="hint">${esc(type.desc)}</span></div><span class="chip neutral">Trả ngay ${money(terms.upfront)}</span></div>
            <div class="btags">${branchTermsChips(terms)}</div>
            <div class="btype-foot"><span class="btype-prev">${prev}</span><button class="btn ${fc.eligible ? 'gold' : 'ghost'} small" data-action="ask-sign-branch" data-site="${site.id}" data-type="${type.id}">${fc.eligible ? 'Dự phóng &amp; ký →' : 'Xem điều kiện &amp; dự phóng →'}</button></div>
          </div>`;
        }).join('');
      }
      return `<article class="card site-card ${active ? 'has-active' : ''} ${cdActive ? 'cooldown' : ''}">
        <div class="site-head">
          <span class="han-badge big site-han">${esc(site.han || '分')}</span>
          <div class="site-title"><div class="site-title-line"><h3>${esc(site.name)}</h3>${statusChip}</div><span class="site-sub">${esc(region.name || '')} · ${site.tables} bàn (${site.tables * DATA.restaurant.seatsPerTable} chỗ) · Cần tửu lầu cấp ${site.reqLevel} &amp; danh tiếng ≥ ${site.reqRep}</span><p class="site-tag">${esc(site.tagline || '')}</p></div>
        </div>
        <div class="site-reqs"><span class="chip ${siteLvOk ? 'good' : 'bad'}">Cấp ${lv.level}/${site.reqLevel}</span><span class="chip ${siteRepOk ? 'good' : 'bad'}">Danh tiếng ${Math.round(r.reputation)}/${site.reqRep}</span><span class="chip neutral">Sức hút địa điểm ×${site.demandFactor}</span></div>
        <div class="site-options">${optionsHtml}</div>
      </article>`;
    }).join('');

    const hist = bs.history || [];
    const histHtml = hist.length ? `<section class="card branch-history-card">
      <div class="card-head"><div><div class="eyebrow">契帳 · SỔ KHẾ ƯỚC</div><h3>Lịch sử khế ước gần đây</h3></div><span class="chip neutral">${hist.length} bản ghi</span></div>
      <div class="bhist-list">${hist.slice(0, 8).map(h => {
        const hs = F.branchSite(h.siteId) || {}, ht = F.branchType(h.typeId) || {};
        const closed = h.action === 'closed';
        const moneyTxt = h.refunded > 0 ? 'hoàn cọc ' + money(h.refunded) : (h.forfeited > 0 ? 'mất cọc ' + money(h.forfeited) : 'không phát sinh cọc');
        return `<div class="bhist-row"><span class="bhist-day">Ký ngày ${h.signedDay} · chấm dứt ngày ${h.closedDay}</span><span class="bhist-name">${esc(hs.name || h.siteId)} <small>· ${esc(ht.name || h.typeId)}</small></span>${chip(closed ? (h.locked ? 'Chấm dứt sớm' : 'Hết khóa chấm dứt') : 'Vi phạm chuẩn', closed ? (h.locked ? 'warn' : 'neutral') : 'bad')}<span class="bhist-money">${moneyTxt}</span></div>`;
      }).join('')}</div>
    </section>` : '';

    return `
    <div class="rest-strip card branch-strip">
      <div class="rest-stat"><span>Hạn mức chi nhánh</span><strong>${sum.activeCount}<small> / ${maxActive} đang hiệu lực</small></strong><span class="hint">${lv.level < 3 ? 'Lên cấp 3 để giữ tối đa 3 chi nhánh' : 'Đã đạt cấp cao nhất'}</span></div>
      <div class="rest-stat"><span>Tổng cọc đang giữ</span><strong>${money(sum.depositHeld)}</strong><span class="hint">Là tài sản, hoàn khi hết khóa chấm dứt</span></div>
      <div class="rest-stat"><span>Doanh thu chi nhánh lũy kế</span><strong>${money(st.stats.branchRevenue || 0)}</strong><span class="hint">Gồm bán món &amp; phí nhượng quyền</span></div>
      <div class="rest-stat"><span>Phí nhượng quyền lũy kế</span><strong>${money(st.stats.branchBrandFees || 0)}</strong><span class="hint">Từ chi nhánh nhượng quyền đạt chuẩn</span></div>
      <div class="rest-stat"><span>Tổng khế ước đã ký</span><strong>${st.stats.branchesSigned || 0}<small> lần</small></strong><span class="hint">Đã chấm dứt ${bs.totalClosed || 0} · vi phạm ${bs.totalBreached || 0}</span></div>
    </div>
    ${lv.level < (B.unlock.minLevel || 2) ? `<div class="tip info branch-unlock-tip"><span class="tip-dot"></span><span><b>Chưa mở khế ước chi nhánh.</b> Cần nâng tửu lầu lên <b>cấp ${B.unlock.minLevel || 2}</b> (danh tiếng ≥ 30, phí nâng cấp ${money(F.restaurantLevel(st).upgradeCost || 0)} ở tab Điều hành). Khi đủ cấp, mỗi cấp có hạn mức chi nhánh riêng; cọc và phí mở được tính đầy đủ trước khi ký.</span></div>` : ''}
    ${sum.covenants.length ? `<section class="card branch-active-card">
      <div class="card-head"><div><div class="eyebrow">分 · CHI NHÁNH ĐANG HIỆU LỰC</div><h3>${sum.activeCount}/${maxActive} khế ước đang vận hành</h3></div><span class="chip ${F.branchNightForecast(st).failing.length ? 'bad' : 'good'}">Cọc đang giữ ${money(sum.depositHeld)}</span></div>
      <div class="cov-list">${activeHtml}</div>
      <p class="hint">Lãi đêm của chi nhánh tự vận hành tính trước giá vốn nguyên liệu lấy từ kho chung (phần giá vốn đó vẫn được ghi vào báo cáo ngày như mọi món khác).</p>
    </section>` : ''}
    <div class="section-head"><div><div class="eyebrow">地 · ĐỊA ĐIỂM MỞ CHI NHÁNH</div><h3>Bốn địa điểm · ba loại khế ước</h3></div><span class="hint">Mỗi địa điểm một chi nhánh · nghỉ ${B.unlock.cooldownDays || 0} ngày sau khi chấm dứt mới ký lại</span></div>
    <div class="site-grid">${sitesHtml}</div>
    ${histHtml}
    <section class="card branch-rules-card">
      <div class="card-head"><h3>Điều khoản &amp; chuẩn vận hành cần nhớ</h3></div>
      <ul class="bullet-list">
        <li><b>Thuê quán</b>: cọc 100% · phí mở 100% · thuê &amp; lương 100% · không chia doanh thu · chuẩn ≥3 món, điểm TB ≥48.</li>
        <li><b>Chia lãi</b>: cọc 60% · phí mở 70% · thuê 65% · lương 80% · chia 12% doanh thu · sức hút ×1,08 · chuẩn ≥3 món, điểm TB ≥52.</li>
        <li><b>Nhượng quyền</b>: không cọc · phí mở 80% · không thuê/lương/nguyên liệu · phí thương hiệu mỗi đêm = phí cơ sở × (0,7 + danh tiếng/100 × 0,6) · chuẩn ≥4 món, điểm TB ≥56.</li>
        <li><b>Chuẩn căn cứ vào thực đơn quán chính đang bật</b> (món đủ cấp, điểm món tính theo độ tươi, tay bếp, vệ sinh… như quán chính). Không đạt chuẩn: đêm đó không mở cửa, ghi 1 lỗi; đủ ${maxStrikes} lỗi liên tiếp thì khế ước tự chấm dứt, mất cọc, uy tín thanh toán −4 và danh tiếng −2. Đạt chuẩn liên tục sẽ xóa lỗi.</li>
        <li><b>Cọc</b> nằm trong tổng tài sản. Khóa ${B.types.find(t => t.id === 'thue').lockInDays} ngày với thuê/chia, ${B.types.find(t => t.id === 'nhuong').lockInDays} ngày với nhượng quyền, tính từ ngày ký: chấm dứt sau khóa được hoàn cọc, chấm dứt sớm mất cọc. Phí mở là chi phí ngay ngày ký.</li>
        <li><b>Chi nhánh tự vận hành</b> lấy nguyên liệu từ kho chung theo FIFO; thiếu thì mua tại chỗ theo giá khu vực × hệ số địa điểm, cộng phí phục vụ mỗi khách (2–3 tiền). Sức chứa = số bàn × 4 chỗ.</li>
      </ul>
    </section>`;
  }

  App.actions['ask-sign-branch'] = function (el) {
    const st = App.state;
    if (st.path !== 'tavern') return App.toast('Con đường hiện tại không được ký khế ước chi nhánh tửu lầu.', 'bad');
    const siteId = el.dataset.site, typeId = el.dataset.type;
    const fc = F.branchForecast(st, siteId, typeId);
    if (!fc || !fc.site || !fc.type) return App.toast('Không tìm thấy địa điểm hoặc loại khế ước.', 'bad');
    const site = fc.site, type = fc.type, terms = fc.terms, std = fc.standard, f = fc.forecast, elg = fc.eligibility;
    const region = F.region(site.regionId) || {};
    const cashAfter = st.cash - terms.upfront;
    const toneCls = BRANCH_TONE[type.id] || 'indigo';
    let forecastRows = '';
    if (terms.operating) {
      forecastRows = `
        <div class="quote-grid">
          <div><span>Khách dự phóng</span><strong>${f.guests} <small>(${f.lowGuests}–${f.highGuests})</small></strong></div>
          <div><span>Giá món TB / khách</span><strong>${money(f.avgTicket)}</strong></div>
          <div><span>Doanh thu đêm</span><strong>${money(f.revenue)} <small>(${money(f.lowRevenue)}–${money(f.highRevenue)})</small></strong></div>
          <div><span>Lãi dự phóng</span><strong class="${clsSign(f.net)}">${signedMoney(f.net)} <small>(${signedMoney(f.lowNet)}–${signedMoney(f.highNet)})</small></strong></div>
        </div>
        <div class="q-row"><span>Doanh thu bán món (${f.guests} khách)</span><span>+${money(f.revenue)}</span></div>
        <div class="q-row"><span>Nguyên liệu mua tại chỗ (dự phóng)</span><span>-${money(f.localIngredientCost || 0)}</span></div>
        <div class="q-row"><span>Phí phục vụ (${site.servicePerGuest} tiền/khách)</span><span>-${money(f.serviceCost || 0)}</span></div>
        <div class="q-row"><span>Thuê mặt bằng</span><span>-${money(f.rent || 0)}</span></div>
        <div class="q-row"><span>Lương nhân sự chi nhánh</span><span>-${money(f.wages || 0)}</span></div>
        ${f.share > 0 ? `<div class="q-row"><span>Chia đối tác ${Math.round(terms.shareRate * 100)}% doanh thu</span><span>-${money(f.share)}</span></div>` : ''}
        <div class="q-row total"><span>Lãi dự phóng đêm (trước giá vốn kho)</span><strong class="${clsSign(f.net)}">${signedMoney(f.net)}</strong></div>`;
      if (!f.standardPassed) {
        forecastRows += `<div class="quote-note warn">⚠ Chưa đạt chuẩn vận hành: đêm nay không mở cửa, vẫn mất thuê + lương ${money((f.rent || 0) + (f.wages || 0))} và ghi 1 lỗi vi phạm.</div>`;
      }
    } else {
      forecastRows = `
        <div class="quote-grid">
          <div><span>Phí thương hiệu / đêm</span><strong class="${f.net > 0 ? 'good-text' : ''}">${f.standardPassed ? '+' + money(f.net) : money(0)}</strong></div>
          <div><span>Chi phí vận hành</span><strong>${money(0)}</strong></div>
          <div><span>Doanh thu chi nhánh</span><strong>${money(0)}</strong></div>
          <div><span>Lãi dự phóng / đêm</span><strong class="${clsSign(f.net)}">${signedMoney(f.net)}</strong></div>
        </div>
        <div class="q-row"><span>Phí thương hiệu = phí cơ sở ${money(terms.brandFeeBase)} × (0,7 + danh tiếng ${Math.round(st.restaurant.reputation || 0)}/100 × 0,6)</span><strong>${f.standardPassed ? '+' + money(terms.brandFee) : money(0)}</strong></div>
        <div class="q-row"><span>Thuê, lương, nguyên liệu, chia lãi</span><span>${money(0)} — đối tác tự lo</span></div>
        <div class="q-row total"><span>Phí thương hiệu dự kiến đêm nay</span><strong class="${clsSign(f.net)}">${signedMoney(f.net)}</strong></div>`;
      if (!f.standardPassed) {
        forecastRows += `<div class="quote-note warn">⚠ Chưa đạt chuẩn thương hiệu (cần ≥${terms.reqMenu} món &amp; điểm TB ≥${terms.reqScore}): đêm nay phí thương hiệu bằng 0 và ghi 1 lỗi vi phạm. Đủ ${(DATA.branches.unlock && DATA.branches.unlock.maxStrikes) || 3} lỗi liên tiếp sẽ bị chấm dứt.</div>`;
      }
    }
    const warnHtml = (fc.warnings || []).filter(w => !(f.standardPassed && /Dự phóng nguyên liệu/.test(w))).map(w => `<div class="quote-note warn">⚠ ${esc(w)}</div>`).join('')
      + (f.standardPassed && terms.operating ? `<div class="quote-note">ℹ Dự phóng giả định mua toàn bộ nguyên liệu tại chỗ. Nếu lấy từ kho chung, chi phí thực tế thấp hơn; phần lấy từ kho được ghi vào giá vốn cuối ngày, nên lãi dự phóng ở đây là trước giá vốn kho.</div>` : '');
    App.openModal(`
      <div class="modal-head">
        <div class="eyebrow">契 · DỰ PHÓNG KHẾ ƯỚC CHI NHÁNH</div>
        <h2><span class="bmodal-han">${esc(site.han || '分')}</span> ${esc(site.name)} <span class="chip ${toneCls}">${esc(type.name)}</span></h2>
        <p class="hint">${esc(site.tagline || '')} · ${esc(region.name || '')} · ${site.tables} bàn (${terms.seats} chỗ ngồi)</p>
      </div>
      <div class="branch-modal-grid">
        <section class="quote-box">
          <div class="quote-title">Điều kiện ký khế ước</div>
          <div class="branch-check-list">${elg.checks.map(c => `<div class="branch-check ${c.ok ? 'ok' : 'fail'}"><span class="bc-mark" aria-hidden="true">${c.ok ? '✓' : '✕'}</span><div><strong>${esc(c.label)}</strong><small>${esc(c.detail)}</small></div></div>`).join('')}</div>
          ${elg.ok ? '' : `<div class="quote-note warn">⚠ ${esc(elg.error)}</div>`}
        </section>
        <section class="quote-box">
          <div class="quote-title">Điều khoản khế ước</div>
          <div class="quote-grid">
            <div><span>Trả ngay khi ký</span><strong>${money(terms.upfront)}</strong></div>
            <div><span>Cọc (hoàn khi hết khóa)</span><strong>${money(terms.deposit)}</strong></div>
            <div><span>Phí mở (chi phí ngay)</span><strong>${money(terms.openingCost)}</strong></div>
            <div><span>Khóa khế ước</span><strong>${terms.lockInDays} ngày</strong></div>
            <div><span>Thuê / đêm</span><strong>${terms.operating ? money(terms.rent) : '—'}</strong></div>
            <div><span>Lương / đêm</span><strong>${terms.operating ? money(terms.wages) : '—'}</strong></div>
            <div><span>Chia doanh thu</span><strong>${terms.shareRate > 0 ? Math.round(terms.shareRate * 100) + '%' : '—'}</strong></div>
            <div><span>Phí thương hiệu / đêm</span><strong>${terms.operating ? '—' : money(terms.brandFee)}</strong></div>
            <div><span>Chuẩn vận hành</span><strong>≥${terms.reqMenu} món · điểm ≥${terms.reqScore}</strong></div>
          </div>
          <div class="branch-std ${std.passed ? 'ok' : 'fail'}">
            <span class="bc-mark" aria-hidden="true">${std.passed ? '✓' : '✕'}</span>
            <div><strong>Chuẩn hiện tại: ${std.passed ? 'ĐẠT' : 'CHƯA ĐẠT'}</strong><small>Thực đơn quán chính: ${std.count} món đang bán · điểm trung bình ${std.count ? std.avgScore.toFixed(1) : '—'} / cần ≥${terms.reqScore}${std.menuOk ? '' : ' · thiếu ' + Math.max(0, terms.reqMenu - std.count) + ' món'}</small></div>
          </div>
          <p class="hint">Khóa ${terms.lockInDays} ngày kể từ hôm nay (ngày ${st.day}); có thể chấm dứt không mất cọc từ ngày ${st.day + terms.lockInDays}. Phí mở ${money(terms.openingCost)} không hoàn.</p>
        </section>
      </div>
      <div class="quote-box">
        <div class="quote-title">Dự phóng đêm nay (biến động khách ±${Math.round(((DATA.branches && DATA.branches.forecastVariance) || 0.14) * 100)}%)</div>
        ${forecastRows}
        ${warnHtml}
      </div>
      <div class="quote-box">
        <div class="quote-title">Tác động khi ký hôm nay</div>
        <div class="q-row"><span>Tiền mặt hiện có</span><span>${money(st.cash)}</span></div>
        <div class="q-row"><span>Trả cọc (chuyển thành tài sản cọc chi nhánh)</span><span>-${money(terms.deposit)}</span></div>
        <div class="q-row"><span>Phí mở (ghi chi phí hôm nay)</span><span>-${money(terms.openingCost)}</span></div>
        <div class="q-row total"><span>Tiền mặt sau khi ký</span><strong class="${cashAfter < 0 ? 'bad-text' : ''}">${money(cashAfter)}</strong></div>
        <p class="hint">Tổng tài sản ròng giảm đúng ${money(terms.openingCost)} (phần phí mở); cọc ${money(terms.deposit)} vẫn là tài sản của bạn. Ngày ký ghi nhận lợi nhuận −${money(terms.openingCost)}; chi nhánh bắt đầu hoạt động ngay tối nay.</p>
      </div>
      <div class="modal-actions">
        <button class="btn ghost" data-action="close-modal">Xem lại</button>
        <button class="btn primary" data-action="confirm-sign-branch" data-site="${site.id}" data-type="${type.id}" ${fc.eligible ? '' : 'disabled'}>${fc.eligible ? 'Ký khế ước · trả ' + money(terms.upfront) : 'Chưa đủ điều kiện ký'}</button>
      </div>`);
  };

  App.actions['confirm-sign-branch'] = function (el) {
    const r = S.opSignBranch(App.state, el.dataset.site, el.dataset.type);
    if (!r.ok) { App.toast(r.error, 'bad'); return; }
    App.closeModal();
    App.commit('Đã ký ' + r.terms.type.name + ' tại ' + r.terms.site.name + ' — trả cọc ' + money(r.terms.deposit) + ' + phí mở ' + money(r.terms.openingCost) + '.', 'good');
  };

  App.actions['ask-terminate-branch'] = function (el) {
    const st = App.state;
    const bs = branchStoreOf(st);
    const cov = (bs.covenants || []).find(c => c.id === el.dataset.id && c.active !== false);
    if (!cov) return App.toast('Không tìm thấy khế ước chi nhánh đang hiệu lực.', 'bad');
    const site = F.branchSite(cov.siteId) || { name: cov.siteId, han: '分' };
    const type = F.branchType(cov.typeId) || { name: cov.typeId };
    const locked = st.day < cov.lockInDay;
    const held = Math.max(0, cov.depositHeld || 0);
    const refund = locked ? 0 : held;
    const forfeited = held - refund;
    const B = DATA.branches || {};
    const cdDays = (B.unlock && B.unlock.cooldownDays) || 0;
    const cdUntil = st.day + cdDays;
    const maxStrikes = (B.unlock && B.unlock.maxStrikes) || 3;
    App.openModal(`
      <div class="modal-head">
        <div class="eyebrow">解約 · CHẤM DỨT KHẾ ƯỚC</div>
        <h2><span class="bmodal-han">${esc(site.han || '分')}</span> ${esc(site.name)} — ${esc(type.name)}</h2>
        <p class="hint">Khế ước ký ngày ${cov.signedDay}, khóa đến hết ngày ${cov.lockInDay - 1}. Hôm nay là ngày ${st.day}.</p>
      </div>
      <div class="quote-box">
        <div class="quote-title">Quyết toán cọc khi chấm dứt</div>
        <div class="quote-grid">
          <div><span>Cọc đang giữ</span><strong>${money(held)}</strong></div>
          <div><span>Hoàn về tiền mặt</span><strong class="${refund > 0 ? 'good-text' : ''}">+${money(refund)}</strong></div>
          <div><span>Mất cọc (ghi chi phí)</span><strong class="${forfeited > 0 ? 'bad-text' : ''}">-${money(forfeited)}</strong></div>
          <div><span>Lỗi vi phạm hiện có</span><strong>${cov.strikes || 0}/${maxStrikes}</strong></div>
        </div>
        ${locked
          ? `<div class="quote-note warn">⚠ Khế ước còn khóa ${cov.lockInDay - st.day} ngày (đến hết ngày ${cov.lockInDay - 1}). Chấm dứt sớm sẽ <b>mất toàn bộ cọc ${money(held)}</b>, ghi vào chi phí chi nhánh hôm nay và giảm lợi nhuận đúng ${money(held)}. Không có tiền hoàn về.</div>`
          : `<div class="quote-note">✓ Đã hết thời gian khóa. Cọc ${money(held)} được hoàn nguyên vẹn về tiền mặt, không ảnh hưởng lợi nhuận (chỉ chuyển từ tài sản cọc sang tiền mặt).</div>`}
        <div class="q-row"><span>Tiền mặt hiện có</span><span>${money(st.cash)}</span></div>
        <div class="q-row"><span>Tiền mặt sau khi chấm dứt</span><span>${money(st.cash + refund)}</span></div>
        <div class="q-row"><span>Tổng tài sản thay đổi do chấm dứt</span><span class="${forfeited > 0 ? 'bad-text' : ''}">${signedMoney(-forfeited)}</span></div>
        <div class="q-row total"><span>Ảnh hưởng lợi nhuận hôm nay</span><strong class="${forfeited > 0 ? 'bad-text' : ''}">${signedMoney(-forfeited)}</strong></div>
        <p class="hint">Sau khi chấm dứt, địa điểm này nghỉ ${cdDays} ngày và có thể ký khế ước mới từ <b>ngày ${cdUntil}</b>. Chi nhánh ngừng hoạt động ngay từ tối nay (không phát sinh thuê, lương, chia lãi hay phí thương hiệu).</p>
      </div>
      <div class="modal-actions">
        <button class="btn ghost" data-action="close-modal">Giữ khế ước</button>
        <button class="btn ${locked ? 'primary' : 'ghost'}" data-action="confirm-terminate-branch" data-id="${esc(cov.id)}">${locked ? 'Chấm dứt sớm · mất cọc ' + money(held) : 'Chấm dứt & nhận hoàn cọc ' + money(refund)}</button>
      </div>`);
  };

  App.actions['confirm-terminate-branch'] = function (el) {
    const r = S.opTerminateBranch(App.state, el.dataset.id);
    if (!r.ok) { App.toast(r.error, 'bad'); return; }
    App.closeModal();
    if (r.refunded > 0) App.commit('Đã chấm dứt khế ước chi nhánh — hoàn cọc ' + money(r.refunded) + ' về tiền mặt.', 'good');
    else App.commit('Đã chấm dứt khế ước chi nhánh sớm — mất cọc ' + money(r.forfeited) + '.', 'warn');
  };

  /* ============================================================
     BÁO CÁO
  ============================================================ */
  function reportRow(label, value, cls, strong) {
    return `<div class="rep-line ${strong ? 'strong' : ''}"><span>${label}</span><strong class="${cls || ''}">${value}</strong></div>`;
  }
  function branchReportHtml(r) {
    const evs = r.branchEvents || [];
    const bs = r.branchStats || {};
    const maxStrikes = (DATA.branches.unlock && DATA.branches.unlock.maxStrikes) || 3;
    const active = bs.activeCount || 0;
    const covs = bs.covenants || [];
    const rev = r.revenueBranch || 0, cost = r.branchCost || 0;
    const contrib = rev - cost;
    const hasAny = evs.length || active || rev || cost || (r.branchDepositValue || 0);
    if (!hasAny) {
      return `<section class="card branch-report-card">
        <div class="card-head"><h3><span class="head-han">契</span> Khế ước chi nhánh</h3><span class="chip neutral">Chưa có chi nhánh</span></div>
        <p class="hint">Chưa ký khế ước chi nhánh nào. Khi Tửu lầu đạt cấp 2, mở mục <b>Tửu lầu → Chi nhánh</b> để xem 4 địa điểm, 3 loại khế ước và dự phóng trước khi ký.</p>
      </section>`;
    }
    const evHtml = evs.map(ev => {
      let tone = 'warn', label = 'Vận hành', title = '', sub = '';
      if (ev.type === 'operating') {
        tone = (ev.net || 0) >= 0 ? 'good' : 'warn';
        label = 'Vận hành';
        title = `${ev.guests || 0}/${ev.seats || 0} khách · doanh thu ${money(ev.revenue || 0)} · lãi ${signedMoney(ev.net || 0)}`;
        const parts = [];
        if (ev.rent) parts.push('thuê ' + money(ev.rent));
        if (ev.wages) parts.push('lương ' + money(ev.wages));
        if (ev.localCost) parts.push('mua tại chỗ ' + money(ev.localCost));
        if (ev.serviceCost) parts.push('phục vụ ' + money(ev.serviceCost));
        if (ev.share) parts.push('chia lãi ' + money(ev.share));
        sub = 'Chi phí đêm: ' + (parts.length ? parts.join(' · ') : '0') + '. Lãi trước giá vốn nguyên liệu lấy từ kho chung.';
      } else if (ev.type === 'brandfee') {
        tone = 'good'; label = 'Nhượng quyền';
        title = `Đạt chuẩn thương hiệu · phí thương hiệu +${money(ev.brandFee || ev.revenue || 0)}`;
        sub = 'Đối tác tự vận hành chi nhánh, không phát sinh thuê, lương hay nguyên liệu.';
      } else if (ev.type === 'strike') {
        tone = 'warn'; label = 'Chưa đạt chuẩn';
        title = `Không mở cửa · ghi lỗi ${ev.strikes || 0}/${maxStrikes} đêm liên tiếp`;
        sub = (ev.rent || ev.wages)
          ? `Vẫn phải trả thuê ${money(ev.rent || 0)} + lương ${money(ev.wages || 0)} = ${money(ev.totalCost || 0)}. Đạt chuẩn trở lại vào đêm sau sẽ xóa lỗi.`
          : 'Không nhận phí thương hiệu đêm nay. Đạt chuẩn trở lại vào đêm sau sẽ xóa lỗi.';
      } else if (ev.type === 'breached') {
        tone = 'bad'; label = 'Chấm dứt';
        title = `Vi phạm chuẩn ${maxStrikes} đêm liên tiếp — khế ước bị chấm dứt, mất cọc ${money(ev.forfeitedDeposit || 0)}`;
        sub = 'Cọc bị mất ghi vào chi phí chi nhánh; uy tín thanh toán −4, danh tiếng tửu lầu −2.';
      }
      return `<div class="brev-row ${tone}">
        <span class="brev-dot" aria-hidden="true"></span>
        <div class="brev-body">
          <div class="brev-title"><strong>${esc(ev.siteName || '')}</strong><span class="chip ${tone}">${label}</span><span class="muted small">${esc(ev.typeName || '')}</span></div>
          <div class="brev-line">${esc(title)}</div>
          <div class="brev-sub">${esc(sub)}</div>
        </div>
      </div>`;
    }).join('');
    const covNames = covs.map(c => {
      const site = F.branchSite(c.siteId), type = F.branchType(c.typeId);
      return `<span class="mini-chip">${esc(site ? site.name.replace('Chi nhánh ', '') : c.siteId)} · ${esc(type ? type.short : c.typeId)}${c.strikes ? ' · ' + c.strikes + '/' + maxStrikes + ' lỗi' : ''}</span>`;
    }).join(' ');
    return `<section class="card branch-report-card">
      <div class="card-head"><div><h3><span class="head-han">契</span> Khế ước chi nhánh</h3><p class="hint">Kết quả các chi nhánh hoạt động trong đêm, cọc đang giữ và đóng góp vào báo cáo ngày.</p></div><span class="chip ${active ? 'good' : 'neutral'}">${active} đang hiệu lực${bs.totalSigned ? ' · ' + bs.totalSigned + ' đã ký' : ''}</span></div>
      <div class="mini-stats branch-rep-stats">
        <div><span>Doanh thu chi nhánh hôm nay</span><strong>${money(rev)}</strong></div>
        <div><span>Chi phí chi nhánh hôm nay</span><strong class="${cost > 0 ? 'bad-text' : ''}">${cost > 0 ? '-' + money(cost) : money(0)}</strong></div>
        <div><span>Đóng góp trước giá vốn kho</span><strong class="${clsSign(contrib)}">${signedMoney(contrib)}</strong></div>
        <div><span>Cọc chi nhánh đang giữ</span><strong>${money(r.branchDepositValue || 0)}</strong></div>
        <div><span>Lũy kế doanh thu chi nhánh</span><strong>${money(bs.totalRevenue || 0)}</strong></div>
        <div><span>Lũy kế phí nhượng quyền</span><strong>${money(bs.totalBrandFees || 0)}</strong></div>
      </div>
      <p class="hint branch-rep-note">Đóng góp = doanh thu chi nhánh − chi phí chi nhánh trong ngày (gồm thuê, lương, phục vụ, chia lãi, mua nguyên liệu tại chỗ, phí mở và cọc bị mất; <b>chưa trừ</b> giá vốn nguyên liệu lấy từ kho chung — phần đó nằm ở Giá vốn hàng đã bán).</p>
      ${covs.length ? `<div class="brev-active"><span class="muted small">Đang hiệu lực:</span> ${covNames}</div>` : ''}
      ${evs.length ? `<div class="brev-list">${evHtml}</div>` : `<p class="hint">${active ? 'Báo cáo đang tạm tính — kết thúc ngày để chốt kết quả hoạt động đêm nay của các chi nhánh.' : 'Đêm nay không có chi nhánh nào hoạt động.'}</p>`}
    </section>`;
  }
  function reportHtml(r, live) {
    const stats = r.restaurantStats;
    const isTav = App.allowed('restaurant');
    const assetRows = `
      <div class="q-row"><span>Tiền mặt</span><span>${money(r.cashEnd)}</span></div>
      <div class="q-row"><span>Tồn kho (theo giá vốn)</span><span>${money(r.inventoryValue)}</span></div>
      <div class="q-row"><span>Hàng đang vận chuyển</span><span>${money(r.shipmentsValue)}</span></div>
      <div class="q-row"><span>Hàng thương nhân đang giao về kho</span><span>${money(r.deliveryValue || 0)}</span></div>
      <div class="q-row"><span>Tiền đặt cọc / hỗ trợ vốn chờ hàng</span><span>${money(r.prepaidValue)}</span></div>
      <div class="q-row"><span>Rượu đang ủ</span><span>${money(r.brewingValue)}</span></div>
      <div class="q-row"><span>Rượu thành phẩm</span><span>${money(r.wineValue)}</span></div>
      ${isTav ? `<div class="q-row"><span>Cọc khế ước chi nhánh đang giữ</span><span>${money(r.branchDepositValue || 0)}</span></div>` : ''}
      <div class="q-row total"><span>Tổng tài sản cuối ngày</span><strong>${money(r.assetsEnd)}</strong></div>`;
    const exp = v => (v > 0 ? '-' + money(v) : money(0));
    const reconOk = r.netProfit === r.reconciliation;
    const restOp = stats ? (stats.revenueFood + stats.revenueWine - stats.ingredientCost - (stats.wineCost || 0) - stats.fuelCost - stats.fixedRent - stats.fixedWages) : 0;
    return `
    <div class="report-head card">
      <div>
        <div class="eyebrow">${live ? 'ĐANG DIỄN RA' : 'ĐÃ CHỐT SỔ'} · NGÀY ${r.day}</div>
        <h2>Báo cáo kinh doanh ngày ${r.day}</h2>
        <div class="report-tags"><span class="chip">Mùa ${esc(r.seasonName)} ${esc(r.seasonHan || '')}</span>${r.eventName ? `<span class="chip gold">${esc(r.eventName)}</span>` : ''}${live ? `<span class="chip warn">${isTav ? 'Chưa gồm doanh thu quán &amp; phí cố định tối nay' : 'Chưa gồm phí kho &amp; hao hụt tối nay'}</span>` : ''}</div>
      </div>
      <div class="report-net ${r.netProfit >= 0 ? 'good' : 'bad'}">
        <span>Lợi nhuận ròng</span>
        <strong>${signedMoney(r.netProfit)}</strong>
        <small>Tổng tài sản: ${money(r.assetsStart)} → ${money(r.assetsEnd)}</small>
      </div>
    </div>
    ${App.meta.pressureBanner(r.pressure || F.pressureInfo(App.state))}
    <div class="grid-2">
      <section class="card ledger">
        <div class="card-head"><h3>Doanh thu</h3></div>
        ${isTav ? `${reportRow('Bán món ăn', money(r.revenueFood))}
        ${reportRow('Bán rượu', money(r.revenueWine))}
        ${reportRow('Doanh thu chi nhánh (bán món &amp; phí nhượng quyền)', money(r.revenueBranch || 0))}` : `${reportRow('Bán lương thực', money(r.revenueTrade))}
        ${r.revenueSide > 0 ? reportRow('Tuyến phụ (thương nhân Hồ)', money(r.revenueSide)) : ''}`}
        ${reportRow('Tổng doanh thu', money(r.totalRevenue), 'good-text', true)}
        <div class="card-head sub"><h3>Chi phí</h3></div>
        ${reportRow('Giá vốn hàng đã bán', exp(r.cogs))}
        ${reportRow('Hao hụt &amp; thiệt hại', exp(r.spoilageLoss), r.spoilageLoss > 0 ? 'bad-text' : '')}
        ${!isTav || r.transportCost > 0 ? reportRow('Chi phí vận chuyển', exp(r.transportCost)) : ''}
        ${reportRow('Chi phí kho bãi', exp(r.warehouseCost))}
        ${reportRow('Phí giấy phép / sức ép thị trường', exp(r.licenseCost || 0), (r.licenseCost || 0) > 0 ? 'bad-text' : '')}
        ${isTav ? `${reportRow('Tiền công nhân viên tửu lầu', exp(r.laborCost))}
        ${reportRow('Chi phí tửu lầu (thuê, nhiên liệu, dọn dẹp)', exp(r.restaurantCost))}
        ${reportRow('Chi phí chi nhánh (thuê, lương, phục vụ, chia lãi, mua tại chỗ, cọc mất)', exp(r.branchCost || 0), (r.branchCost || 0) > 0 ? 'bad-text' : '')}` : ''}
        ${reportRow('Thuế', exp(r.tax))}
        ${reportRow('Chi phí khác &amp; đầu tư', exp(r.otherCost))}
        ${reportRow('Tổng chi phí', money(r.totalExpense), 'bad-text', true)}
        <div class="rep-line grand ${r.netProfit >= 0 ? 'good-text' : 'bad-text'}"><span>LỢI NHUẬN RÒNG</span><strong>${signedMoney(r.netProfit)}</strong></div>
      </section>
      <section class="card">
        <div class="card-head"><h3>Đối chiếu tài sản</h3><span class="chip ${reconOk ? 'good' : 'bad'}">${reconOk ? '✓ Khớp sổ' : '⚠ Lệch số'}</span></div>
        <div class="q-row"><span>Tổng tài sản đầu ngày</span><span>${money(r.assetsStart)}</span></div>
        <div class="q-row"><span>Tổng tài sản cuối ngày</span><span>${money(r.assetsEnd)}</span></div>
        <div class="q-row total"><span>Chênh lệch tài sản</span><strong class="${clsSign(r.reconciliation)}">${signedMoney(r.reconciliation)}</strong></div>
        <p class="hint">${reconOk ? 'Chênh lệch tài sản khớp đúng với lợi nhuận ròng: mọi khoản mua hàng đều chuyển hóa thành tài sản (tồn kho, hàng đang đi, hàng thương nhân đang giao, tiền cọc, rượu ủ, cọc khế ước chi nhánh) cho đến khi bán, hao hụt hoặc bị mất cọc. Phí mở chi nhánh là chi phí ngay trong ngày ký.' : 'Có sai lệch giữa báo cáo lãi lỗ và biến động tài sản — hãy kiểm tra lại giao dịch.'}</p>
        <div class="asset-breakdown">${assetRows}</div>
        <div class="card-head sub"><h3>Dòng tiền</h3></div>
        <div class="q-row"><span>Tiền mặt đầu ngày</span><span>${money(r.cashStart)}</span></div>
        <div class="q-row"><span>Thu tiền trong ngày</span><span class="good-text">+${money(r.cashIn)}</span></div>
        <div class="q-row"><span>Chi tiền trong ngày</span><span class="bad-text">${exp(r.cashOut)}</span></div>
        <div class="q-row total"><span>Tiền mặt cuối ngày</span><strong>${money(r.cashEnd)}</strong></div>
        <p class="hint">Trong chi tiền có <b>${money(r.purchasesCash)}</b> dùng để mua hàng/trả trước — phần này nằm trong tài sản, không phải chi phí. Chỉ hàng đã bán hoặc hư hỏng mới tính vào giá vốn &amp; hao hụt.${isTav ? ` Cọc khế ước chi nhánh đã trả <b>${money(r.depositOut || 0)}</b>, hoàn về <b>${money(r.depositRefund || 0)}</b> — cọc là tài sản, không phải chi phí; chỉ phí mở chi nhánh và cọc bị mất mới vào chi phí.` : ''}</p>
      </section>
    </div>
    ${isTav ? branchReportHtml(r) : ''}
    <div class="grid-2">
      ${isTav ? `<section class="card">
        <div class="card-head"><h3>Vận hành tửu lầu</h3></div>
        ${stats ? `
        <div class="mini-stats">
          <div><span>Khách mới</span><strong>${stats.guestsNew}</strong></div>
          <div><span>Khách quay lại</span><strong>${stats.guestsReturning}</strong></div>
          <div><span>Món bán</span><strong>${stats.dishServings}</strong></div>
          <div><span>Vò rượu bán</span><strong>${stats.wineVats}</strong></div>
          <div><span>Hài lòng TB</span><strong>${r.avgSatisfaction}</strong></div>
          <div><span>Yêu thích TB</span><strong>${r.avgFavorite}</strong></div>
        </div>
        <div class="q-row"><span>Doanh thu món ăn + rượu</span><span>${money(stats.revenueFood + stats.revenueWine)}</span></div>
        <div class="q-row"><span>Nguyên liệu + rượu + nhiên liệu</span><span>-${money(stats.ingredientCost + (stats.wineCost || 0) + stats.fuelCost)}</span></div>
        <div class="q-row"><span>Thuê mặt bằng + lương cố định</span><span>-${money(stats.fixedRent + stats.fixedWages)}</span></div>
        <div class="q-row total"><span>Lãi vận hành tửu lầu</span><strong class="${stats ? clsSign(restOp) : ''}">${signedMoney(restOp)}</strong></div>
        ${(stats.notes || []).length ? `<ul class="notes-list">${stats.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
        ` : `<p class="hint">Chưa có dữ liệu vận hành.</p>`}
      </section>` : `<section class="card">
        <div class="card-head"><h3>Hoạt động thương mại</h3></div>
        <div class="mini-stats">
          <div><span>Hàng thương nhân đang giao</span><strong>${money(r.deliveryValue || 0)}</strong></div>
          <div><span>Hàng đang vận chuyển xa</span><strong>${money(r.shipmentsValue)}</strong></div>
          <div><span>Tồn kho cuối ngày</span><strong>${money(r.inventoryValue)}</strong></div>
          <div><span>Tiền đặt cọc chờ hàng</span><strong>${money(r.prepaidValue)}</strong></div>
        </div>
        <p class="hint">Con đường Thương nhân lương thực: thu mua ở chợ phiên sáng, chờ thương nhân giao về kho 1–2 ngày, rồi bán lẻ tại Huyện thành hoặc lập đơn vận chuyển xa. Tửu lầu &amp; nấu rượu đã khóa theo con đường.</p>
      </section>`}
      <section class="card">
        <div class="card-head"><h3>Uy tín &amp; danh tiếng</h3></div>
        <div class="rep-list compact">
          ${Object.keys(r.reputation || {}).map(k => { const v = r.reputation[k]; return `<div class="rep-row"><span class="rep-name">${App.H.repName(k)}</span>${bar(v, 100, barTone(v))}<strong class="rep-val">${Math.round(v)}</strong></div>`; }).join('')}
          ${isTav ? `<div class="rep-row highlight"><span class="rep-name">Danh tiếng tửu lầu</span>${bar(r.restaurantRep, 100, barTone(r.restaurantRep))}<strong class="rep-val">${Math.round(r.restaurantRep)}</strong></div>` : ''}
        </div>
        <p class="hint">Uy tín tăng/giảm theo hành vi: trả đúng hạn, giao đủ hàng, giữ hợp đồng → tăng; vỡ nợ, mất cọc, giao thiếu, thiếu hàng phục vụ → giảm.</p>
      </section>
    </div>`;
  }

  App.views.report = function () {
    const st = App.state;
    const hist = st.reports.slice().reverse();
    const sel = App.ui.reportDay;
    let r, live = false, label;
    if (sel == null) { r = S.buildReport(st); live = true; label = 'Hôm nay (tạm tính)'; }
    else {
      r = st.reports.find(x => x.day === sel);
      if (!r) { r = S.buildReport(st); live = true; label = 'Hôm nay (tạm tính)'; }
      else label = 'Ngày ' + r.day;
    }
    return `
    <div class="page-head"><div><div class="eyebrow">帳 · SỔ SÁCH</div><h2>Báo cáo tài chính</h2><p class="page-sub">Mỗi ngày khép lại đều có báo cáo đầy đủ: doanh thu, chi phí, lợi nhuận ròng và đối chiếu tài sản. Mọi khoản thu chi đều có tên và con số rõ ràng.</p></div></div>
    <div class="filter-row report-tabs">
      <button class="filter-chip ${sel == null ? 'active' : ''}" data-action="select-report" data-day="today">Hôm nay · tạm tính</button>
      ${hist.map(x => `<button class="filter-chip ${sel === x.day ? 'active' : ''}" data-action="select-report" data-day="${x.day}">Ngày ${x.day} <span class="${clsSign(x.netProfit)}">${x.netProfit >= 0 ? '+' : ''}${moneyShort(x.netProfit)}</span></button>`).join('')}
    </div>
    ${reportHtml(r, live)}`;
  };
  App.actions['select-report'] = function (el) {
    const d = el.dataset.day;
    App.ui.reportDay = d === 'today' ? null : Number(d);
    App.render({ keepScroll: false });
  };

  /* ============================================================
     MODAL CUỐI NGÀY / KẾT QUẢ / KHÁC
  ============================================================ */
  App.actions['ask-end-day'] = function () {
    const st = App.state, isTav = st.path === 'tavern', isSide = st.path === 'side', isTrade = st.path === 'trade';
    const r = st.restaurant, lv = F.restaurantLevel(st), menu = F.menuSummary(st), est = F.estimateGuests(st, menu);
    const pressure = F.pressureInfo(st);
    const pressureFee = pressure.fee || 0;
    const fixedRent = isTav ? lv.rent + Math.max(0, r.tables - DATA.restaurant.startTables) * DATA.restaurant.extraTableRent : 0;
    const fixedWages = isTav ? r.chefs.reduce((s, c) => s + c.wage, 0) + r.servers.reduce((s, c) => s + c.wage, 0) : 0;
    const whFee = F.warehouseDailyFee(st);
    const bf = isTav ? F.branchNightForecast(st) : null;
    const branchFixed = bf ? bf.items.reduce((s, x) => s + (x.fc.rent || 0) + (x.fc.wages || 0), 0) : 0;
    const fixedSubtotal = fixedRent + fixedWages + whFee + branchFixed;
    const totalFixed = fixedSubtotal + pressureFee;
    const fixedParts = [];
    if (isTav) fixedParts.push('thuê ' + money(fixedRent), 'lương ' + money(fixedWages));
    fixedParts.push('kho ' + money(whFee));
    if (branchFixed > 0) fixedParts.push('chi nhánh ' + money(branchFixed));
    const duePending = st.pending.filter(p => p.dueDay <= st.day);
    const dueAmount = duePending.reduce((s, p) => s + p.dueAmount, 0);
    const arriving = st.shipments.filter(s => s.daysLeft <= 1).length;
    const comingDeliveries = (st.deliveries || []).filter(d => d.arriveDay <= st.day + 1);
    const comingDeliveryValue = comingDeliveries.reduce((s, d) => s + d.totalCost, 0);
    const riskyDeliveries = comingDeliveries.filter(d => (d.risk || 0) > 0);
    const winesReady = st.brews.filter(b => b.daysLeft <= 1).length;
    const servings = isTav ? menu.enabled.reduce((s, it) => s + it.maxServings, 0) : 0;
    const hoLeft = (st.hoOffers || []).filter(o => o.quantity > 0.004).length;
    const activeBuyers = (st.guildBuyers || []).filter(b => b.quantity - (b.sold || 0) > 0.004).length;
    const warns = [];
    if (isTav) {
      if (!menu.enabled.length) warns.push('Thực đơn trống — quán sẽ không có doanh thu.');
      else if (servings < est.guests) warns.push(`Nguyên liệu chỉ đủ ${servings} suất, dự kiến ${est.guests} khách — sẽ có khách không được phục vụ.`);
      if (!r.chefs.length) warns.push('Chưa có đầu bếp — không nấu được món.');
      if (est.pressureActive) warns.push('Đối thủ cạnh tranh đang hoạt động: lượng khách dự kiến chỉ còn ' + Math.round((est.rivalF || 0.88) * 100) + '% và phí giấy phép ' + money(pressureFee) + ' sẽ trừ tối nay.');
      if (bf && bf.failing.length) {
        const ms = (DATA.branches.unlock && DATA.branches.unlock.maxStrikes) || 3;
        warns.push('Chi nhánh chưa đạt chuẩn: ' + bf.failing.map(x => x.name + ' (' + x.typeName + ')').join(', ') + ' — đêm nay không mở cửa (hoặc không nhận phí nhượng quyền) và ghi thêm 1 lỗi vi phạm. Đủ ' + ms + ' lỗi liên tiếp sẽ tự chấm dứt và mất cọc.');
      }
      if (bf && bf.items.length) {
        const estCashAfter = st.cash - totalFixed + branchFixed + bf.expectedNet;
        if (estCashAfter < 0) warns.push('Tiền mặt cuối ngày dự kiến âm (' + money(estCashAfter) + ') nếu các chi nhánh chỉ đạt dự phóng trung bình — cân nhắc bán bớt hàng, nạp thêm nguyên liệu vào kho chung hoặc chấm dứt khế ước bớt.');
      }
    }
    if (st.cash - totalFixed < 0) warns.push('Tiền mặt sau khi trả chi phí cố định, phí giấy phép tối nay sẽ âm (' + money(st.cash - totalFixed) + ').');
    if (dueAmount > st.cash) warns.push('Có đơn đến hạn cần trả ' + money(dueAmount) + ' nhưng tiền mặt chỉ còn ' + money(st.cash) + ' — nguy cơ vỡ nợ/mất cọc!');
    if (isSide && riskyDeliveries.length) warns.push(riskyDeliveries.length + ' đơn Hồ thương sắp về kho có rủi ro biên ải ' + Math.round(F.borderRisk(st) * 100) + '% — có thể mất ' + Math.round((DATA.ho.lossMin || 0.10) * 100) + '–' + Math.round((DATA.ho.lossMax || 0.25) * 100) + '% số hàng, phần mất ghi vào hao hụt.');
    const endCopy = isTav
      ? 'Khi chốt sổ, quán sẽ phục vụ khách theo thực đơn &amp; giá hiện tại, các chi nhánh theo khế ước cũng hoạt động (trả thuê/lương, lấy nguyên liệu kho chung hoặc mua tại chỗ, nhận phí nhượng quyền, ghi lỗi nếu chưa đạt chuẩn), hàng thương nhân đang giao về kho vào sáng mai, hàng đang đi/đến hạn được xử lý, hàng tồn bị hao hụt và phí kho, phí giấy phép phát sinh. Sau đó chuyển sang ngày ' + (st.day + 1) + '.'
      : isSide
        ? 'Khi chốt sổ, hàng Hồ thương &amp; hàng Đường đang giao sẽ về kho vào sáng ngày mới (có thể mất một phần dọc biên ải), hàng tồn bị hao hụt, phí kho và thuế quan biên ải phát sinh. Thương hội sẽ đổi đơn mua mới cho ngày ' + (st.day + 1) + '.'
        : 'Khi chốt sổ, hàng thương nhân đang giao sẽ về kho vào sáng ngày mới, hàng đang đi/đến hạn được xử lý, hàng tồn bị hao hụt và phí kho, phí giấy phép (nếu có) phát sinh. Sau đó chuyển sang ngày ' + (st.day + 1) + '.';
    App.openModal(`
      <div class="modal-head"><div class="eyebrow">終 · CHỐT SỔ</div><h2>Kết thúc ngày ${st.day}?</h2><p class="hint">${endCopy}</p></div>
      <div class="quote-box">
        <div class="quote-title">Tóm tắt trước khi chốt sổ</div>
        ${isTav ? `<div class="q-row"><span>Khách dự kiến hôm nay (thực đơn ${menu.enabled.length} món${menu.enabled.length ? ', điểm TB ' + menu.avgScore.toFixed(1) : ''}${est.pressureActive ? ', đối thủ ×' + est.rivalF : ''})</span><strong>${est.guests} khách / ${est.seats} chỗ</strong></div>` : ''}
        ${isSide ? `<div class="q-row"><span>Phiên Chợ Hồ hôm nay</span><strong>${F.isHoDay(st.day) ? hoLeft + ' chào hàng còn lại' : 'Đoàn nghỉ · đến sau ' + (F.nextHoDay(st.day) - st.day) + ' ngày'}</strong></div>
        <div class="q-row"><span>Thương hội đang thu mua</span><strong>${activeBuyers} nơi · doanh thu ròng lũy kế ${money(st.stats.guildRevenue || 0)}</strong></div>` : ''}
        <div class="q-row"><span>Chi phí cố định tối nay: ${esc(fixedParts.join(' + '))}</span><strong class="bad-text">-${money(fixedSubtotal)}</strong></div>
        <div class="q-row"><span>${esc(pressure.label || 'Phí giấy phép / sức ép thị trường')}</span><strong class="${pressureFee > 0 ? 'bad-text' : 'muted'}">${pressureFee > 0 ? '-' + money(pressureFee) : 'Chưa tới ngưỡng · 0 tiền'}</strong></div>
        ${isTav && bf && bf.items.length ? `
        <div class="q-row"><span>Khế ước chi nhánh hiệu lực: ${bf.items.length} · doanh thu dự phóng</span><strong class="good-text">+${money(bf.expectedRevenue)}</strong></div>
        <div class="q-row"><span>Chi phí chi nhánh dự phóng (đã gồm thuê/lương ${money(branchFixed)} ở trên)</span><strong class="bad-text">-${money(bf.expectedCost)}</strong></div>
        <div class="q-row"><span>Lãi chi nhánh dự phóng đêm nay (trước giá vốn kho)</span><strong class="${clsSign(bf.expectedNet)}">${signedMoney(bf.expectedNet)}</strong></div>
        <div class="q-row"><span>Chi tiết chi nhánh</span><span class="small" style="text-align:right">${bf.items.map(x => esc(x.name.replace('Chi nhánh ', '')) + ' · ' + esc(x.typeName) + ': ' + (!x.passed ? '<b class="bad-text">chưa đạt chuẩn</b>' : x.fc.kind === 'nhuong' ? 'phí ' + money(x.fc.revenue) : x.fc.guests + ' khách · lãi ' + signedMoney(x.fc.net))).join('<br>')}</span></div>
        ${bf.failing.length ? `<div class="quote-note warn">⚠ ${esc(bf.failing.map(x => x.name + ' chưa đạt chuẩn (' + x.standard.count + ' món, điểm TB ' + (x.standard.count ? x.standard.avgScore.toFixed(1) : '—') + ')').join('; '))}.</div>` : ''}` : ''}
        <div class="q-row"><span>${isSide ? 'Đơn Hồ thương / hàng Đường về kho sáng ngày ' + (st.day + 1) : 'Đơn thương nhân về kho sáng ngày ' + (st.day + 1)}</span><strong>${comingDeliveries.length} đơn${comingDeliveryValue ? ' · ' + money(comingDeliveryValue) : ''}${riskyDeliveries.length ? ' · ' + riskyDeliveries.length + ' đơn có rủi ro' : ''}</strong></div>
        ${isTrade ? `<div class="q-row"><span>Đơn vận chuyển về trong tối nay</span><strong>${arriving} đơn</strong></div>
        <div class="q-row"><span>Đơn đặt cọc / hợp đồng đến hạn hôm nay</span><strong>${duePending.length} đơn${dueAmount ? ' · cần trả ' + money(dueAmount) : ''}</strong></div>` : ''}
        ${isTav ? `<div class="q-row"><span>Mẻ rượu chín tối nay</span><strong>${winesReady} mẻ</strong></div>` : ''}
        <div class="q-row"><span>Tổng chi phí chắc chắn tối nay</span><strong class="bad-text">-${money(totalFixed)}</strong></div>
        <div class="q-row"><span>Tiền mặt hiện có</span><strong>${money(st.cash)}</strong></div>
        ${pressure.active ? `<div class="quote-note warn">⚠ ${esc(pressure.reason || '')}${pressure.rivalGuestFactor < 1 ? ' Lượng khách dự kiến ×' + pressure.rivalGuestFactor + '.' : ''}</div>` : ''}
        ${warns.map(w => `<div class="quote-note warn">⚠ ${esc(w)}</div>`).join('')}
      </div>
      <div class="modal-actions"><button class="btn ghost" data-action="close-modal">Ở lại làm tiếp</button><button class="btn primary" data-action="confirm-end-day">Chốt sổ &amp; sang ngày ${st.day + 1}</button></div>`);
  };

  App.actions['confirm-end-day'] = function () {
    const report = S.endDay(App.state, Math.random);
    App.checkAchievements();
    App.save();
    App.render();
    showResultModal(report);
  };

  function showResultModal(report) {
    const st = App.state;
    const isTav = st.path === 'tavern';
    const isSide = st.path === 'side';
    const last = st.lastEndDay || { resolvedPending: [], resolvedShipments: [], winesReady: [], arrivedDeliveries: [] };
    const rs = report.restaurantStats || {};
    const arrived = last.arrivedDeliveries || [];
    const highlights = [];
    arrived.forEach(a => highlights.push(a.text));
    (last.resolvedShipments || []).forEach(h => highlights.push(`Đơn ${h.commodityName} → ${h.regionName}: bán ${qty(h.remainingQty)}/${qty(h.qty)}, lãi ${signedMoney(h.profit)}`));
    (last.resolvedPending || []).forEach(p => highlights.push(p.text));
    (last.winesReady || []).forEach(w => highlights.push('Rượu chín: ' + w.name + ' (' + w.qty + ' vò, độ mạnh ' + w.strength + ')'));
    const branchEvs = isTav ? (last.branchEvents || report.branchEvents || []) : [];
    const maxStrikes = (DATA.branches.unlock && DATA.branches.unlock.maxStrikes) || 3;
    const branchEvRows = branchEvs.map(ev => {
      const sname = String(ev.siteName || '').replace('Chi nhánh ', '');
      if (ev.type === 'operating') {
        return `<div class="q-row"><span>Chi nhánh ${esc(sname)} (${esc(ev.typeName || '')}): ${ev.guests} khách · ${money(ev.revenue)}</span><strong class="${clsSign(ev.net || 0)}">lãi ${signedMoney(ev.net || 0)}</strong></div>`;
      }
      if (ev.type === 'brandfee') {
        return `<div class="q-row"><span>Chi nhánh nhượng quyền ${esc(sname)}: phí thương hiệu</span><strong class="good-text">+${money(ev.brandFee || ev.revenue || 0)}</strong></div>`;
      }
      if (ev.type === 'strike') {
        return `<div class="q-row"><span>Chi nhánh ${esc(sname)} chưa đạt chuẩn (lỗi ${ev.strikes || 0}/${maxStrikes}) — không mở cửa</span><strong class="${(ev.totalCost || 0) > 0 ? 'bad-text' : 'muted'}">${(ev.totalCost || 0) > 0 ? '-' + money(ev.totalCost) : '0 phí'}</strong></div>`;
      }
      if (ev.type === 'breached') {
        return `<div class="q-row"><span>Chi nhánh ${esc(sname)} vi phạm ${maxStrikes} đêm — chấm dứt khế ước, mất cọc</span><strong class="bad-text">-${money(ev.forfeitedDeposit || 0)}</strong></div>`;
      }
      return '';
    }).join('');
    const branchActiveCount = report.branchStats ? (report.branchStats.activeCount || 0) : 0;
    const branchBlock = isTav ? `${branchEvRows}${(branchEvs.length || branchActiveCount) ? `<div class="q-row"><span>Chi nhánh đang hiệu lực sau đêm nay</span><strong>${branchActiveCount}/${F.branchMaxActive(st)}</strong></div>` : ''}` : '';
    App.openModal(`
      <div class="modal-head center">
        <div class="eyebrow">NGÀY ${report.day} ĐÃ KHÉP LẠI</div>
        <h2>${report.netProfit >= 0 ? 'Một ngày làm ăn khấm khá!' : 'Hôm nay lỗ vốn — xem lại chi phí'}</h2>
        <div class="result-net ${report.netProfit >= 0 ? 'good' : 'bad'}"><span>Lợi nhuận ròng</span><strong>${signedMoney(report.netProfit)}</strong></div>
      </div>
      <div class="result-grid">
        <div><span>Tổng doanh thu</span><strong>${money(report.totalRevenue)}</strong></div>
        <div><span>Tổng chi phí</span><strong>${money(report.totalExpense)}</strong></div>
        <div><span>Tiền mặt cuối ngày</span><strong class="${report.cashEnd < 0 ? 'bad-text' : ''}">${money(report.cashEnd)}</strong></div>
        <div><span>Tổng tài sản</span><strong>${money(report.assetsEnd)}</strong></div>
        ${isTav ? `<div><span>Danh tiếng tửu lầu</span><strong>${Math.round(report.restaurantRep)}/100</strong></div>` : `<div><span>${isSide ? 'Đơn Hồ / hàng Đường về kho' : 'Đơn thương nhân về kho'}</span><strong>${arrived.length} đơn</strong></div>`}
        <div><span>${isSide ? 'Uy tín Hồ thương' : 'Uy tín thương nhân'}</span><strong>${Math.round(isSide ? (report.hoRep != null ? report.hoRep : (st.reputation.ho || 0)) : report.merchantRep)}/100</strong></div>
      </div>
      <div class="quote-box">
        <div class="quote-title">${isTav ? 'Tửu lầu đêm qua' : isSide ? 'Giao thương Hồ thương đêm qua' : 'Thương mại đêm qua'}</div>
        ${isTav ? `
        <div class="q-row"><span>Khách phục vụ (mới ${rs.guestsNew || 0} · quen ${rs.guestsReturning || 0})</span><span>${rs.guestsTotal || 0} khách · ${rs.unserved || 0} bỏ về</span></div>
        <div class="q-row"><span>Món bán · vò rượu</span><span>${rs.dishServings || 0} món · ${rs.wineVats || 0} vò</span></div>
        <div class="q-row"><span>Hài lòng TB · yêu thích TB</span><span>${rs.avgSat || 0}/100 · ${rs.avgFav || 0}/100</span></div>
        <div class="q-row"><span>Danh tiếng thay đổi</span><strong class="${clsSign(rs.repDelta || 0)}">${(rs.repDelta || 0) >= 0 ? '+' : ''}${rs.repDelta || 0}</strong></div>${branchBlock}` : isSide ? `
        <div class="q-row"><span>Hàng Hồ / hàng Đường về kho sáng nay</span><span>${arrived.length} đơn${arrived.length ? ' · ' + money(arrived.reduce((s, a) => s + (a.totalCost || 0), 0)) : ''}</span></div>
        <div class="q-row"><span>Hao hụt &amp; hàng mất dọc biên ải</span><span class="${report.spoilageLoss > 0 ? 'bad-text' : ''}">${report.spoilageLoss > 0 ? '-' + money(report.spoilageLoss) : money(0)}</span></div>
        <div class="q-row"><span>Bán cho thương hội · doanh thu ròng</span><span>${money(report.revenueSide)}</span></div>
        <div class="q-row"><span>Phí giấy phép / thuế quan biên ải</span><span>${money(report.licenseCost || 0)}</span></div>
        <div class="q-row"><span>Hàng đang giao · tồn kho cuối ngày</span><span>${money(report.deliveryValue || 0)} · ${money(report.inventoryValue)}</span></div>` : `
        <div class="q-row"><span>Đơn thương nhân về kho sáng nay</span><span>${arrived.length} đơn${arrived.length ? ' · ' + money(arrived.reduce((s, a) => s + (a.totalCost || 0), 0)) : ''}</span></div>
        <div class="q-row"><span>Đơn vận chuyển hoàn tất trong đêm</span><span>${(last.resolvedShipments || []).length} đơn</span></div>
        <div class="q-row"><span>Tồn kho · hàng thương nhân đang giao</span><span>${money(report.inventoryValue)} · ${money(report.deliveryValue || 0)}</span></div>
        ${(report.licenseCost || 0) > 0 ? `<div class="q-row"><span>${esc((report.pressure && report.pressure.label) || 'Phí giấy phép / sức ép thị trường')}</span><span>${money(report.licenseCost)}</span></div>` : ''}`}
        ${highlights.slice(0, 5).map(h => `<div class="q-row"><span>${esc(h)}</span></div>`).join('')}
        ${(rs.notes || []).slice(0, 3).map(n => `<div class="quote-note warn">⚠ ${esc(n)}</div>`).join('')}
      </div>
      <div class="modal-actions center">
        <button class="btn ghost" data-action="close-modal">Tiếp tục sang ngày ${st.day}</button>
        <button class="btn primary" data-action="view-report-day" data-day="${report.day}">Xem báo cáo đầy đủ</button>
      </div>`);
  }
  App.actions['view-report-day'] = function (el) {
    App.closeModal();
    App.ui.reportDay = Number(el.dataset.day);
    App.ui.tab = 'report';
    App.render({ keepScroll: false });
  };

  /* ===== Sự kiện & trợ giúp ===== */
  App.actions['show-event'] = function () {
    const ev = App.state.todayEvent; if (!ev) return;
    App.openModal(`<div class="event-banner big"><span class="event-han">${esc(ev.han || '事')}</span><div><div class="eyebrow">SỰ KIỆN HÔM NAY</div><h2>${esc(ev.name)}</h2><p>${esc(ev.desc)}</p></div></div><div class="modal-actions center"><button class="btn primary" data-action="close-modal">Đã rõ</button></div>`);
  };

  App.actions['open-help'] = function () {
    App.openModal(`
      <div class="modal-head"><div class="eyebrow">指南 · CẨM NANG</div><h2>Cách chơi &amp; công thức chính</h2></div>
      <div class="help-body">
        <h3>Chọn con đường</h3>
        <p class="hint">Vào game, bạn chọn 1 trong 3 con đường; hai con đường kia bị khóa trong suốt ván. <b>Thương nhân lương thực</b> mở thu mua, kho, vận chuyển xa &amp; chợ bán — khóa tửu lầu/nấu rượu. <b>Chủ tửu lầu</b> mở nấu ăn, thực đơn, ủ rượu, thu mua nguyên liệu &amp; khế ước chi nhánh — khóa vận chuyển xa &amp; chợ bán. <b>Thương nhân người Hồ (tuyến phụ)</b> mở Chợ Hồ thương, quầy hàng Đường, thương hội thu mua &amp; kho — khóa chợ nông dân, vận chuyển xa &amp; tửu lầu.</p>
        <h3>Ba ô lưu, mục tiêu &amp; thành tựu</h3>
        <ul class="bullet-list">
          <li>Màn hình đầu tiên có <b>3 ô lưu riêng</b>: mỗi ô chứa một ván độc lập và tự động lưu sau mỗi thao tác. Nút <b>Đổi ô lưu</b> ở menu trái hoặc chip ô lưu trên thanh trên cùng đưa về danh sách ô.</li>
          <li><b>Xuất JSON</b> tải bản lưu hiện tại ra tệp; <b>Nhập bản lưu</b> đọc tệp JSON chuẩn 3.0.0 và vẫn nhận tệp 2.0.0 (tự động thêm dữ liệu chi nhánh khi mở). Bản lưu 2.0 trong máy cũng được tự động nâng cấp. Có thể xóa từng ô hoặc bắt đầu ván mới trong ô hiện tại — các ô khác giữ nguyên.</li>
          <li>Mỗi con đường có <b>5 mục tiêu ván</b> riêng (Chủ tửu lầu có <b>6 mục tiêu</b>, thêm mục tiêu ký khế ước chi nhánh đầu tiên), hiển thị ở Tổng quan. <b>13 thành tựu xuyên ván</b> được ghi nhớ trên máy qua mọi ô lưu; bấm nút <b>功</b> trên thanh trên cùng để xem mục tiêu ván hiện tại và danh sách thành tựu.</li>
          <li>Chơi đủ ba con đường sẽ mở thành tựu <b>Trải nghiệm đủ ba con đường</b>. Ba thành tựu mới của bản 3.0: <b>Khế ước đầu tiên</b>, <b>Mạng lưới ba chi nhánh</b> và <b>Doanh thu chi nhánh 1 vạn</b>.</li>
        </ul>
        <h3>Vòng lặp chính</h3>
        <ol class="help-steps">
          <li><b>Phiên chợ sáng</b>: chợ chỉ họp buổi sáng. Mua hàng &amp; mặc cả trong phiên sáng; bấm <b>Tan chợ</b> để sang buổi chiều, chợ sẽ họp lại sáng mai. Ngày chia 5 là <b>phiên chợ lớn</b> (nhiều quầy hơn, giá hời hơn, giao trong 1 ngày).</li>
          <li><b>Thu mua</b> từ nông dân, trang trại, thương nhân — mặc cả và chọn hình thức: mua ngay, số lượng lớn, đặt cọc mùa vụ, hỗ trợ vốn, hợp đồng dài hạn. Hàng mua ngay / số lượng lớn được thương nhân giao về kho sau <b>1–2 ngày</b>; trước khi về kho, hàng chưa có trong kho để bán hay nấu, nhưng vẫn tính là tài sản.</li>
          <li><b>Kho bãi</b>: hàng giữ trong kho bị hao hụt và giảm độ tươi mỗi ngày; nâng cấp sức chứa, tu sửa điều kiện bảo quản. Hàng thương nhân đang giao về kho vào buổi sáng ngày đến; nếu kho đầy, phần tràn tự động bán tại Huyện thành.</li>
          <li><b>Vận chuyển</b> (chỉ Thương nhân lương thực): lập đơn bằng xe bò / xe ngựa / thuyền, thuê nhân công và bảo vệ. Mọi chi phí, hao hụt, thuế và lãi dự kiến hiện trước khi xác nhận.</li>
          <li><b>Chợ bán</b> (chỉ Thương nhân lương thực): hàng đến nơi tự động bán theo giá thị trường ngày đến; hoặc bán lẻ ngay tại Huyện thành trong phiên chợ sáng. Bán nhiều một chỗ làm giá giảm nhẹ.</li>
          <li><b>Tửu lầu</b> (chỉ Chủ tửu lầu): bật món, đặt giá, thuê đầu bếp &amp; phục vụ, nâng cấp, ủ rượu. Khách hài lòng → danh tiếng → nhiều khách &amp; khách quen hơn. Từ cấp 2 có thể ký <b>khế ước chi nhánh</b> ở thẻ Chi nhánh để mở quán tại các thành khác.</li>
          <li><b>Chợ Hồ &amp; Thương hội</b> (chỉ Thương nhân người Hồ): đoàn Hồ thương đến mỗi <b>3 ngày</b> (sáng ngày 1, 4, 7…), bày 4–6 chào hàng sản vật phương Tây (Len dạ, Da thú, Hồ tiêu, Lưu ly, Hổ phách, Ngọc thạch — mở dần theo uy tín Hồ thương). Mua bằng tiền hoặc đổi bằng Trà / Tơ lụa / Gốm sứ mua tại quầy hàng Đường. Hàng về kho sáng hôm sau.</li>
          <li><b>Kết thúc ngày</b>: quán phục vụ khách (nếu có), các chi nhánh theo khế ước hoạt động &amp; quyết toán (nếu có), hàng thương nhân / Hồ thương / hàng Đường về kho (có thể mất hàng dọc biên ải), hàng đang đi, cọc/hợp đồng đến hạn, rượu chín, hao hụt kho, phí kho, phí giấy phép / thuế quan (nếu vượt ngưỡng), chốt báo cáo tài chính.</li>
        </ol>
        <h3>Tuyến phụ Hồ thương</h3>
        <ul class="bullet-list">
          <li><b>Đoàn Hồ thương</b>: rủi ro biên ải = (12% − uy tín Hồ thương × 0,08%) ± điều chỉnh sự kiện, giới hạn <b>3%–12%</b>. Nếu xảy ra cướp, mất <b>10%–25%</b> số lượng đơn; phần mất ghi vào hao hụt cuối ngày, phần còn lại về kho. Đơn hàng Đường an toàn 0%.</li>
          <li><b>Uy tín Hồ thương</b> khởi đầu 30/100: mua Hồ +0,7, đổi hàng Đường +1,0, bán thương hội +0,4 mỗi đơn. Uy tín cao giúp giá chào mềm hơn, giảm rủi ro biên ải, mở khóa mặt hàng quý (Hồ tiêu ≥ 10, Lưu ly ≥ 20, Hổ phách ≥ 40, Ngọc thạch ≥ 55) và tăng giá thương hội thu mua.</li>
          <li><b>Đổi hàng Đường</b>: giá trị hàng Hồ cần đổi ≈ 86% giá trị hàng Đường theo giá nhập; hệ thống chọn loại Trà / Tơ lụa / Gốm sứ ít thiếu nhất, không trừ tiền mặt nhưng phải đủ hàng trong kho.</li>
          <li><b>Thương hội thu mua</b>: mỗi ngày 3 thương hội (Kinh đô ×1,02 thuế 8%; Thành Tây ×0,97 thuế 7%; Quý tộc Huyện thành ×0,88 thuế 4%; Thành Đông ×0,92 thuế 5%) đặt mua một mặt hàng Hồ với hạn mức riêng, đổi đơn mỗi ngày. Bán ngay lấy tiền mặt, không rủi ro biên ải, lấy hàng theo FIFO.</li>
          <li><b>Giá</b>: giá chào Hồ ≈ giá gốc × (1,06 − uy tín Hồ thương × 0,12%) × dao động ±8%. Giá thương hội = giá bán gốc × hệ số thương hội × (1 + (phẩm chất − 60) × 0,3%) × (0,94 + uy tín Hồ thương × 0,1%). Quầy hàng Đường bán giá gốc × 1,05.</li>
        </ul>
        <h3>Khế ước chi nhánh (v3.0)</h3>
        <ul class="bullet-list">
          <li><b>Mở chi nhánh</b> (chỉ Chủ tửu lầu): vào <b>Tửu lầu → Chi nhánh</b>. Tửu lầu cấp 2 giữ tối đa <b>1 chi nhánh</b>; cấp 3 tối đa <b>3 chi nhánh</b>. Mỗi địa điểm chỉ có 1 khế ước hiệu lực. Bốn địa điểm: <b>Thành Đông</b> (cấp 2, danh tiếng 20, 7 bàn), <b>Thành Nam</b> (cấp 2, danh tiếng 35, 8 bàn), <b>Thành Tây</b> (cấp 3, danh tiếng 50, 10 bàn), <b>Kinh đô</b> (cấp 3, danh tiếng 65, 14 bàn).</li>
          <li><b>Ba loại khế ước</b>: <b>Thuê quán</b> — tự vận hành, cọc 100%, phí mở 100%, thuê 100%, lương 100%, không chia doanh thu; chuẩn 3 món &amp; điểm TB ≥ 48. <b>Hợp tác chia lãi</b> — tự vận hành, cọc 60%, phí mở 70%, thuê 65%, lương 80%, chia 12% doanh thu, sức hút ×1,08; chuẩn 3 món &amp; điểm TB ≥ 52. <b>Nhượng quyền thương hiệu</b> — đối tác tự vận hành, không cọc, phí mở 80%, không thuê/lương/nguyên liệu; mỗi đêm nhận phí thương hiệu = phí cơ sở địa điểm × (0,7 + danh tiếng/100 × 0,6); chuẩn 4 món &amp; điểm TB ≥ 56.</li>
          <li><b>Chuẩn vận hành</b> xét thực đơn quán chính đang bật (món đủ cấp) và điểm món trung bình. Không đạt chuẩn: đêm đó chi nhánh không mở cửa, không nhận phí nhượng quyền; chi nhánh thuê/chia vẫn trả thuê + lương; ghi 1 lỗi vi phạm. Đạt chuẩn trở lại thì xóa lỗi. Đủ <b>3 đêm lỗi liên tiếp</b> → tự chấm dứt khế ước, <b>mất toàn bộ cọc</b>, uy tín thanh toán −4, danh tiếng tửu lầu −2, địa điểm nghỉ 3 ngày.</li>
          <li><b>Vận hành chi nhánh thuê/chia</b>: khách tiềm năng = dân số khu × 1,2% × hệ số địa điểm × hệ số sự kiện × hệ số danh tiếng × (0,8 + điểm TB/100 × 0,4) × hệ số giá (chênh giá món so với giá gợi ý khu vực) × truyền miệng × hệ số đối thủ × hệ số loại khế ước; thực tế dao động ±14%, tối đa bàn × 4 chỗ. Khách chọn món theo sức hút (điểm² / giá^1,3). Nguyên liệu lấy FIFO từ <b>kho chung</b> (giá vốn vào COGS); thiếu thì mua tại chỗ theo giá chợ khu vực × hệ số địa điểm 1,12–1,22 (ghi chi phí chi nhánh). Phí phục vụ 2–3 tiền/khách; chia lãi tính trên doanh thu; doanh thu nhận cuối ngày.</li>
          <li><b>Cọc &amp; khóa</b>: trả cọc + phí mở khi ký. Cọc nằm trong <b>tổng tài sản</b>; phí mở vào chi phí ngay. Khóa 4 ngày (thuê/chia) hoặc 3 ngày (nhượng quyền) kể từ ngày ký: chấm dứt sau khóa được <b>hoàn cọc</b> (không ảnh hưởng lãi/lỗ); chấm dứt sớm hoặc bị chấm dứt do vi phạm thì <b>mất cọc</b> (ghi chi phí, giảm lợi nhuận đúng bằng cọc). Sau khi chấm dứt, địa điểm nghỉ 3 ngày mới ký lại được.</li>
          <li><b>Dự phóng trước khi ký</b>: modal khế ước liệt kê đủ điều kiện, điều khoản, cọc/phí mở, dự phóng khách – doanh thu – chi phí – lãi thấp/cao (±14%) và tác động tiền mặt, tài sản ngày ký. Dự phóng giả định mua nguyên liệu tại chỗ; lấy được từ kho chung sẽ rẻ hơn.</li>
        </ul>
        <h3>Áp lực tăng trưởng nhẹ</h3>
        <ul class="bullet-list">
          <li><b>Thương nhân lương thực</b>: khi tổng tài sản ≥ 30.000 tiền (3 vạn), phát sinh <b>phí giấy phép thương hội 40 tiền/ngày</b>.</li>
          <li><b>Chủ tửu lầu</b>: khi danh tiếng quán ≥ 76, phát sinh <b>phí giấy phép 30 tiền/ngày</b> và đối thủ cạnh tranh làm lượng khách dự kiến còn <b>88%</b>.</li>
          <li><b>Thương nhân người Hồ</b>: khi tổng tài sản ≥ 30.000 tiền, phát sinh <b>thuế quan biên ải &amp; giấy phép 35 tiền/ngày</b>.</li>
          <li>Mức phí và đối thủ luôn được dự báo trước trong hộp <b>Kết thúc ngày</b> và ghi rõ trong báo cáo ngày. Game không có hệ thống đơn hàng ràng buộc hay khoản vay.</li>
        </ul>
        <h3>Biểu đồ &amp; lịch sử giá</h3>
        <ul class="bullet-list">
          <li>Giá bán lẻ 7 mặt hàng nông sản tại 7 khu vực được chụp lại mỗi ngày (lưu tối đa 12 ngày). Thẻ khu vực tại <b>Chợ bán</b> và thẻ thương hội tại <b>Thương hội</b> hiển thị sparkline SVG diễn biến giá.</li>
          <li>Báo cáo ngày có <b>biểu đồ tổng tài sản cuối ngày</b> 10 phiên gần nhất và bảng đối chiếu tài sản — tất cả vẽ bằng SVG nội tuyến, không cần mạng.</li>
        </ul>
        <h3>Con số cần nhớ</h3>
        <ul class="bullet-list">
          <li><b>Tiền</b>: 1 mạch = 100 tiền · 1 quan = 10 mạch = 1.000 tiền · 1 vạn = 10 quan. Mọi tính toán bằng tiền nhỏ.</li>
          <li><b>Giá mua</b> = giá cơ sở × mùa vụ × khan hiếm × chất lượng × uy tín người bán × quan hệ (rồi × hệ số hình thức thu mua).</li>
          <li><b>Giá bán</b> = giá cơ sở × cung cầu thị trường × khu vực × mùa vụ × chất lượng × uy tín thương nhân. Thuế khu vực 2%–10%.</li>
          <li><b>Chất lượng món</b> = tươi 25% + kỹ năng bếp 20% + độ chín 15% + độ lửa 10% + đậm vị 10% + công thức 10% + trình bày 5% + vệ sinh 5%.</li>
          <li><b>Hài lòng khách</b> = món 40% + giá 20% + phục vụ 15% + không gian 10% + vệ sinh 10% + thời gian chờ 5% (+ thưởng rượu hợp khẩu vị).</li>
          <li><b>Danh tiếng</b> cộng theo từng khách: làm tròn((hài lòng − 50)/4), giới hạn +8/−6 mỗi ngày. Khách hài lòng ≥ 70 &amp; yêu thích ≥ 70 dễ thành khách quen.</li>
          <li><b>Rượu</b>: điểm rượu = 100 − |độ mạnh − khẩu vị khách| × 2. Khách càng lệch khẩu vị càng ít hài lòng.</li>
          <li><b>Tài sản</b> = tiền mặt + tồn kho theo giá vốn + hàng đang đi + hàng thương nhân đang giao + tiền cọc + rượu đang ủ/thành phẩm + cọc khế ước chi nhánh đang giữ. Lợi nhuận ròng trong ngày luôn bằng chênh lệch tài sản.</li>
          <li><b>Chi nhánh</b>: lãi vận hành đêm = doanh thu bán món − (thuê + lương + nguyên liệu mua tại chỗ + phục vụ + chia lãi); chưa trừ giá vốn nguyên liệu lấy từ kho chung. Phí nhượng quyền = phí cơ sở × (0,7 + danh tiếng/100 × 0,6).</li>
        </ul>
        <h3>Mẹo chưởng quầy</h3>
        <ul class="bullet-list">
          <li>Mùa thu lương thực rẻ, mùa đông rau thịt đắt — tích trữ đúng mùa, bán đúng lúc.</li>
          <li>Xe ngựa nhanh nhưng chở ít; thuyền chở nhiều nhưng chậm và có phí bến. Bảo vệ giúp giảm nguy cơ mất hàng ở tuyến rủi ro cao.</li>
          <li>Hợp đồng dài hạn cần uy tín thương nhân ≥ 55; cẩn thận kẻo vỡ nợ khi tiền mặt không đủ trả từng đợt.</li>
          <li>Tuyến Hồ: giữ sẵn Trà, Tơ lụa, Gốm sứ để đổi hàng khi đoàn tới; xem kỹ thương hội nào trả giá cao trước khi bán và nhớ giá thương hội còn phụ thuộc phẩm chất lô hàng.</li>
          <li>Chi nhánh thuê/chia dùng chung thực đơn và kho với quán chính: giữ thực đơn đủ chuẩn và tồn nguyên liệu trước khi chốt sổ để tránh chi nhánh phải mua tại chỗ đắt hơn hoặc dính lỗi vi phạm. Nhượng quyền nhẹ vốn, phù hợp khi muốn mở rộng mà không kham nổi thuê/lương.</li>
          <li>Mọi thao tác được tự động lưu vào ô lưu đang chọn. Dùng <b>Đổi ô lưu</b> ở menu trái để quản lý 3 ô, xuất/nhập JSON hoặc bắt đầu ván khác trong ô hiện tại.</li>
        </ul>
      </div>
      <div class="modal-actions center"><button class="btn ghost" data-action="ask-new-game">Ván mới trong ô hiện tại</button><button class="btn primary" data-action="close-modal">Đóng cẩm nang</button></div>`);
  };
  App.actions['ask-new-game'] = function () {
    if (!App.state) return;
    const n = App.ui.slot;
    const slotTxt = n ? 'ô lưu ' + n : 'bản lưu hiện tại';
    App.openModal(`<div class="modal-head center"><h2>Bắt đầu ván mới?</h2><p class="hint">Ván hiện tại (ngày ${App.state.day}, tài sản ${money(S.assets(App.state))}) trong <strong>${slotTxt}</strong> sẽ bị xóa và không thể khôi phục. Các ô lưu khác được giữ nguyên. Bạn sẽ quay lại màn hình chọn một trong ba con đường cho ${slotTxt}.</p></div><div class="modal-actions center"><button class="btn ghost" data-action="close-modal">Giữ lại</button><button class="btn primary" data-action="confirm-new-game">Xóa ${slotTxt} &amp; chọn con đường mới</button></div>`);
  };
  App.actions['confirm-new-game'] = function () { App.newGame(); };
})();
