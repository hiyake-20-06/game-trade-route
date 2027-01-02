/* Lõi giao diện: ô lưu, hồ sơ thành tựu, điều hướng, render, modal, toast, sự kiện. */
(function () {
  'use strict';
  const E = window.Engine, S = window.Sim, DATA = window.GAME_DATA, F = E.fn, fmt = F.fmt;
  const SLOT_COUNT = 3;
  const SLOT_PREFIX = 'thuonglo_v30_slot_';
  const ACTIVE_SLOT_KEY = 'thuonglo_v30_active_slot';
  const PROFILE_KEY = 'thuonglo_v30_profile';
  /* Khóa bản 2.0 chỉ đọc để nâng cấp ván cũ; mọi lần lưu mới ghi vào khóa 3.0. */
  const LEGACY_KEYS = {
    slotPrefix: 'thuonglo_v20_slot_', activeSlot: 'thuonglo_v20_active_slot', profile: 'thuonglo_v20_profile',
  };

  const App = {
    state: null, profile: null, views: {}, actions: {}, changes: {}, inputs: {}, afterRender: {},
    ui: {
      screen: 'slots', slot: null, pendingImport: null,
      tab: 'overview', offerFilter: 'all', transport: null, marketCommodity: 'gao',
      localQty: null, restaurantTab: 'ops', reportDay: null, reportHistoryOpen: false,
      modal: null, modalContext: null,
    },
  };
  window.App = App;
  App.E = E; App.S = S; App.DATA = DATA; App.F = F;

  /* ===== Tiện ích ===== */
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (n) => fmt.money(n);
  const moneyShort = (n) => fmt.moneyShort(n);
  const qty = (n) => fmt.qty(n);
  const signedMoney = (n) => (n > 0 ? '+' : '') + fmt.money(n);
  const pct = (x, d) => (x * 100).toFixed(d == null ? 1 : d) + '%';
  const clsSign = (n) => n > 0 ? 'good' : n < 0 ? 'bad' : 'muted';
  function bar(value, max, cls, label) {
    const p = max > 0 ? Math.max(0, Math.min(100, value / max * 100)) : 0;
    return `<div class="bar ${cls || ''}" role="progressbar" aria-valuenow="${Math.round(value)}" aria-valuemin="0" aria-valuemax="${Math.round(max)}" title="${esc(label || Math.round(value) + '/' + Math.round(max))}"><span style="width:${p}%"></span></div>`;
  }
  function barTone(v) { return v >= 70 ? 'good' : v >= 40 ? 'gold' : 'bad'; }
  function chip(text, cls) { return `<span class="chip ${cls || ''}">${esc(text)}</span>`; }
  function hanBadge(id, extraCls) {
    const c = F.commodity(id);
    if (!c) return '';
    return `<span class="han-badge ${extraCls || ''}" style="--c:${c.color}">${esc(c.han)}</span>`;
  }
  function repName(k) {
    return ({ merchant: 'Uy tín thương nhân', payment: 'Uy tín thanh toán', delivery: 'Uy tín giao hàng', farmers: 'Uy tín với nông dân', government: 'Uy tín với quan phủ', carriers: 'Uy tín với người vận chuyển', ho: 'Uy tín Hồ thương' })[k] || k;
  }
  function dateLabel(iso) {
    if (!iso) return '';
    try { const d = new Date(iso); return isNaN(d.getTime()) ? '' : d.toLocaleString('vi-VN'); } catch (e) { return ''; }
  }
  App.H = { esc, money, moneyShort, qty, signedMoney, pct, clsSign, bar, barTone, chip, hanBadge, repName };

  /* ===== Hồ sơ thành tựu (xuyên ván) ===== */
  function loadProfile() {
    const def = { version: DATA.version, achievements: {}, pathsPlayed: [] };
    for (const key of [PROFILE_KEY, LEGACY_KEYS.profile]) {
      try {
        const raw = localStorage.getItem(key);
        if (!raw) continue;
        const p = JSON.parse(raw);
        if (p && typeof p === 'object') {
          return {
            version: DATA.version,
            achievements: p.achievements && typeof p.achievements === 'object' ? p.achievements : {},
            pathsPlayed: Array.isArray(p.pathsPlayed) ? p.pathsPlayed.filter(x => typeof x === 'string') : [],
          };
        }
      } catch (e) { /* thử khóa kế tiếp */ }
    }
    return def;
  }
  function saveProfile() {
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(App.profile));
      localStorage.removeItem(LEGACY_KEYS.profile);
    } catch (e) { /* bỏ qua */ }
  }
  App.saveProfile = saveProfile;

  /* ===== Ba ô lưu ===== */
  function slotKey(n) { return SLOT_PREFIX + n; }
  function legacySlotKey(n) { return LEGACY_KEYS.slotPrefix + n; }
  function validSlotNumber(n) { return Number.isInteger(n) && n >= 1 && n <= SLOT_COUNT; }
  function emptyBranchStore() {
    return { covenants: [], cooldowns: {}, history: [], totalSigned: 0, totalClosed: 0, totalBreached: 0 };
  }
  function normalizeState(s) {
    if (!s || typeof s !== 'object') return null;
    // Chấp nhận bản lưu 2.0.0 để nâng cấp tại chỗ; các phiên bản khác bị từ chối.
    if (s.version !== DATA.version && s.version !== '2.0.0') return null;
    if (!s.path || !F.pathInfo(s.path)) return null;
    if (!s.inventory || typeof s.inventory !== 'object' || !Array.isArray(s.reports)) return null;
    if (!s.restaurant || !s.warehouse || !s.reputation) return null;
    s.version = DATA.version;
    // tương thích bản lưu 2.0.0 thiếu vài mảng mới
    if (!Array.isArray(s.offers)) s.offers = [];
    if (!Array.isArray(s.hoOffers)) s.hoOffers = [];
    if (!Array.isArray(s.guildBuyers)) s.guildBuyers = [];
    if (!Array.isArray(s.priceHistory)) s.priceHistory = [];
    if (!Array.isArray(s.deliveries)) s.deliveries = [];
    if (!Array.isArray(s.shipments)) s.shipments = [];
    if (!Array.isArray(s.pending)) s.pending = [];
    if (!Array.isArray(s.shipmentsHistory)) s.shipmentsHistory = [];
    if (!Array.isArray(s.brews)) s.brews = [];
    if (!Array.isArray(s.wines)) s.wines = [];
    if (!Array.isArray(s.customers)) s.customers = [];
    if (!Array.isArray(s.log)) s.log = [];
    if (!Array.isArray(s.reports)) s.reports = [];
    if (s.reputation.ho == null) s.reputation.ho = (DATA.ho && DATA.ho.repStart) || 30;
    const defStats = {
      hoBuys: 0, hoBarters: 0, hoBoughtQty: 0, tangBuys: 0, guildRevenue: 0, guildSales: 0, brewsStarted: 0,
      branchesSigned: 0, branchRevenue: 0, branchBrandFees: 0, branchNights: 0,
    };
    s.stats = Object.assign(defStats, s.stats || {});
    if (!s.branches || typeof s.branches !== 'object') s.branches = emptyBranchStore();
    const b = s.branches;
    if (!Array.isArray(b.covenants)) b.covenants = [];
    if (!Array.isArray(b.history)) b.history = [];
    if (!b.cooldowns || typeof b.cooldowns !== 'object') b.cooldowns = {};
    if (typeof b.totalSigned !== 'number') b.totalSigned = 0;
    if (typeof b.totalClosed !== 'number') b.totalClosed = 0;
    if (typeof b.totalBreached !== 'number') b.totalBreached = 0;
    for (const cov of b.covenants) {
      if (!cov || typeof cov !== 'object') continue;
      cov.deposit = Math.round(cov.deposit || 0);
      cov.depositHeld = Math.round(cov.depositHeld || 0);
      cov.strikes = Math.max(0, Math.round(cov.strikes || 0));
      if (cov.active !== false) cov.active = true;
    }
    if (s.lastEndDay) {
      if (!Array.isArray(s.lastEndDay.arrivedDeliveries)) s.lastEndDay.arrivedDeliveries = [];
      if (!Array.isArray(s.lastEndDay.branchEvents)) s.lastEndDay.branchEvents = [];
    }
    return s;
  }
  App.normalizeState = normalizeState;
  function readStoredSlot(n) {
    if (!validSlotNumber(n)) return null;
    for (const key of [slotKey(n), legacySlotKey(n)]) {
      try {
        const raw = localStorage.getItem(key);
        if (!raw) continue;
        const obj = JSON.parse(raw);
        const st = normalizeState(obj && obj.state ? obj.state : null);
        if (!st) continue;
        return { version: (obj && obj.version) || DATA.version, savedAt: obj && obj.savedAt, state: st };
      } catch (e) { /* thử khóa kế tiếp */ }
    }
    return null;
  }
  function readSlot(n) { return readStoredSlot(n); }
  function writeSlot(n, state) {
    if (!validSlotNumber(n) || !state) return false;
    try {
      const rec = { version: DATA.version, savedAt: new Date().toISOString(), state };
      localStorage.setItem(slotKey(n), JSON.stringify(rec));
      // Đã lưu sang khóa 3.0: xóa bản sao 2.0 của cùng ô để tránh hồi sinh ván cũ khi xóa ô.
      try { localStorage.removeItem(legacySlotKey(n)); } catch (e2) { /* bỏ qua */ }
      return true;
    } catch (e) { return false; }
  }
  function save() {
    if (!App.state || !validSlotNumber(App.ui.slot)) return;
    writeSlot(App.ui.slot, App.state);
    try {
      localStorage.setItem(ACTIVE_SLOT_KEY, String(App.ui.slot));
      localStorage.removeItem(LEGACY_KEYS.activeSlot);
    } catch (e) { /* bỏ qua */ }
  }
  App.save = save;
  App.buildSlotExport = function (n) {
    const rec = readSlot(n);
    if (!rec) return null;
    return JSON.stringify({ version: DATA.version, savedAt: new Date().toISOString(), state: rec.state }, null, 2);
  };
  function loadActiveSlot() {
    try {
      let n = parseInt(localStorage.getItem(ACTIVE_SLOT_KEY) || '0', 10);
      if (!validSlotNumber(n)) n = parseInt(localStorage.getItem(LEGACY_KEYS.activeSlot) || '0', 10);
      if (!validSlotNumber(n)) return null;
      const rec = readSlot(n);
      if (!rec) { localStorage.removeItem(ACTIVE_SLOT_KEY); return null; }
      return { slot: n, state: rec.state };
    } catch (e) { return null; }
  }
  function removeStoredSlot(n) {
    try { localStorage.removeItem(slotKey(n)); localStorage.removeItem(legacySlotKey(n)); } catch (e) { /* bỏ qua */ }
    try {
      if (parseInt(localStorage.getItem(ACTIVE_SLOT_KEY) || '0', 10) === n) localStorage.removeItem(ACTIVE_SLOT_KEY);
      if (parseInt(localStorage.getItem(LEGACY_KEYS.activeSlot) || '0', 10) === n) localStorage.removeItem(LEGACY_KEYS.activeSlot);
    } catch (e2) { /* bỏ qua */ }
  }

  function resetUi() {
    App.ui.tab = 'overview'; App.ui.offerFilter = 'all'; App.ui.transport = null;
    App.ui.marketCommodity = 'gao'; App.ui.localQty = null; App.ui.restaurantTab = 'ops';
    App.ui.reportDay = null; App.ui.reportHistoryOpen = false;
  }
  App.path = function () {
    if (!App.state) return null;
    return F.pathInfo(App.state.path) || DATA.paths[0];
  };
  App.allowed = function (tab) {
    const p = App.path();
    return !p || p.tabs.indexOf(tab) !== -1;
  };
  App.isMorning = function () { return !!App.state && (App.state.phase || 'morning') === 'morning'; };

  /* ===== Thành tựu ===== */
  App.checkAchievements = function () {
    if (!App.state) return [];
    if (!App.profile) App.profile = loadProfile();
    let profileChanged = false;
    const p = App.profile;
    if (p.pathsPlayed.indexOf(App.state.path) === -1) { p.pathsPlayed.push(App.state.path); profileChanged = true; }
    const list = F.achievementList(App.state, p);
    const newly = [];
    for (const a of list) {
      if (a.done && !p.achievements[a.id]) {
        p.achievements[a.id] = new Date().toISOString();
        newly.push(a);
        profileChanged = true;
      }
    }
    if (profileChanged) saveProfile();
    if (newly.length) {
      const names = newly.map(a => a.name).join(', ');
      toast((newly.length > 1 ? 'Thành tựu mới (' + newly.length + '): ' : 'Thành tựu mới: ') + names, 'good');
    }
    return newly;
  };

  function startNewInSlot(n) {
    if (!validSlotNumber(n)) return;
    App.ui.slot = n;
    App.state = null;
    App.ui.screen = 'path';
    removeStoredSlot(n);
    resetUi();
    closeModal();
    render({ keepScroll: false });
  }
  App.startPath = function (pathId) {
    const info = F.pathInfo(pathId);
    if (!info || info.locked) return;
    if (!validSlotNumber(App.ui.slot)) {
      App.ui.screen = 'slots'; closeModal(); render({ keepScroll: false });
      toast('Hãy chọn một ô lưu trước khi bắt đầu con đường.', 'warn');
      return;
    }
    App.state = S.createGame(Math.random, pathId);
    App.ui.screen = 'game';
    resetUi();
    closeModal();
    if (!App.profile) App.profile = loadProfile();
    if (App.profile.pathsPlayed.indexOf(pathId) === -1) { App.profile.pathsPlayed.push(pathId); saveProfile(); }
    save();
    App.checkAchievements();
    render({ keepScroll: false });
    toast('Bắt đầu con đường ' + info.name + '. Hai con đường còn lại đã khóa.', 'good');
  };
  App.newGame = function () {
    const n = App.ui.slot;
    if (validSlotNumber(n)) {
      removeStoredSlot(n);
    }
    App.state = null;
    App.ui.screen = 'path';
    resetUi();
    closeModal();
    render({ keepScroll: false });
  };
  App.setTab = function (tab) {
    if (!App.allowed(tab)) {
      const p = App.path();
      const label = ({ buy: 'Chợ nông dân', transport: 'Vận chuyển xa', market: 'Chợ bán', restaurant: 'Tửu lầu & nấu rượu', ho: 'Chợ Hồ thương', guild: 'Thương hội người Hồ' })[tab] || tab;
      toast(label + ' đã khóa theo con đường ' + (p ? p.name : '') + '.', 'warn');
      return;
    }
    if (tab === 'report' && App.ui.tab !== 'report') App.ui.reportDay = null;
    App.ui.tab = tab;
    render({ keepScroll: false });
  };

  /* ===== Modal & toast ===== */
  function openModal(html, ctx) {
    App.ui.modalContext = ctx || null;
    const root = document.getElementById('modal-root');
    root.innerHTML = `<div class="modal-overlay" data-action="overlay-close"><div class="modal-card" role="dialog" aria-modal="true"><button class="modal-x" data-action="close-modal" aria-label="Đóng">×</button>${html}</div></div>`;
    document.body.classList.add('modal-open');
  }
  function mountModal(html) {
    const card = document.querySelector('#modal-root .modal-card');
    if (!card) return;
    const x = card.querySelector('.modal-x');
    card.innerHTML = (x ? x.outerHTML : '') + html;
  }
  function closeModal() {
    const root = document.getElementById('modal-root');
    if (root) root.innerHTML = '';
    document.body.classList.remove('modal-open');
    App.ui.modalContext = null;
  }
  App.openModal = openModal; App.mountModal = mountModal; App.closeModal = closeModal;
  App.actions['close-modal'] = closeModal;
  App.actions['overlay-close'] = function (el, e) { if (e.target === el) closeModal(); };

  App.actions['choose-path'] = function (el) {
    const p = F.pathInfo(el.dataset.path);
    if (!p || p.locked) return;
    const others = DATA.paths.filter(x => x.id !== p.id);
    App.openModal(`
      <div class="modal-head center">
        <div class="eyebrow">擇路 · XÁC NHẬN CON ĐƯỜNG</div>
        <h2><span class="path-seal inline">${p.han}</span> ${esc(p.name)}</h2>
        <p class="hint">${esc(p.desc)} Lựa chọn này không thể đổi trong ván chơi${validSlotNumber(App.ui.slot) ? ' (ô lưu ' + App.ui.slot + ')' : ''}.</p>
      </div>
      <div class="path-confirm">
        <div class="path-lock-box good"><strong>Mở khóa</strong><ul>${p.unlocks.map(u => `<li>${esc(u)}</li>`).join('')}</ul></div>
        <div class="path-lock-box bad"><strong>Hai con đường kia bị khóa</strong><ul>${others.map(o => `<li>${esc(o.name)} — ${o.locked ? esc(o.lockedNote || 'chưa mở khóa') : 'khóa ' + o.locks.map(x => x.toLowerCase()).join(', ')}</li>`).join('')}</ul></div>
      </div>
      <div class="modal-actions center">
        <button class="btn ghost" data-action="close-modal">Chọn lại</button>
        <button class="btn primary" data-action="confirm-path" data-path="${p.id}">Bắt đầu con đường này</button>
      </div>`);
  };
  App.actions['confirm-path'] = function (el) { App.startPath(el.dataset.path); };

  function toast(text, type) {
    const root = document.getElementById('toast-root');
    if (!root) return;
    const div = document.createElement('div');
    div.className = 'toast ' + (type || 'info');
    div.textContent = text;
    root.appendChild(div);
    while (root.children.length > 4) root.removeChild(root.firstChild);
    setTimeout(() => { div.classList.add('out'); setTimeout(() => div.remove(), 320); }, 3400);
  }
  App.toast = toast;

  /* ===== Màn hình ô lưu ===== */
  function slotScreenHtml() {
    const cards = [];
    for (let n = 1; n <= SLOT_COUNT; n++) {
      const rec = readSlot(n);
      if (rec) {
        const st = rec.state, info = F.pathInfo(st.path) || DATA.paths[0];
        const assetsVal = S.assets(st);
        const season = F.getSeason(st.day);
        const saved = dateLabel(rec.savedAt);
        const active = App.ui.slot === n;
        cards.push(`<article class="slot-card ${active ? 'current' : ''}" data-slot="${n}">
          <div class="slot-head"><span class="slot-no">Ô LƯU ${n}</span>${active ? '<span class="chip gold">Đang chọn</span>' : ''}</div>
          <div class="slot-path"><span class="path-seal inline">${esc(info.han)}</span><div><strong>${esc(info.name)}</strong><div class="slot-meta">Ngày ${st.day} · Mùa ${esc(season.name)} · Năm ${F.getYear(st.day)}</div></div></div>
          <div class="slot-stats">
            <div><span>Tiền mặt</span><strong>${money(st.cash)}</strong></div>
            <div><span>Tổng tài sản</span><strong>${money(assetsVal)}</strong></div>
          </div>
          <div class="slot-saved">${saved ? 'Lưu lúc ' + esc(saved) : 'Bản lưu cũ'} · v${esc(rec.version || DATA.version)}${st.branches && st.branches.covenants && st.branches.covenants.length ? ' · ' + st.branches.covenants.length + ' chi nhánh' : ''}</div>
          <div class="slot-actions">
            <button class="btn primary" data-action="select-slot" data-slot="${n}">Chơi tiếp →</button>
            <button class="btn ghost small" data-action="export-slot" data-slot="${n}">Xuất JSON</button>
            <button class="btn ghost small" data-action="new-save-slot" data-slot="${n}">Ván mới</button>
            <button class="btn ghost small danger" data-action="ask-delete-slot" data-slot="${n}">Xóa</button>
          </div>
        </article>`);
      } else {
        const active = App.ui.slot === n;
        cards.push(`<article class="slot-card empty ${active ? 'current' : ''}" data-slot="${n}">
          <div class="slot-head"><span class="slot-no">Ô LƯU ${n}</span></div>
          <div class="slot-empty"><span class="slot-empty-seal">空</span><strong>Chưa có bản lưu</strong><p>Bắt đầu một ván mới trong ô này và chọn một trong ba con đường.</p></div>
          <div class="slot-actions">
            <button class="btn primary" data-action="select-slot" data-slot="${n}">Chơi ở ô này →</button>
          </div>
        </article>`);
      }
    }
    const p = App.profile || loadProfile();
    const achCount = DATA.achievements.filter(a => p.achievements && p.achievements[a.id]).length;
    const pathsDone = ['trade', 'tavern', 'side'].filter(id => (p.pathsPlayed || []).includes(id)).length;
    return `<section class="slots-screen">
      <header class="slots-hero">
        <div class="brand-seal big" aria-hidden="true">商</div>
        <div class="eyebrow">THƯƠNG LỘ THỜI ĐƯỜNG · BẢN 3.0 · BA Ô LƯU</div>
        <h1>Chọn ô lưu của bạn</h1>
        <p>Mỗi ván chơi nằm gọn trong một ô lưu riêng, tự động lưu trên máy sau mỗi thao tác. Bạn có thể xuất bản lưu ra tệp JSON, nhập lại từ tệp, hoặc đổi ô lưu bất cứ lúc nào. <strong>Thành tựu và hành trình ba con đường</strong> được ghi nhớ xuyên ván trên cùng máy. Bản lưu 2.0 được tự động nâng cấp khi mở.</p>
        <div class="slots-profile-line">
          <span class="chip gold">Thành tựu ${achCount}/${DATA.achievements.length}</span>
          <span class="chip jade">Đã trải nghiệm ${pathsDone}/3 con đường</span>
          <span class="chip">Bản ${esc(DATA.version)}</span>
        </div>
      </header>
      <div class="slot-grid">${cards.join('')}</div>
      <div class="slots-foot">
        <button class="btn ghost" data-action="pick-import-save">⇪ Nhập bản lưu từ tệp JSON</button>
        <input type="file" id="import-save-file" accept=".json,application/json" data-change="import-save-file" class="sr-only" tabindex="-1" aria-hidden="true">
        <p class="hint">Tệp xuất ra là JSON chuẩn của bản ${esc(DATA.version)}; nhập vào ô trống hoặc ghi đè ô đã có. Dữ liệu chỉ nằm trong trình duyệt của bạn — game chơi hoàn toàn offline.</p>
      </div>
    </section>`;
  }
  function renderSlots() {
    document.body.classList.add('pre-game');
    const nav = document.getElementById('nav'), top = document.getElementById('topbar');
    if (nav) nav.innerHTML = '';
    if (top) top.innerHTML = '';
    document.getElementById('view').innerHTML = slotScreenHtml();
    window.scrollTo(0, 0);
  }
  function pickSlot(n) { return readSlot(n); }
  App.actions['select-slot'] = function (el) {
    const n = parseInt(el.dataset.slot, 10);
    if (!validSlotNumber(n)) return;
    const rec = pickSlot(n);
    if (!rec) { startNewInSlot(n); return; }
    App.ui.slot = n;
    App.state = rec.state;
    App.ui.screen = 'game';
    resetUi();
    save();
    closeModal();
    App.checkAchievements();
    render({ keepScroll: false });
  };
  App.actions['new-save-slot'] = function (el) {
    const n = parseInt(el.dataset.slot, 10);
    if (!validSlotNumber(n)) return;
    const rec = readSlot(n);
    if (!rec) { startNewInSlot(n); return; }
    const info = F.pathInfo(rec.state.path) || DATA.paths[0];
    App.openModal(`<div class="modal-head"><div class="eyebrow">VÁN MỚI · Ô LƯU ${n}</div><h2>Ghi đè bản lưu hiện tại?</h2></div>
      <p class="hint">Ô lưu ${n} đang chứa ván <strong>${esc(info.name)}</strong> ngày ${rec.state.day}. Bắt đầu ván mới sẽ <strong>xóa vĩnh viễn</strong> bản lưu này. Các ô lưu khác không bị ảnh hưởng.</p>
      <div class="modal-actions center">
        <button class="btn ghost" data-action="close-modal">Giữ lại</button>
        <button class="btn primary danger" data-action="confirm-slot-new" data-slot="${n}">Xóa ô này & chọn con đường</button>
      </div>`);
  };
  App.actions['confirm-slot-new'] = function (el) {
    const n = parseInt(el.dataset.slot, 10);
    if (validSlotNumber(n)) startNewInSlot(n);
  };
  App.actions['ask-delete-slot'] = function (el) {
    const n = parseInt(el.dataset.slot, 10);
    if (!validSlotNumber(n)) return;
    const rec = readSlot(n);
    if (!rec) return;
    App.openModal(`<div class="modal-head"><div class="eyebrow">XÓA BẢN LƯU · Ô ${n}</div><h2>Xóa vĩnh viễn ô lưu ${n}?</h2></div>
      <p class="hint">Bản lưu ván <strong>${esc((F.pathInfo(rec.state.path) || {}).name || '')}</strong> ngày ${rec.state.day} sẽ bị xóa khỏi máy. Không thể hoàn tác.</p>
      <div class="modal-actions center">
        <button class="btn ghost" data-action="close-modal">Giữ lại</button>
        <button class="btn primary danger" data-action="confirm-delete-slot" data-slot="${n}">Xóa ô lưu này</button>
      </div>`);
  };
  App.actions['confirm-delete-slot'] = function (el) {
    const n = parseInt(el.dataset.slot, 10);
    if (!validSlotNumber(n)) return;
    removeStoredSlot(n);
    if (App.ui.slot === n) App.ui.slot = null;
    closeModal();
    render({ keepScroll: false });
    toast('Đã xóa ô lưu ' + n + '.', 'info');
  };
  App.actions['export-slot'] = function (el) {
    const n = parseInt(el.dataset.slot, 10);
    const rec = readSlot(n);
    if (!rec) return;
    const json = App.buildSlotExport(n);
    const st = rec.state;
    const fname = 'ThuongLo_o' + n + '_' + st.path + '_ngay' + st.day + '.json';
    try {
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = fname;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast('Đã xuất tệp ' + fname + '.', 'good');
    } catch (e) { toast('Không thể xuất tệp trên trình duyệt này.', 'bad'); }
  };
  App.actions['pick-import-save'] = function () {
    const input = document.getElementById('import-save-file');
    if (input) { input.value = ''; input.click(); }
  };
  App.changes['import-save-file'] = function (el) {
    const file = el.files && el.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function () {
      let parsed;
      try { parsed = JSON.parse(String(reader.result)); }
      catch (e) { toast('Tệp không phải JSON hợp lệ.', 'bad'); el.value = ''; return; }
      const candidate = normalizeState(parsed && parsed.state ? parsed.state : parsed);
      if (!candidate) {
        toast('Tệp không phải bản lưu hợp lệ của phiên bản ' + DATA.version + '.', 'bad');
        el.value = '';
        return;
      }
      App.ui.pendingImport = candidate;
      const info = F.pathInfo(candidate.path) || DATA.paths[0];
      const assetsVal = S.assets(candidate);
      const choices = [];
      for (let n = 1; n <= SLOT_COUNT; n++) {
        const rec = readSlot(n);
        choices.push(`<button class="btn ${rec ? 'ghost' : 'primary'} btn-block slot-target" data-action="confirm-import-slot" data-slot="${n}">Ghi vào ô lưu ${n} ${rec ? '(ghi đè ván ' + esc((F.pathInfo(rec.state.path) || {}).name || '') + ' ngày ' + rec.state.day + ')' : '(trống)'}</button>`);
      }
      openModal(`<div class="modal-head"><div class="eyebrow">NHẬP BẢN LƯU · ${esc(file.name)}</div><h2>Xác nhận bản lưu cần nhập</h2></div>
        <div class="import-preview">
          <div class="slot-path"><span class="path-seal inline">${esc(info.han)}</span><div><strong>${esc(info.name)}</strong><div class="slot-meta">Ngày ${candidate.day} · Mùa ${esc(F.getSeason(candidate.day).name)} · Năm ${F.getYear(candidate.day)}</div></div></div>
          <div class="slot-stats"><div><span>Tiền mặt</span><strong>${money(candidate.cash)}</strong></div><div><span>Tổng tài sản</span><strong>${money(assetsVal)}</strong></div></div>
        </div>
        <p class="hint">Chọn ô lưu đích. Nếu ô đã có ván, ván cũ trong ô đó sẽ bị ghi đè.</p>
        <div class="slot-targets">${choices.join('')}</div>
        <div class="modal-actions center"><button class="btn ghost" data-action="close-modal">Hủy</button></div>`);
      el.value = '';
    };
    reader.onerror = function () { toast('Không đọc được tệp.', 'bad'); el.value = ''; };
    reader.readAsText(file);
  };
  App.actions['confirm-import-slot'] = function (el) {
    const n = parseInt(el.dataset.slot, 10);
    const candidate = App.ui.pendingImport;
    if (!validSlotNumber(n) || !normalizeState(candidate)) return;
    if (!writeSlot(n, candidate)) { toast('Không thể ghi bản lưu vào trình duyệt.', 'bad'); return; }
    try { localStorage.setItem(ACTIVE_SLOT_KEY, String(n)); } catch (e) { /* bỏ qua */ }
    App.ui.slot = n;
    App.state = candidate;
    App.ui.screen = 'game';
    App.ui.pendingImport = null;
    resetUi();
    closeModal();
    if (!App.profile) App.profile = loadProfile();
    if (App.profile.pathsPlayed.indexOf(candidate.path) === -1) App.profile.pathsPlayed.push(candidate.path);
    saveProfile();
    App.checkAchievements();
    save();
    render({ keepScroll: false });
    toast('Đã nhập bản lưu vào ô ' + n + '.', 'good');
  };
  App.actions['goto-slots'] = function () {
    if (App.state) save();
    App.state = null;
    App.ui.screen = 'slots';
    App.ui.pendingImport = null;
    resetUi();
    closeModal();
    render({ keepScroll: false });
  };
  App.actions['open-achievements'] = function () {
    if (!App.meta || !App.meta.achievementsModalHtml) return;
    App.openModal(App.meta.achievementsModalHtml());
  };

  /* ===== Render ===== */
  const NAV = [
    { id: 'overview', han: '堂', label: 'Tổng quan' },
    { id: 'buy', han: '市', label: 'Thu mua', badge: () => (App.state.offers || []).filter(o => o.quantity > 0).length || '' },
    { id: 'ho', han: '胡', label: 'Chợ Hồ', badge: () => (App.state.hoOffers || []).filter(o => o.quantity > 0).length || '' },
    { id: 'warehouse', han: '倉', label: 'Kho bãi' },
    { id: 'transport', han: '運', label: 'Vận chuyển', badge: () => (App.state.shipments || []).length || '' },
    { id: 'market', han: '價', label: 'Chợ bán' },
    { id: 'guild', han: '會', label: 'Thương hội', badge: () => (App.state.guildBuyers || []).filter(b => b.quantity - (b.sold || 0) > 0).length || '' },
    { id: 'restaurant', han: '樓', label: 'Tửu lầu' },
    { id: 'report', han: '帳', label: 'Báo cáo' },
  ];
  function renderNav() {
    return NAV.map(n => {
      const ok = App.allowed(n.id);
      const b = ok && typeof n.badge === 'function' ? n.badge() : '';
      return `<button class="nav-item ${App.ui.tab === n.id ? 'active' : ''} ${ok ? '' : 'locked'}" data-action="goto-tab" data-tab="${n.id}" ${ok ? '' : 'aria-disabled="true" title="Đã khóa theo con đường đã chọn"'}>
        <span class="nav-han">${ok ? n.han : '鎖'}</span><span class="nav-label">${n.label}</span>${b ? `<span class="nav-badge">${b}</span>` : ''}
      </button>`;
    }).join('');
  }
  function renderTopbar() {
    const st = App.state, season = F.getSeason(st.day), ev = st.todayEvent, p = App.path();
    const sd = F.getSeasonDay(st.day);
    const assetsVal = S.assets(st);
    const morning = App.isMorning();
    const phaseLabel = p.id === 'side' ? '朝 · Sáng — sạp giao thương' : (morning ? '朝 · Sáng — phiên chợ' : '暮 · Chiều — chợ đã tan');
    return `<div class="topbar-left">
        <div class="season-seal" title="Mùa ${season.name}">${season.han}</div>
        <div class="tb-date">
          <div class="tb-title">Ngày ${st.day} · Mùa ${season.name} · Năm thứ ${F.getYear(st.day)}</div>
          <div class="tb-sub">Ngày ${sd}/${DATA.daysPerSeason} của mùa · ${esc(season.desc || season.poem)}</div>
          <div class="tb-tags">
            <span class="path-chip" title="Con đường đã chọn — hai con đường kia đã khóa">${p.han} ${esc(p.name)}</span>
            <span class="phase-chip ${morning ? 'morning' : 'afternoon'}">${phaseLabel}</span>
            <button class="tb-slot" data-action="goto-slots" title="Quản lý / đổi ô lưu">${validSlotNumber(App.ui.slot) ? 'Ô lưu ' + App.ui.slot : 'Chưa chọn ô'}</button>
          </div>
        </div>
        ${ev ? `<button class="event-chip" data-action="show-event" title="${esc(ev.desc)}"><span class="ev-han">${esc(ev.han || '事')}</span> ${esc(ev.name)}</button>` : ''}
      </div>
      <div class="topbar-right">
        <div class="cash-box ${st.cash < 0 ? 'negative' : ''}" title="Tiền mặt đang giữ. Tổng tài sản gồm cả hàng tồn, hàng đang đi và tiền đặt cọc.">
          <span class="cash-label">Tiền mặt</span>
          <strong class="cash-val">${money(st.cash)}</strong>
          <span class="cash-assets">Tổng tài sản: ${money(assetsVal)}</span>
        </div>
        <button class="btn ghost top-ach" data-action="open-achievements" title="Mục tiêu ván & thành tựu" aria-label="Mở thành tựu">功</button>
        <button class="btn ghost top-help" data-action="open-help" title="Cẩm nang chưởng quầy" aria-label="Mở cẩm nang">指南</button>
        <button class="btn primary btn-endday" data-action="ask-end-day" title="Chốt sổ và sang ngày mới">Kết thúc ngày <span class="btn-han">終</span></button>
      </div>`;
  }
  function pathSelectHtml() {
    const cards = DATA.paths.map(p => {
      if (p.locked) {
        return `<article class="path-card locked" aria-disabled="true">
          <div class="path-top"><span class="path-seal">${p.han}</span><div><span class="path-sub">${esc(p.sub)}</span><h3>${esc(p.name)}</h3></div><span class="path-lock-mark">未</span></div>
          <p class="path-desc">${esc(p.desc)}</p>
          <ul class="path-unlock-list">${p.unlocks.map(u => `<li>${esc(u)}</li>`).join('')}</ul>
          <div class="path-locked-note">${esc(p.lockedNote || 'Chưa mở khóa')}</div>
          <button class="btn ghost btn-block" disabled>Chưa mở khóa</button>
        </article>`;
      }
      return `<article class="path-card ${p.id === 'side' ? 'path-side' : ''}">
        <div class="path-top"><span class="path-seal">${p.han}</span><div><span class="path-sub">${esc(p.sub)}</span><h3>${esc(p.name)}</h3></div></div>
        <p class="path-desc">${esc(p.desc)}</p>
        <div class="path-block"><h4>Mở khóa</h4><ul class="path-unlock-list">${p.unlocks.map(u => `<li>${esc(u)}</li>`).join('')}</ul></div>
        <div class="path-block locked"><h4>Khóa lại</h4><ul class="path-lock-list">${p.locks.map(u => `<li>${esc(u)}</li>`).join('')}</ul></div>
        <button class="btn primary btn-block" data-action="choose-path" data-path="${p.id}">Chọn con đường này →</button>
      </article>`;
    }).join('');
    const slotBar = validSlotNumber(App.ui.slot)
      ? `<div class="path-slot-bar"><span class="slot-pill">Ô lưu ${App.ui.slot}</span><span class="hint">Chọn con đường cho ván mới trong ô này.</span><button class="btn ghost small" data-action="goto-slots">← Danh sách ô lưu</button></div>`
      : `<div class="path-slot-bar"><span class="hint">Chưa chọn ô lưu.</span><button class="btn ghost small" data-action="goto-slots">← Về danh sách ô lưu</button></div>`;
    return `<section class="path-select">
      <header class="path-hero">
        <div class="brand-seal big" aria-hidden="true">商</div>
        <div class="eyebrow">THƯƠNG LỘ THỜI ĐƯỜNG · KHỞI NGHIỆP</div>
        <h1>Chọn một con đường</h1>
        <p>Giữa buổi giao thời nhà Đường, ba lối mở ra trước mắt người chưởng quầy. <strong>Chọn một con đường — hai con đường còn lại sẽ khóa lại</strong> trong suốt ván chơi.</p>
        ${slotBar}
      </header>
      <div class="path-grid">${cards}</div>
      <p class="path-foot">Cả ba con đường đã mở khóa (tuyến phụ Thương nhân người Hồ đã chơi được). Lựa chọn con đường là vĩnh viễn trong ván này; mỗi ván nằm trong một ô lưu riêng.</p>
    </section>`;
  }
  function renderPathSelect() {
    document.body.classList.add('pre-game');
    const nav = document.getElementById('nav'), top = document.getElementById('topbar');
    if (nav) nav.innerHTML = '';
    if (top) top.innerHTML = '';
    document.getElementById('view').innerHTML = pathSelectHtml();
    window.scrollTo(0, 0);
  }
  function render(opts) {
    if (App.ui.screen === 'slots' || (!App.state && App.ui.screen !== 'path')) { renderSlots(); return; }
    if (!App.state) { renderPathSelect(); return; }
    document.body.classList.remove('pre-game');
    const keep = !opts || opts.keepScroll !== false;
    const y = window.scrollY || 0;
    document.getElementById('nav').innerHTML = renderNav();
    document.getElementById('topbar').innerHTML = renderTopbar();
    let tab = App.ui.tab;
    if (!App.allowed(tab)) tab = 'overview';
    const viewFn = App.views[tab] || App.views.overview;
    document.getElementById('view').innerHTML = viewFn();
    if (keep) window.scrollTo(0, y); else window.scrollTo(0, 0);
    App.ui.tab = tab;
    if (App.afterRender[tab]) App.afterRender[tab]();
  }
  App.render = render;
  /* Hành động sau khi thao tác xong: lưu + vẽ lại */
  App.commit = function (message, type, opts) {
    App.checkAchievements();
    save();
    render(opts || { keepScroll: true });
    if (message) toast(message, type || 'info');
  };

  /* ===== Nạp javascript sự kiện ===== */
  document.addEventListener('click', function (e) {
    const el = e.target.closest('[data-action]');
    if (!el) return;
    const fn = App.actions[el.dataset.action];
    if (!fn) return;
    if (el.tagName === 'A' && el.getAttribute('href') === '#') e.preventDefault();
    fn(el, e);
  });
  document.addEventListener('change', function (e) {
    const el = e.target.closest('[data-change]');
    if (!el) return;
    const fn = App.changes[el.dataset.change];
    if (fn) fn(el, e);
  });
  document.addEventListener('input', function (e) {
    const el = e.target.closest('[data-input]');
    if (!el) return;
    const fn = App.inputs[el.dataset.input];
    if (fn) fn(el, e);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeModal();
  });

  /* ===== Khởi động ===== */
  function init() {
    App.profile = loadProfile();
    saveProfile();
    App.state = null;
    const active = loadActiveSlot();
    if (active) {
      App.ui.slot = active.slot;
      App.state = active.state;
      App.ui.screen = 'game';
      resetUi();
      save();
      App.checkAchievements();
      render({ keepScroll: false });
    } else {
      App.ui.slot = null;
      App.ui.screen = 'slots';
      render({ keepScroll: false });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
