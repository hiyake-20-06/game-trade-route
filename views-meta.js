/* Biểu đồ SVG nội tuyến, thẻ mục tiêu, thành tựu & ghi chú áp lực thị trường (v3.0). */
(function () {
  'use strict';
  const App = window.App, F = App.F, DATA = App.DATA;
  const { esc, money, qty } = App.H;

  const meta = App.meta = App.meta || {};

  /* ===== Sparkline SVG thuần ===== */
  meta.svgSparkline = function (values, opts) {
    opts = opts || {};
    const width = opts.width || 120;
    const height = opts.height || 32;
    const pad = opts.pad != null ? opts.pad : 4;
    const cls = opts.className || '';
    const stroke = opts.stroke || 'var(--jade)';
    const fill = opts.fill || stroke;
    const label = opts.label || 'Biểu đồ xu hướng';
    const arr = (Array.isArray(values) ? values : []).map(Number).filter(v => isFinite(v));
    if (!arr.length) return `<span class="spark-empty" title="${esc(label)}">—</span>`;
    const showMinMax = opts.showMinMax !== false && !opts.hideMinMax;
    let min = Math.min.apply(null, arr), max = Math.max.apply(null, arr);
    if (min === max) { min -= 1; max += 1; }
    const left = pad + (showMinMax ? 18 : 0);
    const right = width - pad;
    const top = pad + (showMinMax ? 2 : 0);
    const bottom = height - pad;
    const innerW = Math.max(1, right - left);
    const innerH = Math.max(1, bottom - top);
    const n = arr.length;
    const pts = arr.map((v, i) => {
      const x = n === 1 ? left + innerW / 2 : left + innerW * i / (n - 1);
      const y = bottom - ((v - min) / (max - min)) * innerH;
      return [Math.round(x * 100) / 100, Math.round(y * 100) / 100];
    });
    const poly = pts.map(p => p[0] + ',' + p[1]).join(' ');
    const area = n > 1 ? `${left},${bottom} ${poly} ${right},${bottom}` : '';
    const last = pts[pts.length - 1];
    const rawVals = arr.slice();
    const rawMin = Math.min.apply(null, rawVals), rawMax = Math.max.apply(null, rawVals);
    const fmtV = opts.format || (v => qty(v));
    const minMaxTxt = showMinMax
      ? `<text x="1" y="${top + 6}" class="spark-label">${esc(fmtV(rawMax))}</text><text x="1" y="${bottom + 1}" class="spark-label">${esc(fmtV(rawMin))}</text>`
      : '';
    const areaSvg = n > 1 ? `<polygon points="${area}" fill="${fill}" opacity=".12"/>` : '';
    return `<svg class="sparkline ${esc(cls)}" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" preserveAspectRatio="none" role="img" aria-label="${esc(label)}">
      <title>${esc(label)}: ${esc(fmtV(rawMin))} → ${esc(fmtV(rawMax))}</title>
      ${areaSvg}${minMaxTxt}
      <polyline points="${poly}" fill="none" stroke="${stroke}" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
      <circle cx="${last[0]}" cy="${last[1]}" r="2.1" fill="${stroke}"/>
    </svg>`;
  };

  meta.priceSparkline = function (state, regionId, commodityId, opts) {
    const hist = (state && state.priceHistory) || [];
    const vals = hist.map(h => h && h.prices && h.prices[regionId] && h.prices[regionId][commodityId]).filter(v => v != null);
    return meta.svgSparkline(vals, Object.assign({
      width: 96, height: 26, pad: 3, hideMinMax: true, className: 'price-spark',
      label: 'Diễn biến giá ' + (F.commodity(commodityId) ? F.commodity(commodityId).name : commodityId),
      format: v => v + ' t',
    }, opts || {}));
  };

  meta.assetChartHtml = function (state) {
    const reports = (state && state.reports) || [];
    const recent = reports.slice(-10);
    const vals = recent.map(r => r.assetsEnd);
    const head = `<div class="asset-chart-head"><div><strong>Biểu đồ tài sản cuối ngày</strong><span class="hint">${recent.length ? recent.length + ' phiên gần nhất' : 'chưa có phiên nào'}</span></div>${vals.length ? `<span class="asset-chart-last">Hiện tại: <b>${money(F.totalAssetsSnapshot(state))}</b></span>` : ''}</div>`;
    if (!vals.length) return `<div class="asset-chart empty">${head}<p class="hint">Chưa có dữ liệu biểu đồ — kết thúc ngày đầu tiên để bắt đầu theo dõi tổng tài sản.</p></div>`;
    const svg = meta.svgSparkline(vals, {
      width: 320, height: 68, pad: 5, className: 'asset-spark', stroke: 'var(--vermilion)', fill: 'var(--vermilion)',
      label: 'Tổng tài sản cuối ngày', format: v => money(v),
    });
    return `<div class="asset-chart">${head}<div class="asset-chart-svg">${svg}</div></div>`;
  };

  /* ===== Áp lực tăng trưởng nhẹ ===== */
  meta.pressureBanner = function (info) {
    if (!info) return '';
    if (info.active) {
      return `<div class="pressure-note active"><span class="pressure-han">壓</span><div><strong>${esc(info.label || 'Áp lực thị trường')} đang áp dụng</strong><p>${esc(info.reason || '')}${info.rivalGuestFactor && info.rivalGuestFactor < 1 ? ' Lượng khách dự kiến ×' + info.rivalGuestFactor + '.' : ''}</p></div></div>`;
    }
    const cur = info.current || 0, th = info.threshold || 0;
    const near = th > 0 && cur >= th * (info.pathId === 'tavern' ? 0.88 : 0.85);
    if (near) {
      const gap = Math.max(0, th - cur);
      const gapTxt = info.pathId === 'tavern' ? Math.ceil(gap) + ' điểm danh tiếng' : money(gap) + ' tài sản';
      return `<div class="pressure-note near"><span class="pressure-han">近</span><div><strong>Sắp chạm ngưỡng ${esc((info.label || '').toLowerCase())}</strong><p>Còn cách ngưỡng ${money ? '' : ''}${esc(gapTxt)}. Khi vượt ngưỡng sẽ phát sinh phí ${money(info.fee || 0)}/ngày${info.pathId === 'tavern' ? ' và đối thủ cạnh tranh làm giảm lượt khách còn 88%' : ''}.</p></div></div>`;
    }
    return '';
  };
  meta.pressureNoteFor = function (state) { return meta.pressureBanner(F.pressureInfo(state)); };

  /* ===== Mục tiêu ván chơi ===== */
  function goalValueText(g) {
    const isMoney = /asset|guild|rev/.test(g.id);
    const cur = isMoney ? money(g.current) : qty(g.current);
    const tgt = isMoney ? money(g.target) : qty(g.target);
    return cur + ' / ' + tgt;
  }
  meta.goalValueText = goalValueText;

  meta.goalsCard = function (state) {
    const goals = F.goalsFor(state || App.state);
    const done = goals.filter(g => g.done).length;
    const rows = goals.map(g => {
      return `<div class="goal-row ${g.done ? 'done' : ''}">
        <span class="goal-check" aria-hidden="true">${g.done ? '✓' : '○'}</span>
        <div class="goal-body">
          <div class="goal-line"><strong>${esc(g.label)}</strong><span class="goal-num">${esc(goalValueText(g))}</span></div>
          <div class="goal-desc">${esc(g.desc)}</div>
          <div class="goal-bar">${App.H.bar(g.current, Math.max(1, g.target), g.done ? 'good' : 'gold', g.label)}</div>
        </div>
      </div>`;
    }).join('');
    return `<section class="card goals-card">
      <div class="card-head"><div><div class="eyebrow">目標 · MỤC TIÊU VÁN</div><h3>Mục tiêu con đường ${esc((App.path() || {}).name || '')}</h3></div><span class="chip ${done === goals.length ? 'good' : 'gold'}">${done}/${goals.length} hoàn thành</span></div>
      <p class="hint">Mục tiêu tính riêng cho ván này theo con đường đã chọn. Hoàn thành để định hướng vòng chơi — không giới hạn thời gian.</p>
      <div class="goal-list">${rows}</div>
    </section>`;
  };

  /* ===== Thành tựu ===== */
  meta.achievementsModalHtml = function () {
    const state = App.state;
    const profile = App.profile || { achievements: {}, pathsPlayed: [] };
    const list = F.achievementList(state, profile);
    const got = list.filter(a => a.done).length;
    const goals = state ? F.goalsFor(state) : [];
    const goalsHtml = state ? `<div class="ach-goals"><h3>Mục tiêu ván hiện tại</h3><div class="goal-list compact">${goals.map(g => `<div class="goal-row ${g.done ? 'done' : ''}"><span class="goal-check">${g.done ? '✓' : '○'}</span><div class="goal-body"><div class="goal-line"><strong>${esc(g.label)}</strong><span class="goal-num">${esc(goalValueText(g))}</span></div></div></div>`).join('')}</div></div>` : '';
    const grid = list.map(a => {
      const when = profile.achievements && profile.achievements[a.id];
      return `<div class="ach-card ${a.done ? 'done' : 'locked'}">
        <span class="ach-seal">${esc(a.han || '功')}</span>
        <div class="ach-body">
          <strong>${esc(a.name)}</strong>
          <p>${esc(a.desc)}</p>
          <span class="chip ${a.done ? 'good' : 'muted'}">${a.done ? 'Đã mở khóa' + (typeof when === 'string' ? ' · ' + esc(when.slice(0, 10)) : '') : 'Chưa mở khóa'}</span>
        </div>
      </div>`;
    }).join('');
    const played = ['trade', 'tavern', 'side'].map(id => {
      const p = F.pathInfo(id) || {};
      const ok = (profile.pathsPlayed || []).includes(id);
      return `<span class="chip ${ok ? 'jade' : 'muted'}">${esc(p.han || '')} ${esc(p.name || id)} ${ok ? '✓' : '·'}</span>`;
    }).join(' ');
    return `<div class="modal-head">
        <div class="eyebrow">功 · THÀNH TỰU XUYÊN VÁN &amp; MỤC TIÊU</div>
        <h2>Hành trình chưởng quầy</h2>
        <p class="hint">Thành tựu được ghi nhớ trên máy qua mọi ván và mọi ô lưu: <strong>${got}/${list.length}</strong> đã mở khóa.</p>
        <div class="ach-paths">${played}</div>
      </div>
      ${goalsHtml}
      <div class="ach-section"><h3>Thành tựu (${got}/${list.length})</h3><div class="ach-grid">${grid}</div></div>
      <div class="modal-actions center"><button class="btn primary" data-action="close-modal">Đã rõ</button></div>`;
  };

  meta.pressureInfos = function () { return DATA.growthPressure || {}; };
})();
