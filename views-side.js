/* Giao diện & hành động con đường Thương nhân người Hồ (v2.0): Chợ Hồ, Hàng Đường, Thương hội, Kho, Báo cáo. */
(function () {
  'use strict';
  const App = window.App, S = App.S, DATA = App.DATA, F = App.F;
  const { esc, money, moneyShort, qty, signedMoney, pct, clsSign, bar, barTone, chip, hanBadge, repName } = App.H;

  const HO = DATA.ho || {};
  function isSide(st) { return st && st.path === 'side'; }
  function hoRemaining(o) { return Math.max(0, F.round2(o.quantity)); }
  function guildRemaining(b) { return Math.max(0, F.round2(b.quantity - (b.sold || 0))); }
  function allStockIds(st) {
    const ids = [];
    for (const id in (st.inventory || {})) {
      if (F.inventoryStats(st, id).qty > 0.004 && ids.indexOf(id) === -1) ids.push(id);
    }
    // giữ thứ tự hiển thị: hàng Hồ, hàng Đường, rồi hàng khác
    const order = (DATA.sideCommodities || []).concat(DATA.tangExports || []).concat(DATA.commodityOrder || []);
    ids.sort((a, b) => {
      const ia = order.indexOf(a), ib = order.indexOf(b);
      return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib);
    });
    return ids;
  }
  function tags() {
    return DATA.commodities.reduce((m, c) => { m[c.id] = c; return m; }, {});
  }

  /* ============================================================
     TỔNG QUAN TUYẾN PHỤ
  ============================================================ */
  function sideOverview() {
    const st = App.state;
    const season = F.getSeason(st.day);
    const assetsVal = S.assets(st);
    const rowIds = allStockIds(st);
    const log = st.log.slice(0, 7);
    const deliveries = st.deliveries || [];
    const deliveryVal = deliveries.reduce((s, d) => s + d.totalCost, 0);
    const onHo = F.isHoDay(st.day);
    const nextHo = F.nextHoDay(st.day);
    const hoOffers = st.hoOffers || [];
    const hoAvail = hoOffers.filter(o => hoRemaining(o) > 0.004);
    const buyers = st.guildBuyers || [];
    const activeBuyers = buyers.filter(b => guildRemaining(b) > 0.004);
    const stats = st.stats || {};
    const risk = F.borderRisk(st);
    const pinfo = F.pressureInfo(st);

    const tips = [];
    if (onHo && hoAvail.length) tips.push({ type: 'good', text: 'Hôm nay đoàn Hồ thương đã tới với ' + hoAvail.length + ' chào hàng — mua bằng tiền hoặc đổi trà, tơ lụa, gốm sứ. Hàng về kho sáng mai.' });
    else if (onHo) tips.push({ type: 'info', text: 'Hôm nay đoàn Hồ thương đã tới nhưng không còn chào hàng phù hợp — sang ngày mới đoàn lại về.' });
    else tips.push({ type: 'info', text: 'Đoàn Hồ thương đến mỗi ' + (HO.everyDays || 3) + ' ngày. Hôm nay chưa có đoàn — còn ' + (nextHo - st.day) + ' ngày nữa (sáng ngày ' + nextHo + ').' });
    if (deliveries.length) {
      const d = deliveries.slice().sort((a, b) => a.arriveDay - b.arriveDay)[0];
      const dc = F.commodity(d.commodityId);
      tips.push({ type: 'info', text: deliveries.length + ' đơn đang giao (' + money(deliveryVal) + '); sớm nhất ' + qty(d.qty) + ' ' + dc.unit + ' ' + dc.name.toLowerCase() + ' về kho sáng ngày ' + d.arriveDay + (d.risk > 0 ? ' (rủi ro biên ải ' + Math.round(d.risk * 100) + '%)' : '') + '.' });
    } else tips.push({ type: 'info', text: 'Chưa có đơn nào đang giao. Hàng mua ở Chợ Hồ và quầy hàng Đường về kho sau 1 ngày; hàng về mới bán được cho thương hội.' });
    if (activeBuyers.length) tips.push({ type: 'info', text: activeBuyers.length + ' thương hội đang thu mua ' + activeBuyers.map(b => F.commodity(b.commodityId).name.toLowerCase()).join(', ') + ' — bán sản vật Hồ để thu tiền mặt.' });
    else tips.push({ type: 'info', text: 'Hôm nay chưa có thương hội nào mở thu mua — sang ngày mới các thương hội lại đặt hàng.' });
    tips.push({ type: 'info', text: 'Rủi ro biên ải hiện khoảng ' + Math.round(risk * 100) + '% mỗi đơn hàng Hồ (tối thiểu ' + Math.round((HO.minRisk || 0.03) * 100) + '%). Uy tín Hồ thương càng cao, rủi ro càng giảm và giá chào càng mềm.' });
    if (st.cash < 150) tips.push({ type: 'warn', text: 'Tiền mặt còn mỏng (' + money(st.cash) + ') — cân nhắc đổi hàng Đường thay vì mua bằng tiền.' });

    const kpis = [
      { label: 'Tiền mặt', value: money(st.cash), sub: 'Khả dụng để mua hàng Hồ & hàng Đường', cls: st.cash < 0 ? 'bad' : '' },
      { label: 'Tổng tài sản', value: moneyShort(assetsVal), sub: 'Tiền + hàng tồn + hàng đang giao', cls: '' },
      { label: 'Uy tín Hồ thương', value: Math.round(st.reputation.ho || 0) + '<small>/100</small>', sub: 'Giảm rủi ro biên ải & giá chào', cls: (st.reputation.ho || 0) >= 50 ? 'good' : '' },
      { label: 'Đoàn Hồ thương', value: onHo ? hoAvail.length + '<small> quầy</small>' : 'Còn ' + (nextHo - st.day) + ' ngày', sub: onHo ? 'Đã đến hôm nay' : 'Sáng ngày ' + nextHo + ' đoàn tới' },
      { label: 'Thương hội đang thu mua', value: activeBuyers.length + '<small>/' + buyers.length + ' nơi</small>', sub: 'Hàng Hồ bán được ngay trong ngày' },
    ];

    const hoPreview = hoOffers.slice(0, 3).map(o => {
      const c = F.commodity(o.commodityId);
      return `<li>${hanBadge(o.commodityId)}<span>${esc(c.name)} · <b>${money(o.price)}</b>/${esc(c.unit)}</span><span class="muted">còn ${qty(hoRemaining(o))} ${esc(c.unit)}</span></li>`;
    }).join('');
    const buyerPreview = buyers.map(b => {
      const c = F.commodity(b.commodityId);
      return `<li>${hanBadge(b.commodityId)}<span><b>${esc(b.name)}</b> · ${esc(b.regionName || '')}</span><span class="muted">${esc(c.name)} · còn ${qty(guildRemaining(b))} ${esc(c.unit)}</span></li>`;
    }).join('');

    return `
    <section class="hero side-hero">
      <div class="hero-copy">
        <div class="eyebrow">${season.han} · ${esc(season.name).toUpperCase()} · NĂM THỨ ${F.getYear(st.day)} · TUYẾN HỒ</div>
        <h2>Chào chưởng quầy người Hồ, hôm nay giao thương gì?</h2>
        <p class="hero-poem">${esc(season.poem)}</p>
        ${st.todayEvent ? `<div class="event-banner"><span class="event-han">${esc(st.todayEvent.han || '事')}</span><div><strong>${esc(st.todayEvent.name)}</strong><p>${esc(st.todayEvent.desc)}</p></div></div>` : `<p class="hero-quiet">Biên ải hôm nay yên ắng, không có sự kiện bất thường.</p>`}
        <div class="hero-tips">
          ${tips.map(t => `<div class="tip ${t.type}"><span class="tip-dot"></span><span>${esc(t.text)}</span></div>`).join('')}
        </div>
      </div>
      <div class="hero-map card side-partner-card">
        <div class="map-head"><strong>Đối tác hôm nay</strong><span>Đoàn Hồ thương &amp; thương hội</span></div>
        <div class="side-partner-block">
          <div class="side-partner-title"><span class="head-han">胡</span> ${onHo ? 'Đoàn Hồ thương đã đến' : 'Đoàn Hồ thương chưa tới'}</div>
          ${hoPreview ? `<ul class="side-partner-list">${hoPreview}</ul>` : `<p class="hint">${onHo ? 'Hôm nay không còn quầy hàng Hồ phù hợp.' : 'Đoàn sẽ tới sáng ngày ' + nextHo + '.'}</p>`}
        </div>
        <div class="side-partner-block">
          <div class="side-partner-title"><span class="head-han">會</span> Thương hội đặt mua</div>
          ${buyerPreview ? `<ul class="side-partner-list">${buyerPreview}</ul>` : '<p class="hint">Hôm nay chưa có thương hội nào đặt mua.</p>'}
        </div>
        <div class="chips-row">
          <span class="chip ${onHo ? 'good' : 'gold'}">${onHo ? 'Đoàn Hồ thương: hôm nay' : 'Đoàn đến sau ' + (nextHo - st.day) + ' ngày'}</span>
          <span class="chip">Rủi ro biên ải ~${Math.round(risk * 100)}%</span>
        </div>
      </div>
    </section>

    <section class="kpi-grid">
      ${kpis.map(k => `<div class="card kpi ${k.cls || ''}"><span class="kpi-label">${k.label}</span><span class="kpi-value">${k.value}</span><span class="kpi-sub">${esc(k.sub)}</span></div>`).join('')}
    </section>

    ${App.meta.pressureNoteFor(st)}

    <div class="grid-2">
      <section class="card">
        <div class="card-head"><h3><span class="head-han">胡</span> Chợ Hồ thương</h3><button class="btn ghost small" data-action="goto-tab" data-tab="ho">Mở Chợ Hồ →</button></div>
        <div class="mini-stats">
          <div><span>Đoàn đến</span><strong>${onHo ? 'Hôm nay' : 'Sau ' + (nextHo - st.day) + ' ngày'}</strong></div>
          <div><span>Chào hàng còn lại</span><strong>${hoAvail.length}</strong></div>
          <div><span>Đã mua Hồ</span><strong>${stats.hoBuys || 0} đơn</strong></div>
          <div><span>Đã đổi hàng</span><strong>${stats.hoBarters || 0} đơn</strong></div>
        </div>
        ${hoAvail.length ? `<div class="chips-row">${hoAvail.slice(0, 5).map(o => `<span class="mini-chip">${esc(F.commodity(o.commodityId).name)} · ${money(o.price)}/${esc(F.commodity(o.commodityId).unit)}</span>`).join('')}</div>` : `<p class="hint">${onHo ? 'Hết quầy hàng Hồ hôm nay.' : 'Đoàn Hồ thương nghỉ giữa kỳ — sang ngày ' + nextHo + ' sẽ có hàng mới, đủ sáu mặt hàng phương Tây theo uy tín.'}</p>`}
        <p class="hint">Mua bằng tiền hoặc <b>đổi hàng Đường</b> (trà, tơ lụa, gốm sứ) — đổi hàng không cần tiền mặt nhưng cần đủ hàng trong kho. Mọi đơn đều có thể bị mất một phần do cướp dọc biên ải.</p>
      </section>
      <section class="card">
        <div class="card-head"><h3><span class="head-han">會</span> Thương hội thu mua</h3><button class="btn ghost small" data-action="goto-tab" data-tab="guild">Mở Thương hội →</button></div>
        <div class="mini-stats">
          <div><span>Thương hội hôm nay</span><strong>${buyers.length} nơi</strong></div>
          <div><span>Còn nhận hàng</span><strong>${activeBuyers.length} nơi</strong></div>
          <div><span>Doanh thu ròng</span><strong>${money(stats.guildRevenue || 0)}</strong></div>
          <div><span>Uy tín Hồ thương</span><strong>${Math.round(st.reputation.ho || 0)}/100</strong></div>
        </div>
        <div class="rep-list compact">
          <div class="rep-row"><span class="rep-name">${repName('ho')}</span>${bar(st.reputation.ho || 0, 100, barTone(st.reputation.ho || 0))}<strong class="rep-val">${Math.round(st.reputation.ho || 0)}</strong></div>
        </div>
        <p class="hint">Bán sản vật Hồ cho thương hội tại các thành: giá theo thương hội, thuế tại nơi nhận và phẩm chất hàng (FIFO). Thương hội chỉ mua đúng mặt hàng đang đặt.</p>
      </section>
    </div>

    ${App.meta.goalsCard(st)}

    <div class="grid-2">
      <section class="card">
        <div class="card-head"><h3><span class="head-han">倉</span> Kho hàng</h3><span class="muted">${qty(F.warehouseUsed(st))} / ${st.warehouse.capacity} khối lượng</span></div>
        ${bar(F.warehouseUsed(st), st.warehouse.capacity, F.warehouseUsed(st) / st.warehouse.capacity > 0.85 ? 'bad' : 'jade')}
        ${rowIds.length ? `<div class="inv-mini">${rowIds.map(id => {
          const c = F.commodity(id), s = F.inventoryStats(st, id);
          return `<div class="inv-mini-row">${hanBadge(id)}<div class="inv-mini-name">${esc(c.name)}</div><div class="inv-mini-qty">${qty(s.qty)} <small>${esc(c.unit)}</small></div><div class="inv-mini-val">${money(s.value)}</div></div>`;
        }).join('')}</div>` : `<div class="empty-inline">Kho đang trống. <button class="link-btn" data-action="goto-tab" data-tab="ho">Ra Chợ Hồ →</button></div>`}
        <div class="quick-links"><button class="btn ghost small" data-action="goto-tab" data-tab="warehouse">Mở kho bãi →</button><button class="btn ghost small" data-action="goto-tab" data-tab="report">Xem sổ sách →</button></div>
      </section>
      <section class="card">
        <div class="card-head"><h3><span class="head-han">記</span> Sổ ghi chép</h3><span class="muted">${deliveries.length} đơn đang giao · ${st.reports.length} phiên đã chốt</span></div>
        <ul class="log-list">
          ${log.map(l => `<li class="log-${l.type || 'info'}"><span class="log-day">Ngày ${l.day}</span><span>${esc(l.text)}</span></li>`).join('') || '<li class="muted">Chưa có ghi chép.</li>'}
        </ul>
      </section>
    </div>`;
  }

  /* ============================================================
     CHỢ HỒ THƯƠNG & QUẦY HÀNG ĐƯỜNG
  ============================================================ */
  function hoPreviewHtml(offer, mode, qtyVal) {
    const st = App.state;
    const c = F.commodity(offer.commodityId);
    const qtyN = Number(qtyVal);
    if (mode === 'barter') {
      const q = F.hoBarterQuote(st, offer, qtyN);
      if (!q.ok) return { ok: false, html: `<div class="preview-warn">${esc(q.error)}</div>` };
      const ex = q.export;
      const exC = F.commodity(ex.commodityId);
      const ok = ex.enough;
      return {
        ok,
        html: `<div class="preview-box ho-preview ${ok ? '' : 'bad'}">
          <div class="q-row"><span>Hàng Đường xuất kho để đổi</span><span><b>${qty(ex.qtyNeeded)} ${esc(ex.unit)} ${esc(ex.name)}</b></span></div>
          <div class="q-row"><span>Tồn kho ${esc(ex.name.toLowerCase())}</span><span class="${ex.enough ? 'good-text' : 'bad-text'}">${qty(ex.available)} ${esc(ex.unit)}${ex.shortage > 0 ? ' · thiếu ' + qty(ex.shortage) : ''}</span></div>
          <div class="q-row"><span>Giá trị hàng Đường theo giá nhập</span><span>${money(ex.qtyNeeded * ex.unitPrice)}</span></div>
          <div class="q-row"><span>Giá trị hàng Hồ nhận được</span><span>${money(q.total)}</span></div>
          <div class="q-row"><span>Rủi ro biên ải</span><span>${Math.round(q.risk * 100)}% (mất ${Math.round((HO.lossMin || 0.1) * 100)}–${Math.round((HO.lossMax || 0.25) * 100)}% nếu bị cướp)</span></div>
          <div class="q-row total"><span>Không trừ tiền mặt · giao sáng ngày ${q.arriveDay}</span><strong>${qty(q.qty)} ${esc(c.unit)} ${esc(c.name)}</strong></div>
          ${ex.enough ? `<p class="hint">Sau khi đổi, kho ${esc(ex.name.toLowerCase())} còn ${qty(Math.max(0, ex.available - ex.qtyNeeded))} ${esc(ex.unit)}.</p>` : `<div class="preview-warn">Không đủ ${esc(ex.name.toLowerCase())} để đổi — cần ${qty(ex.qtyNeeded)} ${esc(ex.unit)}, kho còn ${qty(ex.available)} ${esc(ex.unit)}. Mua thêm hàng Đường hoặc giảm số lượng.</div>`}
        </div>`,
      };
    }
    const q = F.hoQuote(st, offer, qtyN);
    if (!q.ok) return { ok: false, html: `<div class="preview-warn">${esc(q.error)}</div>` };
    const cashOk = st.cash >= q.total;
    return {
      ok: cashOk,
      html: `<div class="preview-box ho-preview ${cashOk ? '' : 'bad'}">
        <div class="q-row"><span>Đơn giá Hồ thương</span><span>${money(q.unitPrice)} / ${esc(c.unit)}</span></div>
        <div class="q-row"><span>Số lượng</span><span>${qty(q.qty)} ${esc(c.unit)} ${esc(c.name)}</span></div>
        <div class="q-row total"><span>Tổng tiền</span><strong>${money(q.total)}</strong></div>
        <div class="q-row"><span>Tiền mặt sau mua</span><span class="${cashOk ? '' : 'bad-text'}">${money(st.cash - q.total)}</span></div>
        <div class="q-row"><span>Rủi ro biên ải</span><span>${Math.round(q.risk * 100)}% (mất ${Math.round((HO.lossMin || 0.1) * 100)}–${Math.round((HO.lossMax || 0.25) * 100)}% nếu bị cướp)</span></div>
        <div class="q-row"><span>Hàng về kho</span><span>Sáng ngày ${q.arriveDay} (sau ${q.deliveryDays} ngày)</span></div>
        ${cashOk ? `<p class="hint">Tiền mặt giảm ngay, nhưng giá trị đơn hàng được ghi vào tài sản cho tới khi về kho; nếu bị cướp một phần, phần mất tính vào hao hụt.</p>` : `<div class="preview-warn">Không đủ tiền mặt — cần ${money(q.total)}, hiện có ${money(st.cash)}. Có thể chọn chế độ Đổi hàng Đường.</div>`}
      </div>`,
    };
  }
  function hoModalHtml() {
    const st = App.state, f = App.ui.hoForm || {};
    const offer = (st.hoOffers || []).find(o => o.id === f.offerId);
    if (!offer) return '<p class="hint">Không tìm thấy lời chào hàng.</p>';
    const c = F.commodity(offer.commodityId);
    const rem = hoRemaining(offer);
    const max = Math.max(0.0001, rem);
    const qv = Math.max(0.0001, Math.min(max, Number(f.qty) || 1));
    const pv = hoPreviewHtml(offer, f.mode, qv);
    const disabled = rem <= 0.004 || !pv.ok;
    return `<div class="modal-head"><div class="eyebrow">胡 · CHỢ HỒ THƯƠNG</div><h2>${esc(c.name)} <span class="level-chip">${esc(c.han)}</span></h2><p class="hint">${esc(offer.name)} · còn ${qty(rem)} ${esc(c.unit)} · phẩm chất ${Math.round(offer.quality)} · tươi ${Math.round(offer.freshness)} · giá ${money(offer.price)}/${esc(c.unit)}</p></div>
      <div class="mode-switch">
        <button class="btn ${f.mode === 'money' ? 'primary' : 'ghost'} small" data-action="ho-mode" data-mode="money">Mua bằng tiền</button>
        <button class="btn ${f.mode === 'barter' ? 'primary' : 'ghost'} small" data-action="ho-mode" data-mode="barter">Đổi hàng Đường</button>
      </div>
      <div class="qty-row">
        <label for="ho-qty">Số lượng (${esc(c.unit)})</label>
        <input type="number" id="ho-qty" class="input qty-input" data-input="ho-qty" min="0.01" max="${rem}" step="1" value="${qv}">
        <div class="qty-fracs">
          <button class="btn ghost small" data-action="ho-qty-frac" data-frac="0.25">25%</button>
          <button class="btn ghost small" data-action="ho-qty-frac" data-frac="0.5">50%</button>
          <button class="btn ghost small" data-action="ho-qty-frac" data-frac="1">Tối đa</button>
        </div>
      </div>
      <div id="ho-preview">${pv.html}</div>
      <div class="modal-actions center">
        <button class="btn ghost" data-action="close-modal">Hủy</button>
        <button class="btn primary" id="ho-confirm-btn" data-action="confirm-ho" ${disabled ? 'disabled' : ''}>${f.mode === 'barter' ? 'Xác nhận đổi hàng' : 'Xác nhận mua'}</button>
      </div>`;
  }
  function refreshHoModal() {
    const st = App.state, f = App.ui.hoForm;
    if (!f) return;
    const offer = (st.hoOffers || []).find(o => o.id === f.offerId);
    const pvEl = document.getElementById('ho-preview');
    const btn = document.getElementById('ho-confirm-btn');
    if (!offer || !pvEl) return;
    const rem = hoRemaining(offer);
    f.qty = Math.max(0, Math.min(rem, Number(f.qty) || 0));
    const pv = hoPreviewHtml(offer, f.mode, f.qty);
    pvEl.innerHTML = pv.html;
    if (btn) btn.disabled = rem <= 0.004 || !(f.qty > 0) || !pv.ok;
  }

  function tangPreviewHtml(commodityId, qtyVal) {
    const st = App.state;
    const q = F.tangQuote(st, commodityId, Number(qtyVal));
    if (!q.ok) return { ok: false, html: `<div class="preview-warn">${esc(q.error)}</div>` };
    const c = F.commodity(commodityId);
    const cashOk = st.cash >= q.total;
    return {
      ok: cashOk,
      html: `<div class="preview-box ${cashOk ? '' : 'bad'}">
        <div class="q-row"><span>Đơn giá thương nhân Đường</span><span>${money(q.unitPrice)} / ${esc(c.unit)}</span></div>
        <div class="q-row"><span>Số lượng</span><span>${qty(q.qty)} ${esc(c.unit)} ${esc(c.name)}</span></div>
        <div class="q-row total"><span>Tổng tiền</span><strong>${money(q.total)}</strong></div>
        <div class="q-row"><span>Tiền mặt sau mua</span><span class="${cashOk ? '' : 'bad-text'}">${money(st.cash - q.total)}</span></div>
        <div class="q-row"><span>Hàng về kho</span><span>Sáng ngày ${q.arriveDay} · rủi ro 0%</span></div>
        ${cashOk ? `<p class="hint">Trà, tơ lụa, gốm sứ dùng để đổi hàng Hồ hoặc bán cho thương hội nếu họ đặt mua.</p>` : `<div class="preview-warn">Không đủ tiền mặt — cần ${money(q.total)}, hiện có ${money(st.cash)}.</div>`}
      </div>`,
    };
  }
  function tangModalHtml() {
    const st = App.state, f = App.ui.tangForm || {};
    const c = F.commodity(f.commodityId);
    if (!c) return '<p class="hint">Mặt hàng không hợp lệ.</p>';
    const qv = Math.max(0.01, Number(f.qty) || 1);
    const pv = tangPreviewHtml(f.commodityId, qv);
    return `<div class="modal-head"><div class="eyebrow">茶 · QUẦY HÀNG ĐƯỜNG</div><h2>${esc(c.name)} <span class="level-chip">${esc(c.han)}</span></h2><p class="hint">Thương nhân Đường · ${money(F.tangBuyPrice(st, f.commodityId))}/${esc(c.unit)} · kho còn ${qty(F.inventoryStats(st, f.commodityId).qty)} ${esc(c.unit)}</p></div>
      <div class="qty-row">
        <label for="tang-qty">Số lượng (${esc(c.unit)})</label>
        <input type="number" id="tang-qty" class="input qty-input" data-input="tang-qty" min="0.01" step="1" value="${qv}">
        <div class="qty-fracs">
          <button class="btn ghost small" data-action="tang-qty-frac" data-frac="5">+5</button>
          <button class="btn ghost small" data-action="tang-qty-frac" data-frac="10">+10</button>
          <button class="btn ghost small" data-action="tang-qty-frac" data-frac="20">+20</button>
        </div>
      </div>
      <div id="tang-preview">${pv.html}</div>
      <div class="modal-actions center">
        <button class="btn ghost" data-action="close-modal">Hủy</button>
        <button class="btn primary" id="tang-confirm-btn" data-action="confirm-tang" ${pv.ok ? '' : 'disabled'}>Xác nhận mua hàng Đường</button>
      </div>`;
  }
  function refreshTangModal() {
    const st = App.state, f = App.ui.tangForm;
    if (!f) return;
    const pvEl = document.getElementById('tang-preview');
    const btn = document.getElementById('tang-confirm-btn');
    if (!pvEl) return;
    const pv = tangPreviewHtml(f.commodityId, f.qty);
    pvEl.innerHTML = pv.html;
    if (btn) btn.disabled = !(Number(f.qty) > 0) || !pv.ok;
  }

  function hoView() {
    const st = App.state;
    const onHo = F.isHoDay(st.day);
    const nextHo = F.nextHoDay(st.day);
    const offers = st.hoOffers || [];
    const avail = offers.filter(o => hoRemaining(o) > 0.004);
    const risk = F.borderRisk(st);
    const rep = st.reputation.ho || 0;
    const head = `<div class="page-head">
      <div><div class="eyebrow">胡 · CHỢ HỒ THƯƠNG</div><h2>Đoàn Hồ thương phương Tây</h2><p class="page-sub">Đoàn Hồ thương đến <b>mỗi ${HO.everyDays || 3} ngày</b> (các ngày ${[1, 2, 3, 4, 5, 6, 7, 8].filter(d => F.isHoDay(d)).join(', ')}…). Mỗi chào hàng là sản vật phương Tây: mua bằng tiền hoặc đổi bằng trà, tơ lụa, gốm sứ. Hàng về kho sáng hôm sau, có thể bị cướp dọc biên ải.</p></div>
      <div class="page-meta"><span class="chip ${onHo ? 'good' : 'gold'}">${onHo ? 'Hôm nay đoàn đã đến' : 'Đoàn đến sau ' + (nextHo - st.day) + ' ngày'}</span><span class="chip">Uy tín Hồ thương ${Math.round(rep)}/100</span><span class="chip ${risk >= 0.09 ? 'bad' : 'warn'}">Rủi ro biên ải ${Math.round(risk * 100)}%</span><span class="chip">Tiền mặt ${money(st.cash)}</span></div>
    </div>`;
    let caravan;
    if (onHo) {
      caravan = avail.length ? `<div class="ho-grid">${avail.map(o => hoCard(o)).join('')}</div>` : `<div class="card empty-card"><h3>Đoàn đã bán hết quầy hôm nay</h3><p class="hint">Đoàn Hồ thương sẽ trở lại với chào hàng mới vào sáng ngày ${nextHo}.</p></div>`;
    } else {
      caravan = `<div class="card empty-card ho-waiting"><div class="ho-waiting-han">胡</div><h3>Đoàn Hồ thương đến sau ${nextHo - st.day} ngày</h3><p class="hint">Hôm nay là ngày nghỉ của đoàn. Sáng ngày <b>${nextHo}</b> đoàn sẽ dựng sạp tại Huyện thành với ${Math.max(4, Math.min(6, DATA.westernCommodities.length))} chào hàng — số mặt hàng mở theo uy tín Hồ thương hiện tại (${Math.round(rep)}).</p><p class="hint">Trong lúc chờ, bạn vẫn có thể mua hàng Đường bên dưới, bán hàng Hồ cho thương hội, hoặc chốt ngày để đoàn tới.</p></div>`;
    }
    return `${head}
      <div class="caravan-banner ${onHo ? 'open' : 'closed'}">
        <div class="caravan-left"><span class="caravan-han">${onHo ? '市' : '候'}</span><div><strong>${onHo ? 'Phiên chợ Hồ hôm nay đang mở' : 'Chưa tới phiên chợ Hồ'}</strong><p>${onHo ? 'Mua bằng tiền hoặc đổi hàng Đường — giá chào giảm dần khi uy tín Hồ thương tăng (hiện ' + Math.round(rep) + '/100).' : 'Còn ' + (nextHo - st.day) + ' ngày nữa tới sáng ngày ' + nextHo + '.'}</p></div></div>
        <div class="caravan-right"><span class="chip">Rủi ro biên ải ${Math.round(risk * 100)}%</span><span class="chip">Mất 10–25% nếu bị cướp</span><span class="chip">Giao hàng sau ${HO.deliveryDays || 1} ngày</span></div>
      </div>
      ${App.meta.pressureNoteFor(st)}
      ${caravan}
      <section class="tang-section card">
        <div class="card-head"><h3><span class="head-han">茶</span> Quầy hàng Đường — nguồn hàng để đổi</h3><span class="muted">Giao về kho sáng mai · miễn rủi ro biên ải</span></div>
        <p class="hint">Thương nhân Đường bán trà, tơ lụa, gốm sứ ngay tại Huyện thành (giá = giá gốc × ${HO.tangPriceMult || 1.05}). Đây là hàng để <b>đổi</b> tại Chợ Hồ (tỷ lệ quy đổi ${Math.round((HO.barterRatio || 0.86) * 100)}% giá trị hàng Hồ) hoặc bán cho thương hội nếu có nhu cầu.</p>
        <div class="tang-grid">${(DATA.tangExports || []).map(id => {
          const c = F.commodity(id), stats = F.inventoryStats(st, id), price = F.tangBuyPrice(st, id);
          return `<div class="tang-card">
            ${hanBadge(id, 'big')}
            <div class="tang-body"><strong>${esc(c.name)} <small>${esc(c.han)}</small></strong><span class="muted">${esc(c.desc)}</span>
              <div class="tang-meta"><span>Giá: <b>${money(price)}</b>/${esc(c.unit)}</span><span>Kho: ${qty(stats.qty)} ${esc(c.unit)}</span></div>
            </div>
            <button class="btn primary small" data-action="open-tang" data-commodity="${id}">Mua hàng Đường</button>
          </div>`;
        }).join('')}</div>
      </section>
      <div class="card pressure-tip-card"><p class="hint">Gợi ý: mặt hàng có <b>minHoRep</b> cao hơn uy tín Hồ thương sẽ chưa xuất hiện trong chào hàng. Tăng uy tín bằng mua Hồ (+0,7), đổi hàng (+1,0) và bán thương hội (+0,4). Hàng Hồ về kho mới bán được; hàng Đường mua về cũng có thể bán thương hội nếu đúng đơn.</p></div>`;
  }
  function hoCard(o) {
    const c = F.commodity(o.commodityId);
    const rem = hoRemaining(o);
    const risk = F.borderRisk(App.state);
    const barter1 = F.hoBarterQuote(App.state, o, 1);
    const ex = barter1.ok ? barter1.export : null;
    return `<article class="card ho-card">
      <div class="ho-card-head">${hanBadge(o.commodityId, 'big')}<div><h3>${esc(c.name)} <small>${esc(c.han)}</small></h3><span class="muted">${esc(o.name)} · ${esc(c.group)}</span></div><span class="chip ${c.minHoRep > 0 ? 'gold' : ''}">${c.minHoRep > 0 ? 'Uy tín ≥ ' + c.minHoRep : 'Tự do'}</span></div>
      <div class="ho-card-meta">
        <div><span>Giá chào</span><strong>${money(o.price)} <small>/${esc(c.unit)}</small></strong></div>
        <div><span>Còn lại</span><strong>${qty(rem)} <small>${esc(c.unit)}</small></strong></div>
        <div><span>Phẩm chất</span><strong>${Math.round(o.quality)}/100</strong></div>
        <div><span>Độ tươi</span><strong>${Math.round(o.freshness)}%</strong></div>
      </div>
      <div class="ho-barter-box">
        <span class="ho-risk">Rủi ro biên ải ${Math.round(risk * 100)}%</span>
        <span class="muted">Đổi 1 ${esc(c.unit)} ≈ ${ex ? qty(ex.qtyNeeded) + ' ' + esc(ex.unit) + ' ' + esc(ex.name) : '—'}</span>
      </div>
      <p class="hint">${esc(c.desc)}</p>
      <div class="ho-card-actions">
        <button class="btn primary small" data-action="open-ho" data-offer="${o.id}" data-mode="money" ${rem <= 0.004 ? 'disabled' : ''}>Mua bằng tiền</button>
        <button class="btn gold small" data-action="open-ho" data-offer="${o.id}" data-mode="barter" ${rem <= 0.004 ? 'disabled' : ''}>Đổi hàng Đường</button>
      </div>
    </article>`;
  }

  /* ============================================================
     THƯƠNG HỘI
  ============================================================ */
  function guildPreviewHtml(buyer, qtyVal) {
    const st = App.state;
    const q = F.guildQuote(st, buyer, Number(qtyVal));
    if (!q.ok) return { ok: false, html: `<div class="preview-warn">${esc(q.error)}</div>` };
    return {
      ok: true,
      html: `<div class="preview-box guild-preview">
        <div class="q-row"><span>Đơn giá thương hội (theo phẩm chất ${q.quality})</span><span>${money(q.unitPrice)} / ${esc(q.unit)}</span></div>
        <div class="q-row"><span>Số lượng bán</span><span>${qty(q.qty)} ${esc(q.unit)} ${esc(q.name)}</span></div>
        <div class="q-row"><span>Tổng giá trị (gross)</span><span>${money(q.gross)}</span></div>
        <div class="q-row"><span>Thuế tại nơi nhận (${pct(q.taxRate, 0)})</span><span class="bad-text">-${money(q.tax)}</span></div>
        <div class="q-row"><span>Thực thu ròng</span><span>${money(q.net)}</span></div>
        <div class="q-row"><span>Giá vốn hàng xuất kho (FIFO)</span><span>-${money(q.cogs)}</span></div>
        <div class="q-row total"><span>Lãi gộp ước tính</span><strong class="${clsSign(q.profit)}">${signedMoney(q.profit)}</strong></div>
        <p class="hint">Thương hội còn nhận ${qty(q.remaining)} ${esc(q.unit)} sau đơn này. Bán ngay trong ngày — không qua giao hàng, không rủi ro biên ải.</p>
      </div>`,
    };
  }
  function guildModalHtml() {
    const st = App.state, f = App.ui.guildForm || {};
    const buyer = (st.guildBuyers || []).find(b => b.id === f.buyerId);
    if (!buyer) return '<p class="hint">Không tìm thấy thương hội.</p>';
    const c = F.commodity(buyer.commodityId);
    const rem = guildRemaining(buyer);
    const stock = F.inventoryStats(st, buyer.commodityId).qty;
    const max = Math.min(rem, stock);
    const qv = Math.max(0.0001, Math.min(Math.max(0.0001, max), Number(f.qty) || 1));
    const pv = guildPreviewHtml(buyer, qv);
    const disabled = max <= 0.004 || !pv.ok;
    return `<div class="modal-head"><div class="eyebrow">會 · THƯƠNG HỘI THU MUA</div><h2>${esc(buyer.name)}</h2><p class="hint">${esc(buyer.regionName || '')} · thu mua <b>${esc(c.name)}</b> (${esc(c.unit)}) · còn nhận ${qty(rem)} ${esc(c.unit)} · kho có ${qty(stock)} ${esc(c.unit)}</p></div>
      <div class="qty-row">
        <label for="guild-qty">Số lượng bán (${esc(c.unit)})</label>
        <input type="number" id="guild-qty" class="input qty-input" data-input="guild-qty" min="0.01" max="${Math.max(0, max)}" step="1" value="${qv}">
        <div class="qty-fracs">
          <button class="btn ghost small" data-action="guild-qty-frac" data-frac="0.25">25%</button>
          <button class="btn ghost small" data-action="guild-qty-frac" data-frac="0.5">50%</button>
          <button class="btn ghost small" data-action="guild-qty-frac" data-frac="1">Tối đa</button>
        </div>
      </div>
      <div id="guild-preview">${pv.html}</div>
      <div class="modal-actions center">
        <button class="btn ghost" data-action="close-modal">Hủy</button>
        <button class="btn primary" id="guild-confirm-btn" data-action="confirm-guild" ${disabled ? 'disabled' : ''}>Xác nhận bán cho thương hội</button>
      </div>`;
  }
  function refreshGuildModal() {
    const st = App.state, f = App.ui.guildForm;
    if (!f) return;
    const buyer = (st.guildBuyers || []).find(b => b.id === f.buyerId);
    const pvEl = document.getElementById('guild-preview');
    const btn = document.getElementById('guild-confirm-btn');
    if (!buyer || !pvEl) return;
    const max = Math.min(guildRemaining(buyer), F.inventoryStats(st, buyer.commodityId).qty);
    f.qty = Math.max(0, Math.min(max, Number(f.qty) || 0));
    const pv = guildPreviewHtml(buyer, f.qty);
    pvEl.innerHTML = pv.html;
    if (btn) btn.disabled = max <= 0.004 || !(f.qty > 0) || !pv.ok;
  }

  function guildView() {
    const st = App.state;
    const buyers = st.guildBuyers || [];
    const rep = st.reputation.ho || 0;
    const stats = st.stats || {};
    const cards = buyers.map(b => {
      const c = F.commodity(b.commodityId);
      const rem = guildRemaining(b);
      const stockInfo = F.inventoryStats(st, b.commodityId);
      const canQty = Math.min(rem, stockInfo.qty);
      const unitPrice = F.guildPrice(st, b, stockInfo.qty > 0.004 ? stockInfo.avgQuality : 60);
      const gross = Math.round(unitPrice * canQty);
      const tax = Math.round(gross * (b.taxRate || 0));
      const soldPct = b.quantity > 0 ? Math.min(100, (b.sold || 0) / b.quantity * 100) : 0;
      return `<article class="card guild-card ${rem <= 0.004 ? 'sold-out' : ''}">
        <div class="guild-card-head"><span class="guild-seal">會</span><div><h3>${esc(b.name)}</h3><span class="muted">${esc(b.regionName || b.regionId)} · hệ số giá ×${b.priceFactor} · thuế ${pct(b.taxRate, 0)}</span></div>${b.regionId === 'kinh_do' ? '<span class="chip gold">Kinh đô</span>' : ''}</div>
        <div class="guild-want">${hanBadge(b.commodityId, 'big')}<div><strong>${esc(c.name)} <small>${esc(c.han)}</small></strong><span class="muted">${esc(c.group)} · ${esc(c.unit)}</span></div></div>
        <div class="guild-demand">
          <div class="guild-demand-line"><span>Đã nhận <b>${qty(b.sold || 0)}</b> / ${qty(b.quantity)} ${esc(c.unit)}</span><span>${rem > 0.004 ? 'còn nhận ' + qty(rem) : 'đã nhận đủ'}</span></div>
          ${bar(b.sold || 0, Math.max(1, b.quantity), rem > 0.004 ? 'gold' : 'good')}
        </div>
        <div class="guild-trend"><span class="hint">Giá bán lẻ ${esc(c.name.toLowerCase())} tại ${esc(b.regionName || b.regionId)} · 12 ngày</span>${App.meta.priceSparkline(st, b.regionId, b.commodityId)}</div>
        <div class="mini-stats">
          <div><span>Giá thu mua ước tính</span><strong>${money(unitPrice)}<small>/${esc(c.unit)}</small></strong></div>
          <div><span>Kho hiện có</span><strong class="${stockInfo.qty > 0.004 ? 'good-text' : 'muted'}">${qty(stockInfo.qty)} <small>${esc(c.unit)}</small></strong></div>
          <div><span>Bán tối đa ngay</span><strong>${qty(Math.max(0, canQty))} <small>${esc(c.unit)}</small></strong></div>
          <div><span>Thực thu ước tính</span><strong>${money(Math.max(0, gross - tax))}</strong></div>
        </div>
        <div class="guild-card-actions">
          <button class="btn primary small" data-action="open-guild" data-buyer="${b.id}" ${canQty <= 0.004 ? 'disabled' : ''}>${rem <= 0.004 ? 'Đã nhận đủ hôm nay' : (stockInfo.qty <= 0.004 ? 'Kho chưa có hàng này' : 'Bán cho thương hội')}</button>
          ${stockInfo.qty <= 0.004 && rem > 0.004 ? `<button class="btn ghost small" data-action="goto-tab" data-tab="ho">Đi kiếm hàng Hồ →</button>` : ''}
        </div>
      </article>`;
    }).join('');
    return `<div class="page-head">
      <div><div class="eyebrow">會 · THƯƠNG HỘI NGƯỜI HỒ</div><h2>Thương hội thu mua sản vật</h2><p class="page-sub">Mỗi ngày ${DATA.ho.buyerCount || 3} thương hội đặt mua sản vật Hồ. Bán ngay lấy tiền mặt (có thuế tại nơi nhận) — giá phụ thuộc hệ số thương hội, phẩm chất hàng và uy tín Hồ thương. Thương hội đổi đơn mỗi ngày.</p></div>
      <div class="page-meta"><span class="chip">${buyers.length} thương hội hôm nay</span><span class="chip">Uy tín Hồ thương ${Math.round(rep)}/100</span><span class="chip">Doanh thu ròng lũy kế ${money(stats.guildRevenue || 0)}</span></div>
    </div>
    ${App.meta.pressureNoteFor(st)}
    ${cards ? `<div class="guild-grid">${cards}</div>` : `<div class="card empty-card"><h3>Hôm nay không có thương hội thu mua</h3><p class="hint">Chờ sang ngày mới để nhận đơn đặt hàng mới.</p></div>`}
    <div class="card pressure-tip-card"><p class="hint">Công thức giá thương hội: <b>giá bán gốc × hệ số thương hội × (1 + (phẩm chất − 60) × 0,3%) × (0,94 + uy tín Hồ thương × 0,1%)</b>. Bán hàng lâu năm trong kho thường có giá vốn thấp nhưng phẩm chất theo lô FIFO — kiểm tra kho trước khi bán.</p></div>`;
  }

  /* ============================================================
     KHO BÃI RIÊNG CHO TUYẾN PHỤ
  ============================================================ */
  const baseWarehouse = App.views.warehouse;
  function sideWarehouse() {
    const st = App.state, w = st.warehouse, W = DATA.warehouse;
    const used = F.warehouseUsed(st), cap = w.capacity;
    const fee = F.warehouseDailyFee(st);
    const cond = w.condition;
    const deliveries = (st.deliveries || []).slice().sort((a, b) => a.arriveDay - b.arriveDay);
    const deliveryValue = deliveries.reduce((s, d) => s + d.totalCost, 0);
    const ids = allStockIds(st);
    const rows = ids.map(id => ({ id, c: F.commodity(id), s: F.inventoryStats(st, id) })).filter(x => x.s.qty > 0.004);
    const spoilTotalEst = rows.reduce((sum, x) => sum + x.s.qty * F.dailySpoilageRate(st, x.id) * (x.s.avgCost || 0), 0);
    const nextUpgrade = cap + W.upgradeAmount <= W.maxCapacity;
    const kindLabel = d => d.kind === 'tang' ? 'Hàng Đường' : (d.kind === 'ho' ? 'Mua Hồ' : (d.barter || d.kind === 'barter' ? 'Đổi hàng Đường' : 'Giao khác'));
    return `
    <div class="page-head">
      <div><div class="eyebrow">倉 · KHO BÃI TUYẾN PHỤ</div><h2>${esc(W.name)}</h2><p class="page-sub">Kho chứa sản vật Hồ, hàng Đường và hàng đang giao. Hàng về kho sáng ngày đến; hàng bán cho thương hội được lấy theo lô cũ trước (FIFO).</p></div>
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
        <p class="hint">Phí kho được trừ vào cuối mỗi ngày. Sản vật Hồ bền hơn nông sản nhưng vẫn giảm độ tươi và hao hụt theo tỷ lệ từng loại.</p>
      </section>
    </div>
    <section class="card table-card">
      <div class="card-head"><h3>Hàng tồn kho</h3><span class="muted">${rows.length} loại hàng</span></div>
      ${rows.length ? `<div class="table-wrap"><table class="data-table">
        <thead><tr><th>Hàng hóa</th><th class="num">Số lượng</th><th class="num">Giá vốn TB</th><th class="num">Giá trị</th><th>Phẩm chất</th><th>Độ tươi</th><th class="num">Hao hụt/ngày</th><th>Nhóm</th></tr></thead>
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
            <td><span class="chip">${esc(x.c.group || 'Hàng hóa')}</span></td>
          </tr>
          <tr class="lot-row"><td colspan="8"><details><summary>Chi tiết ${x.s.lots} lô hàng</summary><div class="lot-list">${(st.inventory[x.id] || []).map(l => `<div class="lot-item"><span>${qty(l.qty)} ${esc(x.c.unit)}</span><span>giá vốn ${money(l.totalCost)}</span><span>PC ${Math.round(l.quality)}</span><span>tươi ${Math.round(l.freshness)}</span><span>nhập ngày ${l.boughtDay || '—'}</span></div>`).join('')}</div></details></td></tr>`;
        }).join('')}
        </tbody></table></div>` : `<div class="empty-card"><h3>Kho đang trống</h3><p class="hint">Ra Chợ Hồ thương mua sản vật hoặc mua hàng Đường để bắt đầu giao thương.</p><button class="btn primary" data-action="goto-tab" data-tab="ho">Mở Chợ Hồ</button></div>`}
    </section>
    ${deliveries.length ? `<section class="card table-card">
      <div class="card-head"><h3><span class="head-han">運</span> Hàng đang giao về kho</h3><span class="muted">${deliveries.length} đơn · ${money(deliveryValue)} giá trị</span></div>
      <div class="table-wrap"><table class="data-table">
        <thead><tr><th>Ngày đặt</th><th>Hàng hóa</th><th class="num">Số lượng</th><th class="num">Giá trị</th><th>Loại đơn</th><th>Rủi ro biên ải</th><th>Sáng ngày về kho</th></tr></thead>
        <tbody>${deliveries.map(d => {
          const dc = F.commodity(d.commodityId);
          return `<tr>
            <td>Ngày ${d.orderedDay}</td>
            <td><div class="cell-comm">${hanBadge(d.commodityId)}<div><strong>${esc(dc.name)}</strong><small>${esc(d.sellerName)} · phẩm chất ${Math.round(d.quality)} · tươi ${Math.round(d.freshness)}</small></div></div></td>
            <td class="num"><b>${qty(d.qty)}</b> <small>${esc(dc.unit)}</small></td>
            <td class="num">${money(d.totalCost)}${d.barter && d.exportQty ? `<br><small>đổi ${qty(d.exportQty)} ${esc(F.commodity(d.exportId).unit)} ${esc(F.commodity(d.exportId).name)}</small>` : ''}</td>
            <td><span class="chip delivery-kind">${esc(kindLabel(d))}</span></td>
            <td>${d.risk > 0 ? `<span class="chip bad">${Math.round(d.risk * 100)}%</span>` : '<span class="chip good">An toàn</span>'}</td>
            <td><span class="chip ${d.arriveDay === st.day + 1 ? 'good' : 'gold'}">Ngày ${d.arriveDay}${d.arriveDay === st.day + 1 ? ' · mai về' : ' · còn ' + (d.arriveDay - st.day) + ' ngày'}</span></td>
          </tr>`;
        }).join('')}</tbody>
      </table></div>
      <p class="hint">Đơn hàng Hồ về kho sáng hôm sau; nếu bị cướp dọc biên ải, một phần hàng (10–25%) bị mất và giá trị phần mất ghi vào hao hụt cuối ngày. Hàng đang giao vẫn tính vào tổng tài sản.</p>
    </section>` : ''}`;
  }

  /* ============================================================
     BÁO CÁO TUYẾN PHỤ
  ============================================================ */
  function rrow(label, value, cls, strong) {
    return `<div class="rep-line ${strong ? 'strong' : ''}"><span>${label}</span><strong class="${cls || ''}">${value}</strong></div>`;
  }
  function sideReportHtml(r, live) {
    const st = App.state;
    const stats = r.sideStats || st.stats || {};
    const exp = v => (v > 0 ? '-' + money(v) : money(0));
    const reconOk = r.netProfit === r.reconciliation;
    const pInfo = r.pressure || F.pressureInfo(st);
    return `
    <div class="report-head card">
      <div>
        <div class="eyebrow">${live ? 'ĐANG DIỄN RA' : 'ĐÃ CHỐT SỔ'} · NGÀY ${r.day} · TUYẾN HỒ</div>
        <h2>Báo cáo giao thương ngày ${r.day}</h2>
        <div class="report-tags"><span class="chip">Mùa ${esc(r.seasonName)} ${esc(r.seasonHan || '')}</span>${r.eventName ? `<span class="chip gold">${esc(r.eventName)}</span>` : ''}${live ? '<span class="chip warn">Chưa gồm phí kho, phí giấy phép &amp; hao hụt tối nay</span>' : ''}</div>
      </div>
      <div class="report-net ${r.netProfit >= 0 ? 'good' : 'bad'}">
        <span>Lợi nhuận ròng</span>
        <strong>${signedMoney(r.netProfit)}</strong>
        <small>Tổng tài sản: ${money(r.assetsStart)} → ${money(r.assetsEnd)}</small>
      </div>
    </div>
    <div class="grid-2">
      <section class="card ledger">
        <div class="card-head"><h3>Doanh thu</h3></div>
        ${rrow('Bán sản vật cho thương hội (ròng)', money(r.revenueSide))}
        ${r.revenueTrade > 0 ? rrow('Kho đầy — tự động bán nông sản tại Huyện thành', money(r.revenueTrade)) : ''}
        ${rrow('Tổng doanh thu', money(r.totalRevenue), 'good-text', true)}
        <div class="card-head sub"><h3>Chi phí</h3></div>
        ${rrow('Giá vốn hàng đã bán cho thương hội', exp(r.cogs))}
        ${rrow('Hao hụt kho &amp; hàng mất dọc biên ải', exp(r.spoilageLoss), r.spoilageLoss > 0 ? 'bad-text' : '')}
        ${rrow('Chi phí kho bãi', exp(r.warehouseCost))}
        ${rrow('Phí giấy phép / thuế quan biên ải', exp(r.licenseCost || 0), r.licenseCost > 0 ? 'bad-text' : '')}
        ${rrow('Thuế thương hội', exp(r.tax))}
        ${rrow('Chi phí khác &amp; đầu tư kho', exp(r.otherCost))}
        ${rrow('Tổng chi phí', money(r.totalExpense), 'bad-text', true)}
        <div class="rep-line grand ${r.netProfit >= 0 ? 'good-text' : 'bad-text'}"><span>LỢI NHUẬN RÒNG</span><strong>${signedMoney(r.netProfit)}</strong></div>
      </section>
      <section class="card">
        <div class="card-head"><h3>Đối chiếu tài sản</h3><span class="chip ${reconOk ? 'good' : 'bad'}">${reconOk ? '✓ Khớp sổ' : '⚠ Lệch số'}</span></div>
        <div class="q-row"><span>Tổng tài sản đầu ngày</span><span>${money(r.assetsStart)}</span></div>
        <div class="q-row"><span>Tổng tài sản cuối ngày</span><span>${money(r.assetsEnd)}</span></div>
        <div class="q-row total"><span>Chênh lệch tài sản</span><strong class="${clsSign(r.reconciliation)}">${signedMoney(r.reconciliation)}</strong></div>
        <p class="hint">${reconOk ? 'Chênh lệch tài sản khớp đúng lợi nhuận ròng: tiền mua hàng Hồ/hàng Đường nằm trong tài sản (hàng đang giao, tồn kho) cho tới khi bán hoặc mất dọc đường.' : 'Có sai lệch giữa báo cáo lãi lỗ và biến động tài sản — hãy kiểm tra lại giao dịch.'}</p>
        <div class="asset-breakdown">
          <div class="q-row"><span>Tiền mặt</span><span>${money(r.cashEnd)}</span></div>
          <div class="q-row"><span>Tồn kho (theo giá vốn)</span><span>${money(r.inventoryValue)}</span></div>
          <div class="q-row"><span>Hàng đang giao về kho</span><span>${money(r.deliveryValue || 0)}</span></div>
          <div class="q-row"><span>Hàng đang vận chuyển xa</span><span>${money(r.shipmentsValue || 0)}</span></div>
          <div class="q-row total"><span>Tổng tài sản cuối ngày</span><strong>${money(r.assetsEnd)}</strong></div>
        </div>
        <div class="card-head sub"><h3>Dòng tiền</h3></div>
        <div class="q-row"><span>Tiền mặt đầu ngày</span><span>${money(r.cashStart)}</span></div>
        <div class="q-row"><span>Thu tiền trong ngày</span><span class="good-text">+${money(r.cashIn)}</span></div>
        <div class="q-row"><span>Chi tiền trong ngày</span><span class="bad-text">${exp(r.cashOut)}</span></div>
        <div class="q-row total"><span>Tiền mặt cuối ngày</span><strong>${money(r.cashEnd)}</strong></div>
        <p class="hint">Trong chi tiền có <b>${money(r.purchasesCash || 0)}</b> dùng mua hàng Hồ / hàng Đường — phần này nằm trong tài sản, không phải chi phí. Chỉ hàng đã bán hoặc mất/hỏng mới vào giá vốn &amp; hao hụt.</p>
      </section>
    </div>
    ${App.meta.pressureBanner(pInfo)}
    <div class="grid-2">
      <section class="card">
        <div class="card-head"><h3>Hoạt động Hồ thương (lũy kế ván)</h3><span class="chip ${(stats.hoBuys || 0) + (stats.hoBarters || 0) > 0 ? 'good' : 'muted'}">${(stats.hoBuys || 0) + (stats.hoBarters || 0)} giao dịch</span></div>
        <div class="mini-stats">
          <div><span>Mua hàng Hồ</span><strong>${stats.hoBuys || 0} đơn</strong></div>
          <div><span>Đổi hàng Đường</span><strong>${stats.hoBarters || 0} đơn</strong></div>
          <div><span>Tổng hàng Hồ đã nhận</span><strong>${qty(stats.hoBoughtQty || 0)}</strong></div>
          <div><span>Mua hàng Đường</span><strong>${stats.tangBuys || 0} đơn</strong></div>
          <div><span>Hàng đã bán thương hội</span><strong>${qty(stats.guildSales || 0)}</strong></div>
          <div><span>Doanh thu ròng thương hội</span><strong>${money(stats.guildRevenue || 0)}</strong></div>
        </div>
        <div class="rep-list compact">
          <div class="rep-row"><span class="rep-name">${repName('ho')}</span>${bar(r.hoRep != null ? r.hoRep : st.reputation.ho, 100, barTone(r.hoRep != null ? r.hoRep : st.reputation.ho))}<strong class="rep-val">${Math.round(r.hoRep != null ? r.hoRep : st.reputation.ho)}</strong></div>
        </div>
        <p class="hint">Con đường Thương nhân người Hồ: mua sản vật phương Tây từ đoàn Hồ thương (3 ngày một lần), đổi trà/tơ lụa/gốm sứ lấy hàng Hồ, rồi bán cho thương hội. Chợ nông dân, vận chuyển xa &amp; tửu lầu đã khóa theo con đường.</p>
      </section>
      <section class="card">
        <div class="card-head"><h3>Hoạt động trong ngày</h3></div>
        <div class="mini-stats">
          <div><span>Hàng thương nhân đang giao</span><strong>${money(r.deliveryValue || 0)}</strong></div>
          <div><span>Tồn kho cuối ngày</span><strong>${money(r.inventoryValue)}</strong></div>
          <div><span>Phí giấy phép / thuế quan</span><strong class="${r.licenseCost > 0 ? 'bad-text' : ''}">${money(r.licenseCost || 0)}</strong></div>
          <div><span>Uy tín thương nhân</span><strong>${Math.round(r.merchantRep)}/100</strong></div>
        </div>
        ${App.meta.assetChartHtml(st)}
        <p class="hint">Biểu đồ tổng tài sản lấy từ các báo cáo đã chốt gần nhất; hôm nay chỉ hiện sau khi kết thúc ngày.</p>
      </section>
    </div>`;
  }
  const baseReport = App.views.report;
  function sideReportView() {
    const st = App.state;
    const hist = st.reports.slice().reverse();
    const sel = App.ui.reportDay;
    let r, live = false;
    if (sel == null) { r = S.buildReport(st); live = true; }
    else {
      r = st.reports.find(x => x.day === sel);
      if (!r) { r = S.buildReport(st); live = true; }
    }
    return `
    <div class="page-head"><div><div class="eyebrow">帳 · SỔ SÁCH TUYẾN HỒ</div><h2>Báo cáo tài chính</h2><p class="page-sub">Doanh thu thương hội, giá vốn, thuế, phí biên ải và hao hụt đều được ghi rõ mỗi ngày; báo cáo luôn đối chiếu với biến động tài sản.</p></div></div>
    <div class="filter-row report-tabs">
      <button class="filter-chip ${sel == null ? 'active' : ''}" data-action="select-report" data-day="today">Hôm nay · tạm tính</button>
      ${hist.map(x => `<button class="filter-chip ${sel === x.day ? 'active' : ''}" data-action="select-report" data-day="${x.day}">Ngày ${x.day} <span class="${clsSign(x.netProfit)}">${x.netProfit >= 0 ? '+' : ''}${moneyShort(x.netProfit)}</span></button>`).join('')}
    </div>
    ${sideReportHtml(r, live)}`;
  }
  App.views.report = function () {
    if (isSide(App.state)) return sideReportView();
    const html = baseReport();
    return html + `<div class="report-extra">${App.meta.assetChartHtml(App.state)}</div>`;
  };

  /* ============================================================
     HÀNH ĐỘNG
  ============================================================ */
  App.actions['open-ho'] = function (el) {
    const st = App.state;
    const offer = (st.hoOffers || []).find(o => o.id === el.dataset.offer);
    if (!offer) return;
    const rem = hoRemaining(offer);
    if (rem <= 0.004) { App.toast('Quầy hàng này đã hết.', 'warn'); return; }
    App.ui.hoForm = { offerId: offer.id, mode: el.dataset.mode || 'money', qty: Math.min(rem, 1) };
    App.openModal(hoModalHtml());
  };
  App.actions['ho-mode'] = function (el) {
    const f = App.ui.hoForm; if (!f) return;
    f.mode = el.dataset.mode || 'money';
    App.mountModal(hoModalHtml());
  };
  App.actions['ho-qty-frac'] = function (el) {
    const f = App.ui.hoForm; if (!f) return;
    const offer = (App.state.hoOffers || []).find(o => o.id === f.offerId); if (!offer) return;
    const rem = hoRemaining(offer);
    const frac = Number(el.dataset.frac) || 1;
    f.qty = Math.max(1, Math.min(rem, Math.round(rem * frac)));
    f.qty = Math.min(rem, f.qty);
    App.mountModal(hoModalHtml());
  };
  App.inputs['ho-qty'] = function (el) {
    const f = App.ui.hoForm; if (!f) return;
    f.qty = Number(el.value);
    refreshHoModal();
  };
  App.actions['confirm-ho'] = function () {
    const st = App.state, f = App.ui.hoForm;
    if (!f) return;
    const offer = (st.hoOffers || []).find(o => o.id === f.offerId);
    if (!offer) { App.closeModal(); return; }
    const c = F.commodity(offer.commodityId);
    const qtyN = Number(f.qty);
    if (!(qtyN > 0)) { App.toast('Số lượng phải lớn hơn 0.', 'bad'); return; }
    if (f.mode === 'barter') {
      const r = S.opBarterHo(st, offer.id, qtyN, Math.random);
      if (!r.ok) { App.toast(r.error, 'bad'); return; }
      App.closeModal();
      App.commit('Đã đổi hàng lấy ' + qty(r.quote.qty) + ' ' + c.unit + ' ' + c.name.toLowerCase() + '; hàng về kho sáng ngày ' + r.quote.arriveDay + '.', 'good');
    } else {
      const r = S.opBuyHo(st, offer.id, qtyN, Math.random);
      if (!r.ok) { App.toast(r.error, 'bad'); return; }
      App.closeModal();
      App.commit('Đã mua ' + qty(r.quote.qty) + ' ' + c.unit + ' ' + c.name.toLowerCase() + ' với ' + money(r.quote.total) + '; hàng về kho sáng ngày ' + r.quote.arriveDay + ' (rủi ro ' + Math.round(r.quote.risk * 100) + '%).', 'good');
    }
  };

  App.actions['open-tang'] = function (el) {
    const cid = el.dataset.commodity;
    if (!(DATA.tangExports || []).includes(cid)) return;
    App.ui.tangForm = { commodityId: cid, qty: 5 };
    App.openModal(tangModalHtml());
  };
  App.actions['tang-qty-frac'] = function (el) {
    const f = App.ui.tangForm; if (!f) return;
    f.qty = Math.max(0.01, (Number(f.qty) || 0) + (Number(el.dataset.frac) || 0));
    App.mountModal(tangModalHtml());
  };
  App.inputs['tang-qty'] = function (el) {
    const f = App.ui.tangForm; if (!f) return;
    f.qty = Number(el.value);
    refreshTangModal();
  };
  App.actions['confirm-tang'] = function () {
    const st = App.state, f = App.ui.tangForm;
    if (!f) return;
    const r = S.opBuyTang(st, f.commodityId, Number(f.qty), Math.random);
    if (!r.ok) { App.toast(r.error, 'bad'); return; }
    const c = F.commodity(f.commodityId);
    App.closeModal();
    App.commit('Đã mua ' + qty(r.quote.qty) + ' ' + c.unit + ' ' + c.name.toLowerCase() + ' với ' + money(r.quote.total) + '; kho nhận sáng ngày ' + r.quote.arriveDay + '.', 'good');
  };

  App.actions['open-guild'] = function (el) {
    const st = App.state;
    const buyer = (st.guildBuyers || []).find(b => b.id === el.dataset.buyer);
    if (!buyer) return;
    const max = Math.min(guildRemaining(buyer), F.inventoryStats(st, buyer.commodityId).qty);
    if (!(max > 0)) { App.toast('Chưa có đủ hàng trong kho cho thương hội này.', 'warn'); return; }
    App.ui.guildForm = { buyerId: buyer.id, qty: Math.min(max, Math.max(1, Math.floor(max))) };
    App.openModal(guildModalHtml());
  };
  App.actions['guild-qty-frac'] = function (el) {
    const f = App.ui.guildForm; if (!f) return;
    const st = App.state;
    const buyer = (st.guildBuyers || []).find(b => b.id === f.buyerId); if (!buyer) return;
    const max = Math.min(guildRemaining(buyer), F.inventoryStats(st, buyer.commodityId).qty);
    const frac = Number(el.dataset.frac) || 1;
    f.qty = Math.max(1, Math.min(max, Math.round(max * frac)));
    f.qty = Math.min(max, f.qty);
    App.mountModal(guildModalHtml());
  };
  App.inputs['guild-qty'] = function (el) {
    const f = App.ui.guildForm; if (!f) return;
    f.qty = Number(el.value);
    refreshGuildModal();
  };
  App.actions['confirm-guild'] = function () {
    const st = App.state, f = App.ui.guildForm;
    if (!f) return;
    const buyer = (st.guildBuyers || []).find(b => b.id === f.buyerId);
    if (!buyer) { App.closeModal(); return; }
    const r = S.opSellGuild(st, buyer.id, Number(f.qty), Math.random);
    if (!r.ok) { App.toast(r.error, 'bad'); return; }
    const c = F.commodity(buyer.commodityId);
    App.closeModal();
    App.commit('Đã bán ' + qty(r.quote.qty) + ' ' + c.unit + ' ' + c.name.toLowerCase() + ' cho ' + buyer.name + ', thực thu ' + money(r.quote.net) + ', lãi gộp ' + signedMoney(r.profit) + '.', r.profit >= 0 ? 'good' : 'warn');
  };

  /* ===== Gắn đè các view dùng chung cho tuyến phụ ===== */
  const baseOverview = App.views.overview;
  App.views.overview = function () { return isSide(App.state) ? sideOverview() : baseOverview(); };
  App.views.warehouse = function () { return isSide(App.state) ? sideWarehouse() : baseWarehouse(); };
  App.views.ho = function () {
    if (!isSide(App.state)) return '';
    return hoView();
  };
  App.views.guild = function () {
    if (!isSide(App.state)) return '';
    return guildView();
  };
})();
