/* Giao diện khối thương mại: Tổng quan, Thu mua, Kho bãi, Vận chuyển, Chợ bán. */
(function () {
  'use strict';
  const App = window.App, E = App.E, S = App.S, DATA = App.DATA, F = App.F;
  const { esc, money, moneyShort, qty, signedMoney, pct, clsSign, bar, barTone, chip, hanBadge, repName } = App.H;

  /* ============================================================
     TỔNG QUAN
  ============================================================ */
  function mapSvg(state) {
    const home = F.region(state.homeRegion);
    const routes = DATA.regions.filter(r => r.id !== home.id).map(r =>
      `<line x1="${home.x}" y1="${home.y}" x2="${r.x}" y2="${r.y}" class="map-route"/>`).join('');
    const nodes = DATA.regions.map(r => {
      const isHome = r.id === home.id;
      const priceMod = Math.round((r.priceFactor - 1) * 100);
      return `<g class="map-node ${isHome ? 'home' : ''}" data-action="goto-market-region" data-region="${r.id}" transform="translate(${r.x} ${r.y})" tabindex="0" role="button" aria-label="${esc(r.name)}">
        <circle r="${isHome ? 5 : 3.6}" fill="${r.color}" class="map-dot"/>
        <text class="map-han" y="1.25" text-anchor="middle">${r.han}</text>
        <text class="map-label" y="${isHome ? 11.5 : 8.6}" text-anchor="middle">${esc(r.name)}${isHome ? ' ★' : ''}</text>
        <title>${esc(r.name)} — giá ×${r.priceFactor}, thuế ${pct(r.taxRate, 0)}, ${r.days} ngày đường</title>
      </g>`;
    }).join('');
    return `<svg class="trade-map" viewBox="-10 -6 122 106" role="img" aria-label="Bản đồ thương lộ">
      <defs>
        <radialGradient id="mapGlow" cx="50%" cy="45%" r="60%"><stop offset="0%" stop-color="#fbf1dc"/><stop offset="100%" stop-color="#e9d7b4"/></radialGradient>
        <pattern id="mapGrid" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M10 0H0V10" fill="none" stroke="rgba(120,90,50,.12)" stroke-width=".35"/></pattern>
      </defs>
      <rect x="-10" y="-6" width="122" height="106" fill="url(#mapGlow)"/>
      <rect x="-10" y="-6" width="122" height="106" fill="url(#mapGrid)"/>
      <path d="M-6 24 C 18 16, 30 30, 46 24 S 78 12, 104 26" class="map-river"/>
      <path d="M12 -4 C 22 22, 20 52, 36 84 S 68 98, 82 104" class="map-river thin"/>
      ${routes}${nodes}
    </svg>`;
  }

  App.views.overview = function () {
    const st = App.state;
    const season = F.getSeason(st.day);
    const menu = F.menuSummary(st);
    const est = F.estimateGuests(st, menu);
    const assetsVal = S.assets(st);
    const stats = F.inventoryStats;
    const invRows = DATA.commodityOrder.map(id => ({ id, c: F.commodity(id), s: stats(st, id) })).filter(x => x.s.qty > 0.004);
    const last = st.restaurant.lastDayStats;
    const regs = st.customers || [];
    const log = st.log.slice(0, 7);
    const isTav = App.allowed('restaurant');
    const deliveries = st.deliveries || [];
    const availOffers = st.offers.filter(o => o.quantity > 0);
    const deliveryVal = deliveries.reduce((s, d) => s + d.totalCost, 0);

    // Gợi ý hôm nay
    const tips = [];
    if (isTav) {
      if (!menu.enabled.length) tips.push({ type: 'bad', text: 'Thực đơn đang trống — hãy bật vài món ở mục Tửu lầu để đón khách.' });
      const soldOutDishes = menu.enabled.filter(it => it.maxServings < 1);
      if (soldOutDishes.length) tips.push({ type: 'warn', text: 'Hết nguyên liệu cho: ' + soldOutDishes.map(it => it.dish.name).join(', ') + '. Khách sẽ bỏ về nếu không bổ sung.' });
      const lowDishes = menu.enabled.filter(it => it.maxServings >= 1 && it.maxServings < est.guests);
      if (lowDishes.length) tips.push({ type: 'warn', text: 'Nguyên liệu chỉ đủ phục vụ ' + Math.max(...lowDishes.map(it => it.maxServings)) + ' khách so với dự kiến ' + est.guests + '. Nên nhập thêm.' });
      if (st.restaurant.level === 1 && st.restaurant.reputation >= 30) tips.push({ type: 'good', text: 'Danh tiếng đã đủ để nâng cấp Tửu lầu lên cấp 2 (650 tiền) — mở thêm món và bàn.' });
      if (st.restaurant.cleanliness < 45) tips.push({ type: 'bad', text: 'Tửu lầu khá bẩn (' + Math.round(st.restaurant.cleanliness) + '/100) — nên dọn dẹp kẻo khách chê.' });
      if (st.cash < 150) tips.push({ type: 'warn', text: 'Tiền mặt còn mỏng (' + money(st.cash) + '). Tránh cam kết giao hàng trả sau nếu chưa chắc dòng tiền.' });
      if (deliveries.length) {
        const d = deliveries.slice().sort((a, b) => a.arriveDay - b.arriveDay)[0];
        const dc = F.commodity(d.commodityId);
        tips.push({ type: 'info', text: deliveries.length + ' đơn thương nhân đang giao nguyên liệu; sớm nhất ' + qty(d.qty) + ' ' + dc.unit + ' ' + dc.name.toLowerCase() + ' về kho sáng ngày ' + d.arriveDay + '. Hàng về rồi mới nấu được.' });
      }
      if (st.phase === 'morning') tips.push({ type: 'info', text: 'Phiên chợ sáng đang họp — mua nguyên liệu ngay, thương nhân giao về kho sau 1–2 ngày.' });
      const bsum = F.branchSummary(st);
      if (bsum.activeCount > 0) {
        const bf = F.branchNightForecast(st);
        if (bf.failing.length) tips.push({ type: 'warn', text: bf.failing.length + ' chi nhánh chưa đạt chuẩn (' + bf.failing.map(x => x.name.replace('Chi nhánh ', '') + ' — ' + x.typeName).join('; ') + '). Đêm nay các chi nhánh này không mở cửa/không nhận phí và ghi thêm 1 lỗi vi phạm — sửa thực đơn & điểm món trước khi chốt sổ.' });
        else tips.push({ type: 'info', text: 'Đang có ' + bsum.activeCount + '/' + bsum.maxActive + ' chi nhánh theo khế ước — dự phóng đêm nay: doanh thu ' + money(bf.expectedRevenue) + ', lãi trước giá vốn kho ' + signedMoney(bf.expectedNet) + '. Xem chi tiết ở Tửu lầu → Chi nhánh.' });
      } else if (bsum.maxActive > 0) {
        let avail = null;
        for (const site of DATA.branches.sites) {
          for (const type of DATA.branches.types) {
            if (F.branchEligibility(st, site.id, type.id).ok) { avail = { site, type }; break; }
          }
          if (avail) break;
        }
        if (avail) tips.push({ type: 'good', text: 'Đủ điều kiện ký khế ước chi nhánh: ' + avail.type.name.toLowerCase() + ' tại ' + avail.site.name + ' — mở Tửu lầu → Chi nhánh để xem đủ điều khoản và dự phóng trước khi ký.' });
        else tips.push({ type: 'info', text: 'Tửu lầu đã đủ cấp mở chi nhánh — kiểm tra danh tiếng, thực đơn đạt chuẩn và tiền cọc ở Tửu lầu → Chi nhánh.' });
      }
      if (!tips.length) tips.push({ type: 'info', text: 'Kiểm tra thực đơn, giá bán và nguyên liệu trước giờ mở quán. Chợ chỉ họp buổi sáng và giao hàng sau 1–2 ngày.' });
    } else {
      if (deliveries.length) {
        const d = deliveries.slice().sort((a, b) => a.arriveDay - b.arriveDay)[0];
        const dc = F.commodity(d.commodityId);
        tips.push({ type: 'info', text: deliveries.length + ' đơn thương nhân đang giao hàng (' + money(deliveryVal) + '); sớm nhất ' + qty(d.qty) + ' ' + dc.unit + ' ' + dc.name.toLowerCase() + ' về kho sáng ngày ' + d.arriveDay + '.' });
      }
      if (st.cash < 150) tips.push({ type: 'warn', text: 'Tiền mặt còn mỏng (' + money(st.cash) + '). Tránh cam kết giao hàng trả sau nếu chưa chắc dòng tiền.' });
      if (!availOffers.length) tips.push({ type: 'info', text: 'Hôm nay chợ đã hết quầy hàng phù hợp — sang ngày mai đoàn thương lái mới lại về.' });
      if (st.phase === 'morning') tips.push({ type: 'info', text: 'Phiên chợ sáng đang họp. Mua hàng xong thương nhân giao về kho sau 1–2 ngày; hàng về mới bán/vận chuyển được.' });
      else tips.push({ type: 'info', text: 'Chợ đã tan phiên sáng — giờ kiểm kê, lập đơn vận chuyển hoặc bán hàng tồn.' });
      if (!tips.length) tips.push({ type: 'info', text: 'Kiểm tra Chợ bán để so giá từng khu vực trước khi lập đơn — Kinh đô thu giá cao nhưng đường xa, thuế nặng.' });
    }
    if (st.shipments.length) {
      const s = st.shipments[0];
      tips.push({ type: 'info', text: 'Đơn ' + qty(s.qty) + ' ' + F.commodity(s.commodityId).unit + ' ' + F.commodity(s.commodityId).name.toLowerCase() + ' sẽ đến ' + F.region(s.regionId).name + ' cuối ngày ' + s.arriveDay + ' (còn ' + s.daysLeft + ' ngày).' });
    }

    const kpis = isTav ? [
      { label: 'Tiền mặt', value: money(st.cash), sub: 'Khả dụng để chi tiêu', cls: st.cash < 0 ? 'bad' : '' },
      { label: 'Tổng tài sản', value: moneyShort(assetsVal), sub: 'Tiền + hàng tồn + hàng đang đi + cọc', cls: '' },
      { label: 'Danh tiếng tửu lầu', value: Math.round(st.restaurant.reputation) + '<small>/100</small>', sub: 'Cấp ' + st.restaurant.level + ' · ' + F.restaurantLevel(st).name },
      { label: 'Uy tín thương nhân', value: Math.round(st.reputation.merchant) + '<small>/100</small>', sub: 'Ảnh hưởng giá mua & hợp đồng' },
      { label: 'Khách dự kiến hôm nay', value: est.guests + '<small> khách</small>', sub: 'Sức chứa ' + est.seats + ' chỗ · ' + regs.length + ' khách quen' },
    ] : [
      { label: 'Tiền mặt', value: money(st.cash), sub: 'Khả dụng để chi tiêu', cls: st.cash < 0 ? 'bad' : '' },
      { label: 'Tổng tài sản', value: moneyShort(assetsVal), sub: 'Tiền + hàng tồn + hàng đang đi + cọc', cls: '' },
      { label: 'Uy tín thương nhân', value: Math.round(st.reputation.merchant) + '<small>/100</small>', sub: 'Ảnh hưởng giá mua & hợp đồng' },
      { label: 'Thương nhân đang giao', value: deliveries.length + '<small> đơn</small>', sub: money(deliveryVal) + ' giá trị hàng', cls: deliveries.length ? 'good' : '' },
      { label: 'Quầy hàng sáng nay', value: availOffers.length + '<small> chào hàng</small>', sub: st.phase === 'morning' ? 'Chợ đang họp phiên sáng' : 'Chợ đã tan phiên sáng' },
    ];

    return `
    <section class="hero">
      <div class="hero-copy">
        <div class="eyebrow">${season.han} · ${esc(season.name).toUpperCase()} · NĂM THỨ ${F.getYear(st.day)}</div>
        <h2>Chào chưởng quầy, hôm nay buôn gì?</h2>
        <p class="hero-poem">${esc(season.poem)}</p>
        ${st.todayEvent ? `<div class="event-banner"><span class="event-han">${esc(st.todayEvent.han || '事')}</span><div><strong>${esc(st.todayEvent.name)}</strong><p>${esc(st.todayEvent.desc)}</p></div></div>` : `<p class="hero-quiet">Hôm nay trời yên biển lặng, không có sự kiện bất thường.</p>`}
        <div class="hero-tips">
          ${tips.map(t => `<div class="tip ${t.type}"><span class="tip-dot"></span><span>${esc(t.text)}</span></div>`).join('')}
        </div>
      </div>
      <div class="hero-map card">
        <div class="map-head"><strong>Thương lộ bảy xứ</strong><span>Nhấn vào một khu vực để xem giá</span></div>
        ${mapSvg(st)}
      </div>
    </section>

    <section class="kpi-grid">
      ${kpis.map(k => `<div class="card kpi ${k.cls}"><span class="kpi-label">${k.label}</span><span class="kpi-value">${k.value}</span><span class="kpi-sub">${esc(k.sub)}</span></div>`).join('')}
    </section>

    ${App.meta.pressureNoteFor(st)}

    <div class="grid-2">
      ${isTav ? `<section class="card">
        <div class="card-head"><h3><span class="head-han">樓</span> Tửu lầu hôm nay</h3><button class="btn ghost small" data-action="goto-tab" data-tab="restaurant">Mở tửu lầu →</button></div>
        <div class="mini-stats">
          <div><span>Thực đơn</span><strong>${menu.enabled.length} món</strong></div>
          <div><span>Chất lượng TB</span><strong>${menu.enabled.length ? menu.avgScore.toFixed(1) : '—'}</strong></div>
          <div><span>Giá TB/món</span><strong>${menu.enabled.length ? money(Math.round(menu.avgPrice)) : '—'}</strong></div>
          <div><span>Sạch sẽ</span><strong>${Math.round(st.restaurant.cleanliness)}/100</strong></div>
        </div>
        <div class="estimate-box">
          <div class="est-row"><span>Khách tiềm năng</span><strong>${est.guests} / ${est.seats} chỗ</strong></div>
          ${bar(est.guests, Math.max(1, est.seats), 'gold')}
          <p class="hint">Dân số × hệ số khu vực × thời điểm (${est.base}) × danh tiếng ${est.repF} × chất lượng ${est.qualityF} × giá ${est.priceF} × truyền miệng ${est.wordF}.</p>
        </div>
        ${last ? `<div class="last-night">
          <h4>Đêm qua</h4>
          <div class="mini-stats">
            <div><span>Khách</span><strong>${last.guestsTotal}</strong></div>
            <div><span>Món bán</span><strong>${last.dishServings}</strong></div>
            <div><span>Hài lòng TB</span><strong>${last.avgSat}</strong></div>
            <div><span>Danh tiếng</span><strong class="${clsSign(last.repDelta)}">${last.repDelta >= 0 ? '+' : ''}${last.repDelta}</strong></div>
          </div>
        </div>` : `<p class="hint">Chưa có kết quả kinh doanh — bấm <strong>Kết thúc ngày</strong> để mở quán đón khách lần đầu.</p>`}
        <div class="chips-row">
          ${menu.enabled.map(it => `<span class="mini-chip">${esc(it.dish.name)} · ${money(it.price)}</span>`).join('') || '<span class="hint">Chưa bật món nào.</span>'}
        </div>
      </section>` : `<section class="card">
        <div class="card-head"><h3><span class="head-han">市</span> Chợ đầu mối hôm nay</h3><button class="btn ghost small" data-action="goto-tab" data-tab="buy">Đi thu mua →</button></div>
        <div class="mini-stats">
          <div><span>Quầy đang bán</span><strong>${availOffers.length} chào hàng</strong></div>
          <div><span>Tổng hàng chào</span><strong>${qty(availOffers.reduce((s, o) => s + o.quantity, 0))}</strong></div>
          <div><span>Đơn đang giao</span><strong>${deliveries.length} đơn</strong></div>
          <div><span>Hàng về sớm nhất</span><strong>${deliveries.length ? 'Ngày ' + Math.min(...deliveries.map(d => d.arriveDay)) : '—'}</strong></div>
        </div>
        ${deliveries.length ? `<div class="delivery-mini-list">${deliveries.slice().sort((a, b) => a.arriveDay - b.arriveDay).slice(0, 4).map(d => {
          const dc = F.commodity(d.commodityId);
          return `<div class="delivery-mini-row">${hanBadge(d.commodityId)}<div class="delivery-mini-info"><strong>${qty(d.qty)} ${esc(dc.unit)} ${esc(dc.name)}</strong><span>${esc(d.sellerName)} · giao sáng ngày ${d.arriveDay}</span></div><span class="delivery-mini-val">${money(d.totalCost)}</span></div>`;
        }).join('')}</div>` : `<p class="hint">Chưa có đơn thương nhân nào đang giao. Mua ở chợ phiên sáng, hàng về kho sau 1–2 ngày mới dùng để bán hay vận chuyển được.</p>`}
        <div class="chips-row">
          ${availOffers.slice(0, 8).map(o => `<span class="mini-chip">${esc(F.commodity(o.commodityId).name)} · ${fmtInt(o.price)} tiền</span>`).join('') || '<span class="hint">Hết hàng chào hôm nay.</span>'}
        </div>
        <p class="hint">Chợ chỉ họp phiên sáng. Hàng thương nhân đang giao vẫn tính vào tổng tài sản cho đến khi về kho.</p>
      </section>`}

      <section class="card">
        <div class="card-head"><h3><span class="head-han">信</span> Uy tín &amp; danh vọng</h3></div>
        <div class="rep-list">
          ${['merchant', 'payment', 'delivery', 'farmers', 'government', 'carriers'].map(k => {
            const v = st.reputation[k];
            return `<div class="rep-row"><span class="rep-name">${repName(k)}</span>${bar(v, 100, barTone(v))}<strong class="rep-val">${Math.round(v)}</strong></div>`;
          }).join('')}
          ${isTav ? `<div class="rep-row highlight"><span class="rep-name">Danh tiếng tửu lầu</span>${bar(st.restaurant.reputation, 100, barTone(st.restaurant.reputation))}<strong class="rep-val">${Math.round(st.restaurant.reputation)}</strong></div>` : ''}
        </div>
        <p class="hint">Uy tín tăng khi trả tiền đúng hạn, giao đủ hàng, giữ chữ tín; giảm khi nợ tiền, giao trễ, hủy hợp đồng, gian lận. Uy tín thương nhân làm giảm giá mua (hệ số 1,10 − uy tín/1000).</p>
        <div class="quick-links">
          ${isTav ? '' : '<button class="btn ghost small" data-action="goto-tab" data-tab="market">Xem chợ bán →</button>'}
          <button class="btn ghost small" data-action="goto-tab" data-tab="warehouse">Sắp xếp kho →</button>
        </div>
      </section>
    </div>

    ${App.meta.goalsCard(st)}

    <div class="grid-2">
      <section class="card">
        <div class="card-head"><h3><span class="head-han">倉</span> Kho bãi</h3><span class="muted">${qty(F.warehouseUsed(st))} / ${st.warehouse.capacity} khối lượng</span></div>
        ${bar(F.warehouseUsed(st), st.warehouse.capacity, F.warehouseUsed(st) / st.warehouse.capacity > 0.85 ? 'bad' : 'jade')}
        ${invRows.length ? `<div class="inv-mini">${invRows.map(x => `<div class="inv-mini-row">${hanBadge(x.id)}<div class="inv-mini-name">${esc(x.c.name)}</div><div class="inv-mini-qty">${qty(x.s.qty)} <small>${esc(x.c.unit)}</small></div><div class="inv-mini-val">${money(x.s.value)}</div></div>`).join('')}</div>` : `<div class="empty-inline">Kho đang trống. <button class="link-btn" data-action="goto-tab" data-tab="buy">Đi thu mua →</button></div>`}
        <div class="quick-links">${isTav ? '<span class="hint">Nguyên liệu mua ở chợ sáng sẽ về kho sau 1–2 ngày.</span>' : '<button class="btn ghost small" data-action="goto-tab" data-tab="transport">Lập đơn vận chuyển →</button>'}</div>
      </section>

      <section class="card">
        <div class="card-head"><h3><span class="head-han">記</span> Sổ ghi chép</h3><span class="muted">${isTav ? `${st.brews.length} mẻ rượu ủ · ${deliveries.length} đơn đang giao` : `${st.shipments.length} đơn đang đi · ${st.pending.length} đơn chờ giao · ${deliveries.length} đơn thương nhân đang giao`}</span></div>
        <ul class="log-list">
          ${log.map(l => `<li class="log-${l.type}"><span class="log-day">Ngày ${l.day}</span><span>${esc(l.text)}</span></li>`).join('') || '<li class="muted">Chưa có ghi chép.</li>'}
        </ul>
      </section>
    </div>`;
  };

  /* ============================================================
     THU MUA
  ============================================================ */
  App.views.buy = function () {
    const st = App.state;
    const filter = App.ui.offerFilter;
    const all = st.offers;
    const list = all.filter(o => filter === 'all' || o.commodityId === filter);
    const filters = ['all'].concat(DATA.commodityOrder.filter(id => id !== 'ruou'));
    const totalAvail = all.reduce((s, o) => s + (o.quantity > 0 ? 1 : 0), 0);
    const morning = App.isMorning();
    const isTav = App.allowed('restaurant');
    const cards = list.map(o => offerCard(o)).join('') || `<div class="card empty-card"><h3>Hôm nay không còn người bán phù hợp</h3><p class="hint">Sang ngày mới sẽ có đoàn thương lái mới mang hàng tới chợ.</p></div>`;
    return `
    <div class="page-head">
      <div><div class="eyebrow">市 · THU MUA</div><h2>Chợ đầu mối Huyện thành</h2><p class="page-sub">Chợ họp phiên sáng. Chọn người bán, mặc cả và chọn hình thức thu mua; thương nhân sẽ giao hàng về kho sau 1–2 ngày (phiên chợ lớn: 1 ngày).</p></div>
      <div class="page-meta"><span class="chip ${morning ? 'good' : 'warn'}">${morning ? 'Sáng — phiên chợ' : 'Chiều — chợ đã tan'}</span><span class="chip good">${totalAvail} chào hàng</span><span class="chip">Tiền mặt: ${money(st.cash)}</span></div>
    </div>
    <div class="market-phase-banner ${morning ? 'morning' : 'afternoon'}">
      <div><strong>${morning ? 'Phiên chợ sáng đang họp' : 'Chợ đã tan phiên sáng'}</strong>
        <span>${morning ? 'Mua hàng &amp; mặc cả chỉ trong phiên sáng. ' + (isTav ? 'Hàng về kho sau 1–2 ngày mới nấu được.' : 'Hàng về kho sau 1–2 ngày mới bán / vận chuyển được.') : 'Sang ngày mai chợ mới họp lại. Trong lúc chờ, hãy kiểm kê kho hoặc sắp xếp đơn hàng.'}</span></div>
      ${morning ? `<button class="btn ghost small" data-action="close-market">Tan chợ</button>` : ''}
    </div>
    <div class="filter-row">
      <button class="filter-chip ${filter === 'all' ? 'active' : ''}" data-action="offer-filter" data-filter="all">Tất cả</button>
      ${filters.filter(f => f !== 'all').map(id => {
        const c = F.commodity(id); const n = all.filter(o => o.commodityId === id && o.quantity > 0).length;
        return `<button class="filter-chip ${filter === id ? 'active' : ''}" data-action="offer-filter" data-filter="${id}">${c.han} ${esc(c.name)}${n ? ` <span>${n}</span>` : ''}</button>`;
      }).join('')}
    </div>
    <div class="offer-grid">${cards}</div>
    <section class="card legend-card">
      <h3>5 hình thức thu mua</h3>
      <div class="mode-legend">
        ${DATA.offers.modes.map(m => `<div><strong>${esc(m.name)} <em>×${m.priceMult}</em></strong><p>${esc(m.desc)}</p></div>`).join('')}
      </div>
    </section>`;
  };

  function offerCard(o) {
    const st = App.state;
    const c = F.commodity(o.commodityId);
    const soldOut = o.quantity <= 0;
    const morning = App.isMorning();
    const locked = !morning;
    const homePrice = F.sellPrice(st, st.homeRegion, o.commodityId, o.quality);
    const spread = homePrice - o.price;
    const typeCls = o.type === 'nong_dan' ? 'jade' : o.type === 'trang_trai' ? 'gold' : 'indigo';
    const relLabel = o.relationship >= 15 ? 'quý mến' : o.relationship <= 0 ? 'dè chừng' : 'bình thường';
    return `<article class="card offer-card ${soldOut ? 'sold-out' : ''}">
      <header class="offer-head">
        <div><h3>${esc(o.name)}</h3><span class="offer-loc">${esc(o.location)}</span></div>
        <div class="offer-tags">${chip(o.typeName, typeCls)}${o.bigMarket ? chip('Phiên chợ lớn', 'gold') : ''}${o.reputation >= 70 ? chip('Uy tín cao', 'good') : o.reputation <= 45 ? chip('Uy tín thấp', 'warn') : ''}</div>
      </header>
      <div class="offer-body">
        ${hanBadge(o.commodityId, 'lg')}
        <div class="offer-comm">
          <strong>${esc(c.name)}</strong>
          <span>Còn <b>${qty(o.quantity)}</b> ${esc(c.unit)}${o.bought ? ` · đã mua ${qty(o.bought)}` : ''}</span>
        </div>
        <div class="offer-price"><span class="price-big">${fmtInt(o.price)}</span><small>tiền/${esc(c.unit)}</small></div>
      </div>
      <div class="offer-meters">
        <div class="meter"><span>Phẩm chất <b>${o.quality}</b></span>${bar(o.quality, 100, barTone(o.quality))}</div>
        <div class="meter"><span>Độ tươi <b>${o.freshness}</b></span>${bar(o.freshness, 100, barTone(o.freshness))}</div>
        <div class="meter"><span>Uy tín người bán <b>${o.reputation}</b></span>${bar(o.reputation, 100, barTone(o.reputation))}</div>
      </div>
      <div class="offer-foot">
        <div class="offer-spread ${spread >= 0 ? 'good-text' : 'bad-text'}">
          Giá chợ Huyện thành: <b>${homePrice}</b> tiền/${esc(c.unit)} · chênh <b>${spread >= 0 ? '+' : ''}${spread}</b>
        </div>
        <div class="offer-delivery">Thương nhân giao về kho sau <b>${o.deliveryDays} ngày</b> (sáng ngày ${st.day + o.deliveryDays})</div>
        <div class="offer-trust">Quan hệ: ${relLabel}${o.canBargain ? ' · chịu trả giá' : ''}${o.canContract ? ' · nhận hợp đồng' : ''}</div>
      </div>
      <footer class="offer-actions">
        <button class="btn primary" data-action="open-buy" data-offer="${o.id}" ${(soldOut || locked) ? 'disabled' : ''}>${soldOut ? 'Đã mua hết' : locked ? 'Chợ đã tan' : 'Mua hàng'}</button>
        <button class="btn ghost" data-action="open-bargain" data-offer="${o.id}" ${(!o.canBargain || o.haggled || soldOut || locked) ? 'disabled' : ''}>${o.haggled ? 'Đã trả giá' : locked ? 'Chợ đã tan' : 'Trả giá'}</button>
      </footer>
    </article>`;
  }
  const fmtInt = (n) => App.F.fmt.int(n);

  App.actions['offer-filter'] = function (el) {
    App.ui.offerFilter = el.dataset.filter;
    App.render();
  };
  App.actions['close-market'] = function () {
    const r = S.opCloseMarket(App.state);
    if (!r.ok) { App.toast(r.error, 'warn'); return; }
    App.commit('Đã tan chợ phiên sáng. Chợ sẽ họp lại vào sáng mai.', 'info');
  };

  /* ----- Modal mua hàng ----- */
  App.actions['open-buy'] = function (el) {
    if (!App.isMorning()) { App.toast('Chợ đã tan — phiên chợ chỉ họp buổi sáng. Chờ sáng mai nhé.', 'warn'); return; }
    const st = App.state, o = st.offers.find(x => x.id === el.dataset.offer);
    if (!o || o.quantity <= 0) return;
    App.ui.modalContext = { type: 'buy', offerId: o.id };
    const defaultQty = Math.min(o.quantity, Math.max(1, Math.min(20, Math.floor(o.quantity / 2))));
    const minForBulk = Math.max(20, Math.ceil(o.quantity * 0.5));
    const modes = DATA.offers.modes.map(m => {
      let lock = '';
      if (m.id === 'contract' && st.reputation.merchant < m.requiresRep) lock = 'Cần uy tín thương nhân ≥ ' + m.requiresRep + ' (hiện ' + Math.round(st.reputation.merchant) + ')';
      return `<label class="mode-card ${lock ? 'locked' : ''}">
        <input type="radio" name="buy-mode" value="${m.id}" ${m.id === 'instant' ? 'checked' : ''} ${lock ? 'disabled' : ''} data-change="purchase-preview">
        <span class="mode-radio"></span>
        <div class="mode-body"><div class="mode-title"><strong>${esc(m.name)}</strong><span class="mode-mult">×${m.priceMult}</span></div><p>${esc(m.desc)}</p>${lock ? `<em class="lock-note">${esc(lock)}</em>` : ''}</div>
      </label>`;
    }).join('');
    const c = F.commodity(o.commodityId);
    App.openModal(`
      <div class="modal-head">
        <div class="eyebrow">市 · THU MUA</div>
        <h2>${esc(o.name)} <span class="modal-type">${esc(o.typeName)} · ${esc(o.location)}</span></h2>
      </div>
      <div class="modal-offer-strip">
        ${hanBadge(o.commodityId)}
        <div><strong>${esc(c.name)}</strong><span>Còn ${qty(o.quantity)} ${esc(c.unit)} · phẩm chất ${o.quality} · tươi ${o.freshness}</span></div>
        <div class="strip-right"><span class="price-big">${fmtInt(o.price)}</span><small>tiền/${esc(c.unit)}</small></div>
      </div>
      <div class="modal-delivery-note">Phiên chợ sáng · Hàng mua ngay / số lượng lớn được thương nhân giao về kho sau <b>${o.deliveryDays} ngày</b> (sáng ngày ${st.day + o.deliveryDays}). Trước lúc đó hàng chưa có trong kho để bán hay nấu.</div>
      <div class="modal-section-title">Hình thức thu mua</div>
      <div class="mode-list">${modes}</div>
      <div class="modal-section-title">Số lượng</div>
      <div class="qty-row">
        <input type="number" id="buy-qty" class="input qty-input" value="${defaultQty}" min="1" max="${o.quantity}" step="1" data-input="purchase-preview" data-change="purchase-preview" aria-label="Số lượng mua">
        <span class="qty-unit">/ ${qty(o.quantity)} ${esc(c.unit)}</span>
        <div class="qty-quick">
          <button class="mini-btn" data-action="buy-qty-frac" data-frac="0.25">25%</button>
          <button class="mini-btn" data-action="buy-qty-frac" data-frac="0.5">50%</button>
          <button class="mini-btn" data-action="buy-qty-frac" data-frac="1">Tối đa</button>
          ${o.quantity >= minForBulk ? `<button class="mini-btn" data-action="buy-qty-set" data-val="${minForBulk}">Mức tối thiểu để giảm giá</button>` : ''}
        </div>
      </div>
      <div id="purchase-quote" class="quote-box"></div>
      <div class="modal-actions">
        <button class="btn ghost" data-action="close-modal">Hủy</button>
        <button class="btn primary" id="confirm-buy-btn" data-action="confirm-buy">Xác nhận thu mua</button>
      </div>`, { type: 'buy', offerId: o.id });
    updatePurchasePreview();
  };

  function getPurchaseForm() {
    const ctx = App.ui.modalContext;
    if (!ctx || ctx.type !== 'buy') return null;
    const offer = App.state.offers.find(x => x.id === ctx.offerId);
    if (!offer) return null;
    const modeEl = document.querySelector('#modal-root input[name="buy-mode"]:checked');
    const qtyEl = document.getElementById('buy-qty');
    const modeId = modeEl ? modeEl.value : 'instant';
    const qty = qtyEl ? Number(qtyEl.value) : 0;
    return { offer, modeId, qty };
  }
  App.inputs['purchase-preview'] = updatePurchasePreview;
  App.changes['purchase-preview'] = updatePurchasePreview;

  function updatePurchasePreview() {
    const form = getPurchaseForm();
    const box = document.getElementById('purchase-quote');
    if (!form || !box) return;
    const st = App.state;
    const q = F.purchaseQuote(st, form.offer, form.modeId, form.qty);
    const btn = document.getElementById('confirm-buy-btn');
    if (!q.ok) {
      box.innerHTML = `<div class="quote-error">${esc(q.error)}</div>`;
      if (btn) btn.disabled = true;
      return;
    }
    const c = F.commodity(form.offer.commodityId);
    const afterCash = st.cash - q.dueNow;
    const cashShort = afterCash < 0;
    const mode = q.mode;
    const arriveLabel = q.installments ? 'Đợt giao đầu tiên về kho' : 'Hàng về kho dự kiến';
    let rows = `
      <div class="q-row"><span>Đơn giá sau ưu đãi</span><strong>${fmtInt(q.unitPrice)} tiền/${esc(c.unit)}</strong></div>
      <div class="q-row"><span>Tổng giá trị đơn hàng</span><strong>${money(q.total)}</strong></div>
      <div class="q-row total"><span>Trả ngay hôm nay</span><strong>${money(q.dueNow)}</strong></div>
      <div class="q-row good-text"><span>${arriveLabel}</span><strong>Sáng ngày ${q.arriveDay} (sau ${q.deliveryDays} ngày)</strong></div>`;
    if (q.dueLater > 0 && !mode.installments) rows += `<div class="q-row"><span>Trả khi nhận hàng (ngày ${st.day + (mode.delayDays || 0)})</span><strong>${money(q.dueLater)}</strong></div>`;
    if (mode.installments) {
      rows += `<div class="schedule">${q.schedule.map((s, i) => `<div class="q-row"><span>Đợt ${i + 1} · ngày ${s.dueDay} · ${qty(s.qty)} ${esc(c.unit)}</span><strong>${money(s.amount)}</strong></div>`).join('')}</div>`;
    }
    if (mode.risk) rows += `<div class="q-row warn-text"><span>Rủi ro mất mùa (mất tiền cọc)</span><strong>${pct(mode.risk, 0)}</strong></div>`;
    if (mode.guaranteed) rows += `<div class="q-row good-text"><span>Giao hàng chắc chắn sau ${mode.delayDays} ngày</span><strong>+${mode.trust} uy tín nông dân</strong></div>`;
    if (mode.trust && mode.id !== 'support') rows += `<div class="q-row good-text"><span>Hoàn thành đợt giao</span><strong>+uy tín</strong></div>`;
    rows += `<div class="q-row"><span>Tiền mặt sau khi trả</span><strong class="${afterCash < 0 ? 'bad-text' : ''}">${money(afterCash)}</strong></div>`;
    rows += `<div class="q-row"><span>Khối lượng hàng</span><strong>${qty(q.weight)}${q.capacityOk ? '' : ' · vượt sức chứa còn trống ' + qty(q.freeWeight)}</strong></div>`;
    let warns = '';
    if (cashShort) warns += `<div class="quote-error">Không đủ tiền mặt để trả ${money(q.dueNow)}.</div>`;
    if (q.weight > q.freeWeight) warns += `<div class="quote-note">Lưu ý: kho hiện chỉ còn ${qty(q.freeWeight)} khối lượng trống (đơn cần ${qty(q.weight)}). Hàng chưa vào kho cho đến sáng ngày ${q.arriveDay}; nếu lúc đó vẫn chưa đủ chỗ, phần tràn sẽ tự động bán tại Huyện thành.</div>`;
    else warns += `<div class="quote-note">Hàng chưa có trong kho cho đến sáng ngày ${q.arriveDay}. Trong lúc chờ vận chuyển, giá trị đơn hàng vẫn được tính vào tổng tài sản.</div>`;
    box.innerHTML = `<div class="quote-title">Dự kiến giao dịch</div>${rows}${warns}`;
    if (btn) btn.disabled = cashShort;
  }

  App.actions['buy-qty-frac'] = function (el) {
    const ctx = App.ui.modalContext; if (!ctx || ctx.type !== 'buy') return;
    const o = App.state.offers.find(x => x.id === ctx.offerId);
    const input = document.getElementById('buy-qty');
    const frac = Number(el.dataset.frac);
    let v = frac >= 1 ? o.quantity : Math.max(1, Math.floor(o.quantity * frac));
    input.value = v;
    updatePurchasePreview();
  };
  App.actions['buy-qty-set'] = function (el) {
    const input = document.getElementById('buy-qty');
    input.value = Number(el.dataset.val);
    updatePurchasePreview();
  };

  App.actions['confirm-buy'] = function () {
    const form = getPurchaseForm();
    if (!form) return;
    const q = F.purchaseQuote(App.state, form.offer, form.modeId, form.qty);
    if (!q.ok) { App.toast(q.error, 'bad'); return; }
    const res = S.opBuyOffer(App.state, form.offer.id, form.modeId, form.qty, Math.random);
    if (!res.ok) {
      App.toast(res.error, 'bad');
      const box = document.getElementById('purchase-quote');
      if (box) box.insertAdjacentHTML('afterbegin', `<div class="quote-error">${esc(res.error)}</div>`);
      return;
    }
    const c = F.commodity(form.offer.commodityId);
    const msg = res.immediate
      ? `Đã mua ${qty(q.qty)} ${c.unit} ${c.name.toLowerCase()}, trả ${money(q.dueNow)}. Thương nhân giao về kho sáng ngày ${q.arriveDay}.`
      : `Đã lập ${q.mode.name.toLowerCase()} ${qty(q.qty)} ${c.unit} ${c.name.toLowerCase()}, trả trước ${money(q.dueNow)}. Hàng về kho từ ngày ${q.arriveDay}.`;
    App.closeModal();
    App.commit(msg, 'good');
  };

  /* ----- Trả giá ----- */
  App.actions['open-bargain'] = function (el) {
    if (!App.isMorning()) { App.toast('Chợ đã tan — không thể mặc cả lúc này. Chờ sáng mai nhé.', 'warn'); return; }
    const o = App.state.offers.find(x => x.id === el.dataset.offer);
    if (!o || !o.canBargain || o.haggled) return;
    App.ui.modalContext = { type: 'bargain', offerId: o.id };
    const c = F.commodity(o.commodityId);
    App.openModal(`
      <div class="modal-head"><div class="eyebrow">市 · MẶC CẢ</div><h2>Trả giá với ${esc(o.name)}</h2></div>
      <div class="modal-offer-strip">${hanBadge(o.commodityId)}<div><strong>${esc(c.name)}</strong><span>Giá chào: <b>${o.price}</b> tiền/${esc(c.unit)} · quan hệ ${o.relationship >= 0 ? '+' : ''}${o.relationship} · uy tín ${o.reputation}</span></div></div>
      <div class="bargain-body">
        <label class="field-label" for="bargain-discount">Mức giảm đề nghị: <strong id="bargain-discount-label">6%</strong></label>
        <input type="range" id="bargain-discount" class="range" min="2" max="15" step="1" value="6" data-input="bargain-preview" data-change="bargain-preview">
        <div id="bargain-preview" class="quote-box"></div>
        <p class="hint">Đề nghị càng cao càng dễ bị từ chối. Người bán chỉ cho trả giá một lần mỗi ngày; nếu thất bại, mối quan hệ sẽ sứt mẻ.</p>
      </div>
      <div class="modal-actions"><button class="btn ghost" data-action="close-modal">Thôi</button><button class="btn gold" data-action="confirm-bargain">Thử trả giá</button></div>`, { type: 'bargain', offerId: o.id });
    updateBargainPreview();
  };
  App.inputs['bargain-preview'] = updateBargainPreview;
  App.changes['bargain-preview'] = updateBargainPreview;
  function updateBargainPreview() {
    const ctx = App.ui.modalContext; if (!ctx || ctx.type !== 'bargain') return;
    const o = App.state.offers.find(x => x.id === ctx.offerId); if (!o) return;
    const slider = document.getElementById('bargain-discount'); if (!slider) return;
    const d = Number(slider.value) / 100;
    const lbl = document.getElementById('bargain-discount-label'); if (lbl) lbl.textContent = Math.round(d * 100) + '%';
    const chance = F.bargainChance(App.state, o, d);
    const newPrice = Math.max(1, Math.round(o.price * (1 - d)));
    const box = document.getElementById('bargain-preview'); if (!box) return;
    const tone = chance >= 0.7 ? 'good' : chance >= 0.45 ? 'gold' : 'bad';
    box.innerHTML = `<div class="quote-title">Dự kiến</div>
      <div class="q-row"><span>Giá mới nếu thành công</span><strong>${newPrice} tiền/${esc(F.commodity(o.commodityId).unit)} <span class="muted">(giảm ${o.price - newPrice})</span></strong></div>
      <div class="q-row"><span>Khả năng được đồng ý</span><strong><span class="chip ${tone}">${Math.round(chance * 100)}%</span></strong></div>
      <div class="prob-bar"><span style="width:${Math.round(chance * 100)}%"></span></div>`;
  }
  App.actions['confirm-bargain'] = function () {
    const ctx = App.ui.modalContext; if (!ctx || ctx.type !== 'bargain') return;
    const slider = document.getElementById('bargain-discount'); if (!slider) return;
    const d = Number(slider.value) / 100;
    const o = App.state.offers.find(x => x.id === ctx.offerId);
    const res = S.opBargain(App.state, ctx.offerId, d, Math.random);
    if (!res.ok) { App.toast(res.error, 'bad'); return; }
    App.save();
    if (res.success) {
      App.openModal(`<div class="result-icon good">成</div><div class="modal-head center"><h2>Mặc cả thành công!</h2><p class="hint">${esc(o.name)} đồng ý giảm ${Math.round(d * 100)}%, giá còn <b>${res.price} tiền/${esc(F.commodity(o.commodityId).unit)}</b>.</p></div><div class="modal-actions center"><button class="btn primary" data-action="close-modal-render">Xem lại chào hàng</button></div>`, null);
    } else {
      App.openModal(`<div class="result-icon bad">否</div><div class="modal-head center"><h2>Bị từ chối</h2><p class="hint">${esc(o.name)} không chịu bớt ${Math.round(d * 100)}% — mối quan hệ giảm nhẹ. Ngày mai có thể thương lượng lại với người khác.</p></div><div class="modal-actions center"><button class="btn primary" data-action="close-modal-render">Đã rõ</button></div>`, null);
    }
  };
  App.actions['close-modal-render'] = function () { App.closeModal(); App.render(); };

  /* ============================================================
     KHO BÃI
  ============================================================ */
  App.views.warehouse = function () {
    const st = App.state, w = st.warehouse, W = DATA.warehouse;
    const used = F.warehouseUsed(st), cap = w.capacity;
    const fee = F.warehouseDailyFee(st);
    const cond = w.condition;
    const deliveries = (st.deliveries || []).slice().sort((a, b) => a.arriveDay - b.arriveDay);
    const deliveryValue = deliveries.reduce((s, d) => s + d.totalCost, 0);
    const rows = DATA.commodityOrder.map(id => ({ id, c: F.commodity(id), s: F.inventoryStats(st, id) })).filter(x => x.s.qty > 0.004);
    const spoilTotalEst = rows.reduce((sum, x) => sum + x.s.qty * F.dailySpoilageRate(st, x.id) * (x.s.avgCost || 0), 0);
    const nextUpgrade = cap + W.upgradeAmount <= W.maxCapacity;
    return `
    <div class="page-head">
      <div><div class="eyebrow">倉 · KHO BÃI</div><h2>${esc(W.name)}</h2><p class="page-sub">Hàng trong kho hao hụt mỗi ngày tùy loại, điều kiện bảo quản và thời gian lưu. Hàng bán/đưa lên đơn sẽ lấy theo lô cũ trước (FIFO).</p></div>
      <div class="page-meta"><span class="chip ${used / cap > 0.85 ? 'bad' : 'good'}">Đã dùng ${qty(used)} / ${cap}</span><span class="chip">Phí kho ${money(fee)}/ngày</span></div>
    </div>
    <div class="grid-2">
      <section class="card">
        <div class="card-head"><h3>Sức chứa &amp; tình trạng</h3><span class="muted">Còn trống ${qty(cap - used)} khối lượng</span></div>
        ${bar(used, cap, used / cap > 0.85 ? 'bad' : 'jade')}
        <div class="meter-grid">
          <div class="meter"><span>Điều kiện bảo quản <b>${Math.round(cond)}/100</b></span>${bar(cond, 100, barTone(cond))}<small>Hệ số hao hụt ×${(1 + (100 - cond) / 100 * 0.8).toFixed(2)}</small></div>
          <div class="meter"><span>An ninh kho <b>${Math.round(w.security)}/100</b></span>${bar(w.security, 100, barTone(w.security))}<small>Giảm nguy cơ mất mát, cháy kho</small></div>
        </div>
        <div class="kpi-row">
          <div><span>Phí thuê cơ bản</span><strong>${money(W.baseDailyFee)}/ngày</strong></div>
          <div><span>Phụ phí sức chứa</span><strong>${money(fee - W.baseDailyFee)}/ngày</strong></div>
          <div><span>Hao hụt ước tính/ngày</span><strong class="bad-text">${money(Math.round(spoilTotalEst))}</strong></div>
        </div>
      </section>
      <section class="card">
        <div class="card-head"><h3>Nâng cấp &amp; tu sửa</h3></div>
        <div class="upgrade-row">
          <div><strong>Mở rộng kho <span class="muted">+${W.upgradeAmount} khối lượng</span></strong><p class="hint">Sức chứa tối đa ${W.maxCapacity}. Phí thuê tăng 8 tiền cho mỗi 200 khối lượng thêm.</p></div>
          <button class="btn gold" data-action="upgrade-warehouse" ${(!nextUpgrade || st.cash < W.upgradeCost) ? 'disabled' : ''}>${nextUpgrade ? money(W.upgradeCost) : 'Tối đa'}</button>
        </div>
        <div class="upgrade-row">
          <div><strong>Tu sửa &amp; gia cố <span class="muted">+${W.maintainCondition} bảo quản, +${W.maintainSecurity} an ninh</span></strong><p class="hint">Giữ kho khô ráo, giảm hao hụt hằng ngày.</p></div>
          <button class="btn ghost" data-action="maintain-warehouse" ${st.cash < W.maintainCost ? 'disabled' : ''}>${money(W.maintainCost)}</button>
        </div>
        <p class="hint">Phí kho được trừ vào cuối mỗi ngày. Hàng để lâu sẽ giảm độ tươi và hao hụt theo tỷ lệ từng loại.</p>
      </section>
    </div>
    <section class="card table-card">
      <div class="card-head"><h3>Hàng tồn kho</h3><span class="muted">${rows.length} loại hàng</span></div>
      ${rows.length ? `<div class="table-wrap"><table class="data-table">
        <thead><tr><th>Hàng hóa</th><th class="num">Số lượng</th><th class="num">Giá vốn TB</th><th class="num">Giá trị</th><th>Phẩm chất</th><th>Độ tươi</th><th class="num">Hao hụt/ngày</th><th></th></tr></thead>
        <tbody>
        ${rows.map(x => {
          const spoilQty = x.s.qty * F.dailySpoilageRate(st, x.id);
          return `<tr>
            <td><div class="cell-comm">${hanBadge(x.id)}<div><strong>${esc(x.c.name)}</strong><small>${x.s.lots} lô · HSD ~${x.c.shelfLife} ngày · nặng ×${x.c.weight}</small></div></div></td>
            <td class="num"><b>${qty(x.s.qty)}</b> <small>${esc(x.c.unit)}</small></td>
            <td class="num">${Math.round(x.s.avgCost)} tiền</td>
            <td class="num">${money(x.s.value)}</td>
            <td><div class="cell-meter"><span>${Math.round(x.s.avgQuality)}</span>${bar(x.s.avgQuality, 100, barTone(x.s.avgQuality))}</div></td>
            <td><div class="cell-meter"><span>${Math.round(x.s.avgFreshness)}</span>${bar(x.s.avgFreshness, 100, barTone(x.s.avgFreshness))}</div></td>
            <td class="num bad-text">-${qty(spoilQty)} <small>${esc(x.c.unit)}</small><br><small>~${money(Math.round(spoilQty * x.s.avgCost))}</small></td>
            <td class="num">${App.allowed('market') ? `<button class="btn ghost small" data-action="goto-market-commodity" data-commodity="${x.id}">Bán / Chợ →</button>` : `<span class="muted">Nguyên liệu nấu</span>`}</td>
          </tr>
          <tr class="lot-row"><td colspan="8"><details><summary>Chi tiết ${x.s.lots} lô hàng</summary><div class="lot-list">${(st.inventory[x.id] || []).map(l => `<div class="lot-item"><span>${qty(l.qty)} ${esc(x.c.unit)}</span><span>giá vốn ${money(l.totalCost)}</span><span>PC ${Math.round(l.quality)}</span><span>tươi ${Math.round(l.freshness)}</span><span>nhập ngày ${l.boughtDay || '—'}</span></div>`).join('')}</div></details></td></tr>`;
        }).join('')}
        </tbody></table></div>` : `<div class="empty-card"><h3>Kho đang trống</h3><p class="hint">Hãy ra chợ thu mua lương thực để bắt đầu chuyến buôn đầu tiên.</p><button class="btn primary" data-action="goto-tab" data-tab="buy">Đi thu mua</button></div>`}
    </section>
    ${deliveries.length ? `<section class="card table-card">
      <div class="card-head"><h3><span class="head-han">運</span> Hàng thương nhân đang giao</h3><span class="muted">${deliveries.length} đơn · ${money(deliveryValue)} giá trị</span></div>
      <div class="table-wrap"><table class="data-table">
        <thead><tr><th>Ngày đặt</th><th>Hàng hóa</th><th class="num">Số lượng</th><th class="num">Giá trị</th><th>Người bán</th><th>Sáng ngày về kho</th></tr></thead>
        <tbody>${deliveries.map(d => {
          const dc = F.commodity(d.commodityId);
          return `<tr>
            <td>Ngày ${d.orderedDay}</td>
            <td><div class="cell-comm">${hanBadge(d.commodityId)}<div><strong>${esc(dc.name)}</strong><small>${esc(d.sellerName)} · phẩm chất ${d.quality} · tươi ${d.freshness}</small></div></div></td>
            <td class="num"><b>${qty(d.qty)}</b> <small>${esc(dc.unit)}</small></td>
            <td class="num">${money(d.totalCost)}</td>
            <td>${esc(d.sellerName)}</td>
            <td><span class="chip ${d.arriveDay === st.day + 1 ? 'good' : 'gold'}">Ngày ${d.arriveDay}${d.arriveDay === st.day + 1 ? ' · mai về' : ' · còn ' + (d.arriveDay - st.day) + ' ngày'}</span></td>
          </tr>`;
        }).join('')}</tbody>
      </table></div>
      <p class="hint">Thương nhân giao hàng về kho vào buổi sáng ngày đến. Hàng chỉ vào kho, chiếm sức chứa và dùng để bán / nấu sau khi đã về; trong lúc đang giao vẫn được tính vào tổng tài sản. Nếu kho không đủ chỗ khi hàng về, phần tràn sẽ tự động bán tại Huyện thành.</p>
    </section>` : ''}`;
  };
  App.actions['upgrade-warehouse'] = function () { const r = S.opUpgradeWarehouse(App.state); if (!r.ok) return App.toast(r.error, 'bad'); App.commit('Đã mở rộng kho.', 'good'); };
  App.actions['maintain-warehouse'] = function () { const r = S.opMaintainWarehouse(App.state); if (!r.ok) return App.toast(r.error, 'bad'); App.commit('Đã tu sửa kho.', 'good'); };
  App.actions['goto-market-commodity'] = function (el) {
    if (!App.allowed('market')) { App.toast('Chợ bán chỉ mở cho con đường Thương nhân lương thực.', 'warn'); return; }
    App.ui.marketCommodity = el.dataset.commodity; App.ui.localQty = null; App.ui.tab = 'market';
    App.render({ keepScroll: false });
  };

  /* ============================================================
     VẬN CHUYỂN
  ============================================================ */
  function tradeCommoditiesWithStock(st) {
    return DATA.commodityOrder.filter(id => id !== 'ruou' && F.inventoryStats(st, id).qty > 0.004);
  }
  function getTransportForm() {
    const st = App.state;
    const withStock = tradeCommoditiesWithStock(st);
    const saved = App.ui.transport || {};
    let commodityId = saved.commodityId;
    if (!withStock.includes(commodityId)) commodityId = withStock[0] || 'gao';
    const stock = F.inventoryStats(st, commodityId).qty;
    let qtyVal = saved.qty;
    if (qtyVal == null || saved.commodityId !== commodityId) qtyVal = stock > 0 ? Math.max(1, Math.min(Math.floor(stock), 20)) : 0;
    const regionId = saved.regionId && saved.regionId !== st.homeRegion ? saved.regionId : 'kinh_do';
    const vehicleId = saved.vehicleId || 'xe_bo';
    const guards = saved.guards != null ? saved.guards : 0;
    return { commodityId, qty: qtyVal, regionId, vehicleId, guards };
  }
  function readTransportDom() {
    const get = id => document.getElementById(id);
    const cEl = get('tr-commodity'), qEl = get('tr-qty'), rEl = get('tr-region'), vEl = get('tr-vehicle'), gEl = get('tr-guards');
    const prev = App.ui.transport || {};
    App.ui.transport = {
      commodityId: cEl ? cEl.value : prev.commodityId,
      qty: qEl ? Number(qEl.value) : prev.qty,
      regionId: rEl ? rEl.value : prev.regionId,
      vehicleId: vEl ? vEl.value : prev.vehicleId,
      guards: gEl ? Number(gEl.value) : prev.guards,
    };
    return App.ui.transport;
  }
  function transportQuoteHtml() {
    const st = App.state, form = getTransportForm();
    const c = F.commodity(form.commodityId);
    const stock = F.inventoryStats(st, form.commodityId).qty;
    if (stock <= 0.004) return `<div class="quote-box"><div class="quote-error">Không còn hàng này trong kho để gửi.</div></div>`;
    const q = F.transportQuote(st, form);
    if (!q.ok) return `<div class="quote-box"><div class="quote-error">${esc(q.error)}</div></div>`;
    const tone = q.margin >= 20 ? 'good' : q.margin >= 8 ? 'gold' : 'bad';
    const riskTone = q.riskLabel === 'Thấp' ? 'good' : q.riskLabel === 'Trung bình' ? 'gold' : 'bad';
    return `<div class="quote-box">
      <div class="quote-title">Dự toán chuyến hàng <span class="chip ${riskTone}">Rủi ro ${esc(q.riskLabel)}</span></div>
      <div class="quote-grid">
        <div><span>Khối lượng quy đổi</span><strong>${qty(q.weight)}</strong></div>
        <div><span>Sức chứa mỗi ${esc(F.vehicle(form.vehicleId).name.toLowerCase())}</span><strong>${qty(q.effCap)}</strong></div>
        <div><span>Số phương tiện</span><strong>${q.vehicleCount}</strong></div>
        <div><span>Số nhân công</span><strong>${q.workers}</strong></div>
        <div><span>Số ngày đi</span><strong>${q.days} ngày</strong></div>
        <div><span>Phẩm chất lô hàng</span><strong>${q.quality}</strong></div>
      </div>
      <div class="quote-section">Chi phí vận chuyển</div>
      <div class="q-row"><span>Tiền công ${q.workers} người × ${DATA.trade.workerWage} × ${q.days} ngày</span><span>${money(q.wage)}</span></div>
      <div class="q-row"><span>Thuê ${q.vehicleCount} phương tiện × ${money(F.vehicle(form.vehicleId).dailyCost)} × ${q.days} ngày</span><span>${money(q.vehicleCost)}</span></div>
      <div class="q-row"><span>Ăn uống ${q.workers + q.guards} người × ${DATA.trade.foodPerPersonDay} × ${q.days}</span><span>${money(q.food)}</span></div>
      ${q.guardCost ? `<div class="q-row"><span>Bảo vệ ${q.guards} người × ${DATA.trade.guardWage} × ${q.days} ngày</span><span>${money(q.guardCost)}</span></div>` : ''}
      <div class="q-row"><span>Phí đường, cổng thành &amp; giấy phép</span><span>${money(q.roadFee + q.permitFee)}</span></div>
      ${q.portFee ? `<div class="q-row"><span>Phí bến cảng</span><span>${money(q.portFee)}</span></div>` : ''}
      <div class="q-row total"><span>Tổng chi phí vận chuyển</span><strong>-${money(q.totalCost)}</strong></div>
      <div class="quote-section">Hàng hóa &amp; doanh thu dự kiến</div>
      <div class="q-row"><span>Giá vốn hàng (${qty(q.qty)} ${esc(c.unit)} × ${Math.round(F.inventoryStats(st, form.commodityId).avgCost)})</span><span>${money(q.goodsCost)}</span></div>
      <div class="q-row"><span>Hao hụt đường xa (ước tính ${qty(q.spoilageExpected)} ${esc(c.unit)})</span><span class="bad-text">-${money(Math.round(q.spoilageExpected * F.inventoryStats(st, form.commodityId).avgCost))}</span></div>
      <div class="q-row"><span>Nguy cơ mất hàng (${pct(q.theftRisk)} cơ hội, mất TB 20%)</span><span class="bad-text">~${qty(q.theftExpected)} ${esc(c.unit)}</span></div>
      <div class="q-row"><span>Giá bán dự kiến tại ${esc(F.region(form.regionId).name)}</span><span>${q.unitPrice} tiền/${esc(c.unit)}</span></div>
      <div class="q-row"><span>Doanh thu dự kiến (còn ${qty(q.expectedRemaining)} ${esc(c.unit)})</span><span>${money(q.expectedGross)}</span></div>
      <div class="q-row"><span>Thuế bán hàng (${pct(F.region(form.regionId).taxRate, 0)})</span><span class="bad-text">-${money(q.expectedTax)}</span></div>
      <div class="q-row big total"><span>Tổng vốn bỏ ra (hàng + phí)</span><strong>${money(q.goodsCost + q.totalCost)}</strong></div>
      <div class="q-row big ${q.expectedProfit >= 0 ? 'good-text' : 'bad-text'}"><span>Lợi nhuận ròng dự kiến</span><strong>${signedMoney(q.expectedProfit)} <span class="chip ${tone}">${q.margin >= 0 ? '+' : ''}${q.margin.toFixed(1)}%</span></strong></div>
      ${st.cash < q.totalCost ? `<div class="quote-error">Không đủ tiền mặt trả phí vận chuyển (${money(q.totalCost)}).</div>` : ''}
      <button class="btn primary btn-block" data-action="confirm-shipment" ${st.cash < q.totalCost ? 'disabled' : ''}>Lập đơn vận chuyển · ${money(q.totalCost)}</button>
      <p class="hint">Hàng sẽ được bán tự động khi đến nơi (cuối ngày ${st.day + q.days - 1}). Giá bán thực tế theo thị trường ngày đến; hao hụt và trộm cướp có thể cao/thấp hơn dự kiến.</p>
    </div>`;
  }
  App.views.transport = function () {
    const st = App.state;
    const withStock = tradeCommoditiesWithStock(st);
    const form = getTransportForm();
    const c = F.commodity(form.commodityId);
    const stock = F.inventoryStats(st, form.commodityId).qty;
    const routeRegions = DATA.regions.filter(r => r.id !== st.homeRegion);
    const vehicle = F.vehicle(form.vehicleId);
    const active = st.shipments;
    return `
    <div class="page-head">
      <div><div class="eyebrow">運 · VẬN CHUYỂN</div><h2>Lập đơn giao thương</h2><p class="page-sub">Hàng rời kho ngay khi lập đơn và được bán tự động tại điểm đến. Mọi khoản phí, hao hụt và lợi nhuận dự kiến đều hiển thị trước khi bạn xác nhận.</p></div>
      <div class="page-meta"><span class="chip good">${active.length} đơn đang đi</span><span class="chip">Tiền mặt: ${money(st.cash)}</span></div>
    </div>
    <div class="transport-layout">
      <section class="card">
        <div class="card-head"><h3>Thông tin chuyến hàng</h3></div>
        ${withStock.length ? `
        <div class="form-grid">
          <label class="field"><span>Hàng hóa</span>
            <select id="tr-commodity" class="input" data-change="transport-commodity">
              ${withStock.map(id => { const cc = F.commodity(id), s = F.inventoryStats(st, id); return `<option value="${id}" ${id === form.commodityId ? 'selected' : ''}>${cc.han} ${esc(cc.name)} — còn ${qty(s.qty)} ${esc(cc.unit)} (PC ${Math.round(s.avgQuality)})</option>`; }).join('')}
            </select>
          </label>
          <label class="field"><span>Số lượng gửi <small>(tối đa ${qty(stock)} ${esc(c.unit)})</small></span>
            <input type="number" id="tr-qty" class="input" min="0.5" step="0.5" max="${qty(stock)}" value="${form.qty}" data-input="transport-qty" data-change="transport-qty">
          </label>
          <div class="qty-quick full">
            <button class="mini-btn" data-action="transport-frac" data-frac="0.25">25%</button>
            <button class="mini-btn" data-action="transport-frac" data-frac="0.5">50%</button>
            <button class="mini-btn" data-action="transport-frac" data-frac="1">Tất cả</button>
            <span class="muted small">Khối lượng quy đổi = số lượng × hệ số ${c.name.toLowerCase()} (×${c.weight})</span>
          </div>
          <label class="field"><span>Điểm giao hàng</span>
            <select id="tr-region" class="input" data-change="transport-preview">
              ${routeRegions.map(r => `<option value="${r.id}" ${r.id === form.regionId ? 'selected' : ''}>${esc(r.name)} — ${r.days} ngày · giá ×${r.priceFactor} · thuế ${pct(r.taxRate, 0)}</option>`).join('')}
            </select>
          </label>
          <label class="field"><span>Phương tiện</span>
            <select id="tr-vehicle" class="input" data-change="transport-preview">
              ${DATA.vehicles.map(v => `<option value="${v.id}" ${v.id === form.vehicleId ? 'selected' : ''}>${esc(v.name)} — ${v.capacity} khối lượng · ${money(v.dailyCost)}/ngày · tốc độ ×${v.speed}</option>`).join('')}
            </select>
          </label>
          <label class="field"><span>Số người bảo vệ hộ tống <small>(tối đa ${DATA.trade.maxGuards})</small></span>
            <select id="tr-guards" class="input" data-change="transport-preview">
              ${Array.from({ length: DATA.trade.maxGuards + 1 }, (_, g) => `<option value="${g}" ${g === form.guards ? 'selected' : ''}>${g} người${g === 0 ? ' — không thuê' : ` — ${money(g * DATA.trade.guardWage)}/ngày, giảm ${pct(g * DATA.trade.guardEffect, 0)} nguy cơ mất hàng`}</option>`).join('')}
            </select>
          </label>
        </div>
        <p class="hint vehicle-hint">${esc(vehicle.name)}: ${esc(vehicle.blurb)}</p>
        ` : `<div class="empty-card"><h3>Kho chưa có hàng để gửi</h3><p class="hint">Hãy thu mua nông sản ở chợ đầu mối trước, rồi quay lại lập đơn giao thương.</p><button class="btn primary" data-action="goto-tab" data-tab="buy">Đi thu mua</button></div>`}
      </section>
      ${withStock.length ? `<div id="transport-quote">${transportQuoteHtml()}</div>` : ''}
    </div>

    <section class="card">
      <div class="card-head"><h3>Đơn đang trên đường</h3><span class="muted">${active.length} đơn</span></div>
      ${active.length ? `<div class="shipment-grid">${active.map(s => {
        const sc = F.commodity(s.commodityId), sr = F.region(s.regionId), sv = F.vehicle(s.vehicleId);
        const done = s.daysTotal - s.daysLeft, p = s.daysTotal ? done / s.daysTotal * 100 : 0;
        return `<div class="shipment-card">
          <div class="shipment-top">${hanBadge(s.commodityId)}<div><strong>${esc(sc.name)} · ${qty(s.qty)} ${esc(sc.unit)}</strong><span>${esc(sr.name)} · ${s.quote.vehicleCount} ${esc(sv.name.toLowerCase())} · ${s.guards} bảo vệ</span></div><span class="chip gold">Còn ${s.daysLeft} ngày</span></div>
          <div class="ship-progress"><div class="bar"><span style="width:${p}%"></span></div><div class="ship-meta"><span>Rời kho ngày ${s.departDay}</span><span>Bán tại ${esc(sr.name)} cuối ngày ${s.arriveDay}</span></div></div>
          <div class="ship-facts">
            <div><span>Giá vốn</span><strong>${money(s.basisCost)}</strong></div>
            <div><span>Phí vận chuyển</span><strong>${money(s.quote.totalCost)}</strong></div>
            <div><span>Lãi dự kiến</span><strong class="${clsSign(s.quote.expectedProfit)}">${signedMoney(s.quote.expectedProfit)}</strong></div>
            <div><span>Hao hụt dự kiến</span><strong>${qty(s.expectedSpoilage)} ${esc(sc.unit)}</strong></div>
          </div>
        </div>`;
      }).join('')}</div>` : `<p class="hint">Chưa có đơn nào đang đi. Hãy chọn hàng, điểm đến và phương tiện ở trên để lập đơn đầu tiên.</p>`}
    </section>

    <section class="card table-card">
      <div class="card-head"><h3>Sổ đơn đã về</h3><span class="muted">${st.shipmentsHistory.length} chuyến gần nhất</span></div>
      ${st.shipmentsHistory.length ? `<div class="table-wrap"><table class="data-table">
        <thead><tr><th>Ngày về</th><th>Chuyến hàng</th><th class="num">Bán được</th><th class="num">Giá bán</th><th class="num">Doanh thu thuần</th><th class="num">Thuế</th><th class="num">Phí VC</th><th class="num">Hao hụt</th><th class="num">Lãi chuyến</th></tr></thead>
        <tbody>${st.shipmentsHistory.map(h => `<tr>
          <td>Ngày ${h.day}</td>
          <td><div class="cell-comm">${hanBadge(h.commodityId)}<div><strong>${esc(h.commodityName)} → ${esc(h.regionName)}</strong><small>${qty(h.qty)} ${esc(F.commodity(h.commodityId).unit)} · ${h.vehicleCount} xe · ${h.guardCount} bảo vệ${h.theftOccurred ? ' · ⚠ bị cướp ' + qty(h.theftQty) : ''}</small></div></div></td>
          <td class="num">${qty(h.remainingQty)}</td><td class="num">${h.unitPrice}</td><td class="num">${money(h.gross)}</td><td class="num">${money(h.tax)}</td><td class="num">${money(h.transportCost)}</td><td class="num">${money(h.lossCost)}</td>
          <td class="num ${clsSign(h.profit)}"><strong>${signedMoney(h.profit)}</strong></td>
        </tr>`).join('')}</tbody></table></div>` : `<p class="hint">Chưa có chuyến hàng nào hoàn tất. Kết quả từng đơn sẽ được ghi vào sổ này khi hàng về đến chợ.</p>`}
    </section>`;
  };
  App.changes['transport-commodity'] = function (el) {
    const prev = App.ui.transport || {};
    App.ui.transport = { commodityId: el.value, qty: null, regionId: prev.regionId, vehicleId: prev.vehicleId, guards: prev.guards };
    App.render();
  };
  function refreshTransportFromDom() {
    readTransportDom();
    const box = document.getElementById('transport-quote');
    if (box) box.innerHTML = transportQuoteHtml();
    const hint = document.querySelector('.vehicle-hint');
    if (hint) hint.textContent = F.vehicle(App.ui.transport.vehicleId).name + ': ' + F.vehicle(App.ui.transport.vehicleId).blurb;
    const qtyEl = document.getElementById('tr-qty');
    if (qtyEl && App.ui.transport.qty != null && !Number.isNaN(App.ui.transport.qty)) qtyEl.value = App.ui.transport.qty;
  }
  App.inputs['transport-qty'] = function () { refreshTransportFromDom(); };
  App.changes['transport-preview'] = function () { refreshTransportFromDom(); };
  App.changes['transport-qty'] = function () { refreshTransportFromDom(); };
  App.actions['transport-frac'] = function (el) {
    const form = getTransportForm();
    const stock = F.inventoryStats(App.state, form.commodityId).qty;
    const f = Number(el.dataset.frac);
    const v = f >= 1 ? Math.floor(stock * 100) / 100 : Math.max(1, Math.floor(stock * f));
    const qtyEl = document.getElementById('tr-qty'); if (qtyEl) qtyEl.value = v;
    App.ui.transport = Object.assign({}, App.ui.transport || {}, { commodityId: form.commodityId, qty: v, regionId: form.regionId, vehicleId: form.vehicleId, guards: form.guards });
    refreshTransportFromDom();
  };
  App.actions['confirm-shipment'] = function () {
    const form = getTransportForm();
    const res = S.opStartShipment(App.state, form, Math.random);
    if (!res.ok) { App.toast(res.error, 'bad'); return; }
    App.ui.transport = null;
    App.commit(`Đơn ${qty(res.quote.qty)} ${F.commodity(form.commodityId).unit} ${F.commodity(form.commodityId).name.toLowerCase()} đến ${F.region(form.regionId).name} đã lên đường!`, 'good');
  };

  /* ============================================================
     CHỢ BÁN
  ============================================================ */
  App.views.market = function () {
    const st = App.state;
    const morning = App.isMorning();
    const cid = App.ui.marketCommodity || 'gao';
    const c = F.commodity(cid);
    const stats = F.inventoryStats(st, cid);
    const refQ = stats.qty > 0.004 ? stats.avgQuality : 60;
    const rows = DATA.regions.map(r => {
      const price = F.sellPrice(st, r.id, cid, refQ);
      const idx = F.marketIndex(st, r.id, cid) * F.eventPriceMod(st, cid);
      const net = Math.round(price * (1 - r.taxRate));
      const margin = stats.qty > 0.004 ? net - stats.avgCost : null;
      return { r, price, idx, net, margin };
    }).sort((a, b) => b.price - a.price);
    const bestMargin = rows.filter(x => x.r.id !== st.homeRegion && x.margin != null).sort((a, b) => b.margin - a.margin)[0];
    const riskLabel = r => r.risk <= 0.03 ? 'Thấp' : r.risk <= 0.06 ? 'Trung bình' : 'Cao';
    const riskCls = r => r.risk <= 0.03 ? 'good' : r.risk <= 0.06 ? 'gold' : 'bad';
    const trend = idx => idx > 1.015 ? `<span class="trend up">▲ ${pct(idx - 1, 0)}</span>` : idx < 0.985 ? `<span class="trend down">▼ ${pct(1 - idx, 0)}</span>` : `<span class="trend flat">● ổn định</span>`;

    return `
    <div class="page-head">
      <div><div class="eyebrow">價 · CHỢ BÁN</div><h2>Giá bán bảy khu vực</h2><p class="page-sub">Giá bán thực tế = giá cơ sở × hệ số cung cầu × khu vực × mùa vụ × chất lượng × uy tín thương nhân. Bán số lượng lớn tại một nơi sẽ đẩy giá nơi đó giảm nhẹ.</p></div>
      <div class="page-meta"><span class="chip ${morning ? 'good' : 'warn'}">${morning ? 'Sáng — phiên chợ' : 'Chiều — chợ đã tan'}</span><span class="chip">Phẩm chất tính giá: ${Math.round(refQ)}${stats.qty > 0.004 ? ' (TB kho)' : ' (chuẩn)'}</span></div>
    </div>
    <div class="market-phase-banner ${morning ? 'morning' : 'afternoon'}">
      <div><strong>${morning ? 'Phiên chợ sáng đang họp' : 'Chợ đã tan phiên sáng'}</strong>
        <span>${morning ? 'Bán lẻ tại Huyện thành chỉ trong phiên sáng. Muốn bán giá cao các xứ khác hãy lập đơn vận chuyển.' : 'Bán lẻ đóng cửa đến sáng mai. Bảng giá các khu vực vẫn mở để tham khảo.'}</span></div>
      ${morning ? `<button class="btn ghost small" data-action="close-market">Tan chợ</button>` : ''}
    </div>
    <div class="filter-row">
      ${DATA.commodityOrder.filter(id => id !== 'ruou').map(id => {
        const cc = F.commodity(id), s = F.inventoryStats(st, id);
        return `<button class="filter-chip ${cid === id ? 'active' : ''}" data-action="market-commodity" data-commodity="${id}">${cc.han} ${esc(cc.name)}${s.qty > 0.004 ? ` <span>${qty(s.qty)}</span>` : ''}</button>`;
      }).join('')}
    </div>
    <div class="market-grid">
      ${rows.map(x => {
        const isHome = x.r.id === st.homeRegion;
        const isBest = bestMargin && bestMargin.r.id === x.r.id;
        return `<article class="card market-card ${isHome ? 'home' : ''} ${isBest ? 'best' : ''}">
          <header><div class="market-title"><span class="region-dot" style="background:${x.r.color}"></span><div><h3>${esc(x.r.name)} ${isHome ? '<small>· căn cứ</small>' : ''}</h3><span class="muted">${esc(x.r.blurb)}</span></div></div>${isBest ? chip('Lãi tốt nhất', 'good') : isHome ? chip('Tại kho', 'gold') : ''}</header>
          <div class="market-price"><strong>${x.price}</strong><span>tiền/${esc(c.unit)}</span>${trend(x.idx)}</div>
          <div class="market-trend-row"><span class="muted">Giá 12 ngày · ${esc(x.r.name)}</span>${App.meta.priceSparkline(st, x.r.id, cid, { label: 'Diễn biến giá ' + c.name + ' tại ' + x.r.name })}</div>
          <div class="market-meta">
            <div><span>Nhu cầu</span><strong>${esc(x.r.demandLabel)}</strong></div>
            <div><span>Thuế</span><strong>${pct(x.r.taxRate, 0)}</strong></div>
            <div><span>Rủi ro đường</span><strong><span class="chip ${riskCls(x.r)}">${riskLabel(x.r)}</span></strong></div>
            <div><span>Đường đi</span><strong>${isHome ? 'Tại chỗ' : x.r.days + ' ngày'}</strong></div>
          </div>
          <div class="market-net">
            <span>Thu về sau thuế: <b>${x.net} tiền/${esc(c.unit)}</b></span>
            ${x.margin != null ? `<span class="${x.r.id === st.homeRegion ? (x.margin >= 0 ? 'good-text' : 'bad-text') : ''}">Lãi gộp/đơn vị: <b>${x.margin >= 0 ? '+' : ''}${x.margin}</b></span>` : `<span class="muted">Chưa có hàng trong kho</span>`}
          </div>
        </article>`;
      }).join('')}
    </div>

    <section class="grid-2">
      <div class="card">
        <div class="card-head"><h3>Bán ngay tại Huyện thành</h3><span class="muted">Không phí vận chuyển · thuế ${pct(F.region(st.homeRegion).taxRate, 0)}</span></div>
        ${!morning ? `<div class="empty-card"><h3>Chợ đã tan</h3><p class="hint">Bán lẻ tại Huyện thành chỉ diễn ra trong phiên chợ sáng. Sang ngày mai chợ họp lại.</p></div>` : cid === 'ruou' ? `<p class="hint">Rượu chỉ bán tại tửu lầu, không bán ở chợ.</p>` : stats.qty <= 0.004 ? `<div class="empty-card"><h3>Không còn ${esc(c.name.toLowerCase())} trong kho</h3><p class="hint">Hãy thu mua thêm hoặc chọn hàng khác.</p></div>` : `
          <div class="sell-panel">
            <div class="qty-row">
              <input type="number" id="local-qty" class="input qty-input" min="0.1" step="0.5" max="${qty(stats.qty)}" value="${App.ui.localQty != null ? App.ui.localQty : Math.min(stats.qty, 20)}" data-input="local-preview" data-change="local-preview" aria-label="Số lượng bán">
              <span class="qty-unit">/ ${qty(stats.qty)} ${esc(c.unit)}</span>
              <div class="qty-quick">
                <button class="mini-btn" data-action="local-frac" data-frac="0.25">25%</button>
                <button class="mini-btn" data-action="local-frac" data-frac="0.5">50%</button>
                <button class="mini-btn" data-action="local-frac" data-frac="1">Tất cả</button>
              </div>
            </div>
            <div id="local-quote"></div>
          </div>`}
      </div>
      <div class="card info-card">
        <div class="card-head"><h3>Vì sao nên đi xa?</h3></div>
        ${bestMargin ? `<p>Với ${esc(c.name.toLowerCase())} phẩm chất ${Math.round(refQ)}, <strong>${esc(bestMargin.r.name)}</strong> đang cho lãi gộp cao nhất: <strong class="good-text">+${Math.round(bestMargin.margin)} tiền/${esc(c.unit)}</strong> sau thuế (chưa trừ phí vận chuyển).</p>` : `<p class="hint">Mua hàng vào kho để so sánh lãi gộp giữa các khu vực.</p>`}
        <ul class="bullet-list">
          <li>Chênh lệch giá bù đắp phí vận chuyển, hao hụt và rủi ro đường xa.</li>
          <li>Kinh đô giá cao nhất nhưng thuế 10%, đường 3 ngày.</li>
          <li>Làng quê, Thành Nam có giá biến động mạnh hơn — cung cầu thay đổi mỗi ngày.</li>
          <li>Uy tín thương nhân càng cao, giá bán càng nhích lên (hệ số 0,95–1,05).</li>
        </ul>
        <button class="btn gold" data-action="goto-tab" data-tab="transport">Lập đơn vận chuyển →</button>
      </div>
    </section>`;
  };
  App.actions['market-commodity'] = function (el) {
    App.ui.marketCommodity = el.dataset.commodity;
    App.ui.localQty = null;
    App.render();
  };
  function localQuoteHtml() {
    const st = App.state, cid = App.ui.marketCommodity, c = F.commodity(cid);
    const input = document.getElementById('local-qty');
    if (!input) return '';
    const qtyVal = Number(input.value);
    const stats = F.inventoryStats(st, cid);
    if (!(qtyVal > 0)) return `<div class="quote-box"><div class="quote-error">Số lượng phải lớn hơn 0.</div></div>`;
    if (qtyVal > stats.qty + 1e-9) return `<div class="quote-box"><div class="quote-error">Trong kho chỉ còn ${qty(stats.qty)} ${esc(c.unit)}.</div></div>`;
    const preview = S.peekLots(st, cid, qtyVal);
    const quote = F.sellQuote(st, { commodityId: cid, qty: qtyVal, quality: preview.quality, regionId: st.homeRegion });
    const profit = quote.net - preview.cost;
    return `<div class="quote-box">
      <div class="quote-title">Dự kiến bán tại ${esc(F.region(st.homeRegion).name)}</div>
      <div class="q-row"><span>Phẩm chất phần hàng bán</span><span>${Math.round(preview.quality)}/100</span></div>
      <div class="q-row"><span>Đơn giá bán</span><span>${quote.unitPrice} tiền/${esc(c.unit)}</span></div>
      <div class="q-row"><span>Doanh thu gộp</span><strong>${money(quote.gross)}</strong></div>
      <div class="q-row"><span>Thuế bán hàng (${pct(quote.taxRate, 0)})</span><span class="bad-text">-${money(quote.tax)}</span></div>
      <div class="q-row"><span>Thực thu</span><strong>${money(quote.net)}</strong></div>
      <div class="q-row"><span>Giá vốn phần hàng bán</span><span>-${money(preview.cost)}</span></div>
      <div class="q-row total ${profit >= 0 ? 'good-text' : 'bad-text'}"><span>Lãi gộp</span><strong>${signedMoney(profit)}</strong></div>
      <button class="btn primary btn-block" data-action="confirm-local-sell">Bán ngay · thu ${money(quote.net)}</button>
    </div>`;
  }
  function refreshLocalQuote() {
    const input = document.getElementById('local-qty');
    if (input) App.ui.localQty = input.value;
    const box = document.getElementById('local-quote');
    if (box) box.innerHTML = localQuoteHtml();
  }
  App.inputs['local-preview'] = refreshLocalQuote;
  App.changes['local-preview'] = refreshLocalQuote;
  App.actions['local-frac'] = function (el) {
    const st = App.state, cid = App.ui.marketCommodity;
    const stock = F.inventoryStats(st, cid).qty;
    const f = Number(el.dataset.frac);
    const v = f >= 1 ? Math.floor(stock * 100) / 100 : Math.max(0.5, Math.floor(stock * f * 10) / 10);
    const input = document.getElementById('local-qty'); if (input) input.value = v;
    refreshLocalQuote();
  };
  App.actions['confirm-local-sell'] = function () {
    const input = document.getElementById('local-qty');
    if (!input) return;
    const cid = App.ui.marketCommodity;
    const res = S.opLocalSell(App.state, cid, Number(input.value), Math.random);
    if (!res.ok) { App.toast(res.error, 'bad'); return; }
    App.ui.localQty = null;
    App.commit(`Đã bán ${qty(res.qty)} ${F.commodity(cid).unit} ${F.commodity(cid).name.toLowerCase()}: thực thu ${money(res.quote.net)}, lãi gộp ${signedMoney(res.profit)}.`, res.profit >= 0 ? 'good' : 'warn');
  };

  /* Điều hướng chung */
  App.actions['goto-tab'] = function (el) { App.setTab(el.dataset.tab); };
  App.actions['goto-market-region'] = function () { App.setTab('market'); };
  App.afterRender.market = function () { refreshLocalQuote(); };
})();
