/* Dữ liệu nền cho game — có thể chỉnh cân bằng tại đây mà không sửa logic. */
(function (root) {
  'use strict';

  const DATA = {
    version: '3.0.0',
    title: 'Thương Lộ Thời Đường',
    subtitle: 'Kinh doanh lương thực & tửu lầu',

    /* ===== Con đường khởi nghiệp (chọn 1, khóa 2 đường còn lại) ===== */
    paths: [
      {
        id: 'trade', name: 'Thương nhân lương thực', han: '商', sub: 'Chuyên ngành 1',
        desc: 'Thu mua, vận chuyển và bán lương thực khắp bảy xứ.',
        unlocks: ['Thu mua & mặc cả tại chợ đầu mối', 'Kho bãi, xe bò / xe ngựa / thuyền', 'Bán buôn 7 khu vực & bán lẻ tại Huyện thành'],
        locks: ['Tửu lầu, nấu ăn & nấu rượu'],
        tabs: ['overview', 'buy', 'warehouse', 'transport', 'market', 'report'],
      },
      {
        id: 'tavern', name: 'Chủ tửu lầu', han: '樓', sub: 'Chuyên ngành 2',
        desc: 'Nấu ăn, mở tửu lầu, nấu rượu và ký khế ước mở chi nhánh.',
        unlocks: ['Tửu lầu: thực đơn, đầu bếp, phục vụ, nâng cấp', 'Nấu rượu & bán rượu tại quán', 'Khế ước chi nhánh: thuê quán, chia lãi, nhượng quyền', 'Thu mua nguyên liệu tại chợ (giao về kho)'],
        locks: ['Vận chuyển xa & chợ bán 7 khu vực'],
        tabs: ['overview', 'buy', 'warehouse', 'restaurant', 'report'],
      },
      {
        id: 'side', name: 'Thương nhân người Hồ', han: '胡', sub: 'Tuyến phụ',
        desc: 'Giao dịch với đoàn Hồ thương, đổi hàng Đường lấy sản vật phương Tây và bán cho thương hội.',
        unlocks: ['Chợ Hồ thương & sản vật phương Tây', 'Đổi trà, tơ lụa, gốm sứ lấy hàng Hồ', 'Thương hội người Hồ & tuyến biên ải'],
        locks: ['Chợ nông dân, vận chuyển xa & tửu lầu'],
        tabs: ['overview', 'ho', 'warehouse', 'guild', 'report'],
      },
    ],

    /* ===== Phiên chợ & giao hàng ===== */
    market: {
      phases: { morning: 'Sáng — phiên chợ', afternoon: 'Chiều — chợ đã tan' },
      deliveryDays: [1, 2],
      bigDayEvery: 5,
      bigExtraOffers: 2,
      bigQtyMult: 1.25,
      bigPriceMult: 0.95,
      bigDeliveryDays: 1,
    },

    /* ===== 2. Hệ thống tiền tệ ===== */
    currency: {
      tienPerMach: 100,
      machPerQuan: 10,
      quanPerVan: 10,
    },

    /* ===== 3. Hệ thống cân, đo, đong ===== */
    measures: {
      thangPerDau: 10,
      dauPerHoc: 10,
      hocPerThach: 10,
      langPerCan: 16,
      canPerGanh: 2,
      tienCanPerLang: 10,
    },

    /* ===== Thời gian ===== */
    daysPerSeason: 30,
    seasons: [
      { id: 'xuan', name: 'Xuân', han: '春', poem: 'Xuân phong đắc ý, chợ búa nhộn nhịp.', desc: 'Trời ấm áp, trăm hoa đua nở, chợ búa nhộn nhịp.' },
      { id: 'ha', name: 'Hạ', han: '夏', poem: 'Nắng hè oi ả, rau củ èo uột, cá tươi dồi dào.', desc: 'Nắng hè oi ả, rau củ khan hiếm, cá tươi dồi dào.' },
      { id: 'thu', name: 'Thu', han: '秋', poem: 'Mùa gặt về, lúa gạo kê rẻ như cho.', desc: 'Mùa gặt rộn ràng, lúa gạo kê rẻ, thích hợp tích trữ.' },
      { id: 'dong', name: 'Đông', han: '冬', poem: 'Gió bấc thổi về, thịt rau đắt đỏ, rượu ấm bán chạy.', desc: 'Gió bấc thổi về, thịt rau đắt đỏ, quán ấm khách đông.' },
    ],

    /* ===== 4. Hàng hóa ===== */
    commodities: [
      {
        id: 'gao', name: 'Gạo', han: '米', group: 'Lương thực', unit: 'đấu',
        baseBuy: 8, baseSell: 12, weight: 1.0, spoilageRate: 0.002, shelfLife: 120,
        demand: 1.1, cooking: 82, brewing: 88,
        seasons: { xuan: 1.0, ha: 1.05, thu: 0.84, dong: 1.12 },
        color: '#d8b56a', desc: 'Lương thực chủ lực. Bán chạy ở thành thị và kinh đô; nấu cơm, cháo, ủ rượu.',
        source: 'Nông dân vùng ruộng nước', bestAt: 'Huyện thành, Kinh đô',
      },
      {
        id: 'ke', name: 'Kê', han: '稷', group: 'Lương thực', unit: 'đấu',
        baseBuy: 6, baseSell: 10, weight: 0.95, spoilageRate: 0.002, shelfLife: 120,
        demand: 0.85, cooking: 70, brewing: 78,
        seasons: { xuan: 1.02, ha: 1.06, thu: 0.86, dong: 1.1 },
        color: '#e0c06e', desc: 'Ngũ cốc vùng khô. Nấu cơm kê, cháo hoặc ủ rượu thơm dịu.',
        source: 'Vùng khô, nông hộ', bestAt: 'Thành lớn, quân doanh',
      },
      {
        id: 'lua_mi', name: 'Lúa mì', han: '麥', group: 'Lương thực', unit: 'đấu',
        baseBuy: 7, baseSell: 11, weight: 1.05, spoilageRate: 0.0022, shelfLife: 100,
        demand: 0.85, cooking: 74, brewing: 72,
        seasons: { xuan: 0.96, ha: 1.03, thu: 0.9, dong: 1.12 },
        color: '#e6c47c', desc: 'Nguyên liệu làm bánh mì nướng; cũng dùng ủ rượu.',
        source: 'Nông hộ phía Bắc', bestAt: 'Thành thị',
      },
      {
        id: 'muoi', name: 'Muối', han: '鹽', group: 'Gia vị', unit: 'đấu',
        baseBuy: 5, baseSell: 10, weight: 1.1, spoilageRate: 0.0005, shelfLife: 365,
        demand: 1.0, cooking: 60, brewing: 10,
        seasons: { xuan: 1.0, ha: 1.0, thu: 1.0, dong: 1.02 },
        color: '#cfd3d6', desc: 'Gia vị thiết yếu, khó hư hỏng. Mọi món ăn đều cần một chút.',
        source: 'Chợ và thương nhân', bestAt: 'Tất cả khu vực',
      },
      {
        id: 'rau_cu', name: 'Rau củ', han: '蔬', group: 'Thực phẩm tươi', unit: 'đấu',
        baseBuy: 4, baseSell: 8, weight: 0.8, spoilageRate: 0.024, shelfLife: 12,
        demand: 0.9, cooking: 76, brewing: 0,
        seasons: { xuan: 0.9, ha: 0.98, thu: 1.0, dong: 1.28 },
        color: '#8fb26b', desc: 'Mau hư, giá lên vào mùa đông. Dùng cho món xào và cháo thịt.',
        source: 'Nông dân quanh thành', bestAt: 'Chợ, tửu lầu',
      },
      {
        id: 'ca', name: 'Cá tươi', han: '魚', group: 'Thực phẩm tươi', unit: 'cân',
        baseBuy: 9, baseSell: 16, weight: 0.9, spoilageRate: 0.035, shelfLife: 5,
        demand: 0.9, cooking: 80, brewing: 0,
        seasons: { xuan: 1.0, ha: 0.95, thu: 1.05, dong: 1.16 },
        color: '#7fb4c4', desc: 'Tươi ngon nhưng chóng ươn. Bán chạy ở thành ven sông, tửu lầu.',
        source: 'Ngư dân, bến sông', bestAt: 'Thành ven sông, tửu lầu',
      },
      {
        id: 'thit', name: 'Thịt', han: '肉', group: 'Thực phẩm tươi', unit: 'cân',
        baseBuy: 12, baseSell: 21, weight: 0.95, spoilageRate: 0.026, shelfLife: 7,
        demand: 0.85, cooking: 84, brewing: 0,
        seasons: { xuan: 1.0, ha: 1.0, thu: 1.02, dong: 1.14 },
        color: '#c97a6e', desc: 'Cao cấp, giá trị lớn. Làm thịt kho, thịt xào rau củ, cháo thịt.',
        source: 'Người chăn nuôi, thợ săn', bestAt: 'Thành phố, tửu lầu',
      },
      {
        id: 'ruou', name: 'Rượu', han: '酒', group: 'Rượu', unit: 'vò',
        baseBuy: 18, baseSell: 38, weight: 1.2, spoilageRate: 0.001, shelfLife: 999,
        demand: 0.6, cooking: 0, brewing: 100,
        seasons: { xuan: 1.0, ha: 0.98, thu: 1.0, dong: 1.1 },
        color: '#b0785a', desc: 'Chỉ bán tại tửu lầu. Không có sẵn ngoài chợ — phải tự ủ.',
        source: 'Tự nấu tại tửu lầu', bestAt: 'Tửu lầu',
      },
      /* ===== Hàng Hồ (tuyến phụ) ===== */
      {
        id: 'len_da', name: 'Len dạ', han: '絨', group: 'Hàng Hồ', unit: 'tấm',
        baseBuy: 36, baseSell: 48, weight: 0.45, spoilageRate: 0.0008, shelfLife: 400,
        demand: 0.8, cooking: 0, brewing: 0, minHoRep: 0,
        seasons: { xuan: 1.0, ha: 1.0, thu: 1.0, dong: 1.04 },
        color: '#b0715f', desc: 'Dạ len dày dặn từ thảo nguyên, hợp may áo mùa đông.',
        source: 'Đoàn Hồ thương', bestAt: 'Thương hội Kinh đô, Huyện thành',
      },
      {
        id: 'da_thu', name: 'Da thú', han: '獸', group: 'Hàng Hồ', unit: 'tấm',
        baseBuy: 48, baseSell: 64, weight: 0.6, spoilageRate: 0.001, shelfLife: 300,
        demand: 0.75, cooking: 0, brewing: 0, minHoRep: 0,
        seasons: { xuan: 1.0, ha: 1.0, thu: 1.0, dong: 1.05 },
        color: '#8c6a4e', desc: 'Da cáo, da sói thuộc khéo, quý tộc rất chuộng.',
        source: 'Đoàn Hồ thương', bestAt: 'Huyện thành, Thành Tây',
      },
      {
        id: 'ho_tieu', name: 'Hồ tiêu', han: '椒', group: 'Hàng Hồ', unit: 'cân',
        baseBuy: 42, baseSell: 56, weight: 0.3, spoilageRate: 0.0005, shelfLife: 500,
        demand: 0.8, cooking: 0, brewing: 0, minHoRep: 10,
        seasons: { xuan: 1.0, ha: 1.0, thu: 1.0, dong: 1.02 },
        color: '#6d665c', desc: 'Gia vị cay nồng từ phương Tây, hàng bán chạy mọi mùa.',
        source: 'Đoàn Hồ thương', bestAt: 'Thương hội Kinh đô, Thành Tây',
      },
      {
        id: 'luu_ly', name: 'Lưu ly', han: '璃', group: 'Hàng Hồ', unit: 'cái',
        baseBuy: 68, baseSell: 90, weight: 0.5, spoilageRate: 0.0003, shelfLife: 999,
        demand: 0.65, cooking: 0, brewing: 0, minHoRep: 20,
        seasons: { xuan: 1.0, ha: 1.0, thu: 1.0, dong: 1.0 },
        color: '#5f9aa8', desc: 'Pha lê màu lóng lánh, đồ xa xỉ của nhà giàu.',
        source: 'Đoàn Hồ thương', bestAt: 'Thương hội Kinh đô, Thành Tây',
      },
      {
        id: 'ho_phach', name: 'Hổ phách', han: '珀', group: 'Hàng Hồ', unit: 'lạng',
        baseBuy: 96, baseSell: 128, weight: 0.3, spoilageRate: 0.0001, shelfLife: 9999,
        demand: 0.55, cooking: 0, brewing: 0, minHoRep: 40,
        seasons: { xuan: 1.0, ha: 1.0, thu: 1.0, dong: 1.0 },
        color: '#d09a3a', desc: 'Nhựa thông hóa thạch ngàn năm, càng để càng quý.',
        source: 'Đoàn Hồ thương', bestAt: 'Thương hội Kinh đô',
      },
      {
        id: 'ngoc_thach', name: 'Ngọc thạch', han: '玉', group: 'Hàng Hồ', unit: 'miếng',
        baseBuy: 140, baseSell: 186, weight: 0.35, spoilageRate: 0, shelfLife: 9999,
        demand: 0.5, cooking: 0, brewing: 0, minHoRep: 55,
        seasons: { xuan: 1.0, ha: 1.0, thu: 1.0, dong: 1.0 },
        color: '#7fae92', desc: 'Ngọc bích phương Tây, chỉ đoàn trưởng Hồ mới mang tới.',
        source: 'Đoàn Hồ thương', bestAt: 'Thương hội Kinh đô, Quý tộc Huyện thành',
      },
      /* ===== Hàng Đường dùng để đổi hàng Hồ ===== */
      {
        id: 'tra', name: 'Trà', han: '茶', group: 'Hàng Đường', unit: 'cân',
        baseBuy: 24, baseSell: 34, weight: 0.5, spoilageRate: 0.001, shelfLife: 240,
        demand: 0.9, cooking: 0, brewing: 0,
        seasons: { xuan: 1.0, ha: 1.0, thu: 1.0, dong: 1.02 },
        color: '#7d9a5b', desc: 'Trà bánh Đường danh tiếng, Hồ thương rất ưa chuộng.',
        source: 'Thương nhân Đường', bestAt: 'Đổi hàng tại chợ Hồ',
      },
      {
        id: 'to_lua', name: 'Tơ lụa', han: '絲', group: 'Hàng Đường', unit: 'tấm',
        baseBuy: 42, baseSell: 58, weight: 0.35, spoilageRate: 0.0005, shelfLife: 500,
        demand: 0.85, cooking: 0, brewing: 0,
        seasons: { xuan: 1.0, ha: 1.0, thu: 1.0, dong: 1.0 },
        color: '#c98f9d', desc: 'Lụa là gấm vóc Đường triều, hàng đổi chủ lực với Hồ thương.',
        source: 'Thương nhân Đường', bestAt: 'Đổi hàng tại chợ Hồ',
      },
      {
        id: 'gom_su', name: 'Gốm sứ', han: '瓷', group: 'Hàng Đường', unit: 'bộ',
        baseBuy: 32, baseSell: 44, weight: 0.8, spoilageRate: 0.002, shelfLife: 9999,
        demand: 0.8, cooking: 0, brewing: 0,
        seasons: { xuan: 1.0, ha: 1.0, thu: 1.0, dong: 1.0 },
        color: '#8ba6b5', desc: 'Bộ ấm chén men ngọc, người Hồ mang về biếu quý tộc.',
        source: 'Thương nhân Đường', bestAt: 'Đổi hàng tại chợ Hồ',
      },
    ],
    commodityOrder: ['gao', 'ke', 'lua_mi', 'muoi', 'rau_cu', 'ca', 'thit', 'ruou'],
    sideCommodities: ['len_da', 'da_thu', 'ho_tieu', 'luu_ly', 'ho_phach', 'ngoc_thach'],
    westernCommodities: ['len_da', 'da_thu', 'ho_tieu', 'luu_ly', 'ho_phach', 'ngoc_thach'],
    tangExports: ['tra', 'to_lua', 'gom_su'],

    /* ===== 9. Khu vực ===== */
    homeRegion: 'huyen_thanh',
    regions: [
      {
        id: 'lang_que', name: 'Làng quê', han: '村', population: 450, priceFactor: 0.82,
        taxRate: 0.02, risk: 0.02, terrain: 0.95, days: 1, demandLabel: 'Thấp',
        x: 18, y: 79, color: '#7f9a6b',
        blurb: 'Nơi sản xuất, giá bán thấp, thuế nhẹ, đường làng chật hẹp.',
      },
      {
        id: 'huyen_thanh', name: 'Huyện thành', han: '縣', population: 1400, priceFactor: 1.0,
        taxRate: 0.04, risk: 0.03, terrain: 1.0, days: 0, demandLabel: 'Trung bình',
        x: 48, y: 62, color: '#b9894f',
        blurb: 'Căn cứ của bạn: có kho, tửu lầu và chợ tại chỗ.',
      },
      {
        id: 'thanh_dong', name: 'Thành Đông', han: '東', population: 2600, priceFactor: 1.09,
        taxRate: 0.06, risk: 0.05, terrain: 1.0, days: 1, demandLabel: 'Cao',
        x: 85, y: 46, color: '#a35d4a',
        blurb: 'Thành phố sầm uất ven sông, đi lại thuận tiện, giá bán khá.',
      },
      {
        id: 'thanh_nam', name: 'Thành Nam', han: '南', population: 2200, priceFactor: 1.06,
        taxRate: 0.06, risk: 0.1, terrain: 0.82, days: 2, demandLabel: 'Cao, biến động',
        x: 62, y: 88, color: '#8a5a70',
        blurb: 'Giá cả thất thường, đường đèo hiểm trở, cướp bóc rình rập.',
      },
      {
        id: 'thanh_tay', name: 'Thành Tây', han: '西', population: 3000, priceFactor: 1.18,
        taxRate: 0.08, risk: 0.06, terrain: 0.95, days: 2, demandLabel: 'Cao',
        x: 10, y: 42, color: '#6a7fa0',
        blurb: 'Giao lộ với thương nhân người Hồ, giá bán cao, thuế cũng cao.',
      },
      {
        id: 'thanh_bac', name: 'Thành Bắc', han: '北', population: 2000, priceFactor: 1.13,
        taxRate: 0.08, risk: 0.06, terrain: 0.9, days: 2, demandLabel: 'Trung bình-cao',
        x: 55, y: 9, color: '#7b8f77',
        blurb: 'Vùng biên lạnh giá, đường núi gập ghềnh, tiêu thụ tốt vào mùa đông.',
      },
      {
        id: 'kinh_do', name: 'Kinh đô', han: '都', population: 5000, priceFactor: 1.34,
        taxRate: 0.1, risk: 0.08, terrain: 1.0, days: 3, demandLabel: 'Rất cao',
        x: 47, y: 35, color: '#b0453a',
        blurb: 'Tràng An phồn hoa: giá bán cao nhất, thuế nặng, đường xa, nhiều rủi ro.',
      },
    ],

    /* ===== 8. Phương tiện ===== */
    vehicles: [
      { id: 'xe_bo', name: 'Xe bò', han: '車', capacity: 50, dailyCost: 25, speed: 1.0, terrainMod: 1.0, riskMod: 1.0, portFee: 0, blurb: 'Bền bỉ, sức chở khá, chi phí vừa phải.' },
      { id: 'xe_ngua', name: 'Xe ngựa', han: '馬', capacity: 40, dailyCost: 40, speed: 1.5, terrainMod: 0.95, riskMod: 1.1, portFee: 0, blurb: 'Nhanh hơn, rút ngắn ngày đi nên ít hao hụt, đổi lại tốn tiền thuê.' },
      { id: 'thuyen', name: 'Thuyền', han: '舟', capacity: 200, dailyCost: 50, speed: 0.9, terrainMod: 0.9, riskMod: 0.85, portFee: 15, blurb: 'Chở được hàng tấn, phí bến cảng, đi chậm hơn.' },
    ],

    trade: {
      workerCapacity: 25, workerWage: 12, guardWage: 15, foodPerPersonDay: 3,
      roadFee: 20, permitFee: 5, maxGuards: 4, theftAverage: 0.2,
      guardEffect: 0.02, minTheftRisk: 0.004,
    },
    priceFactors: {
      quality: { min: 0.85, span: 0.4 },
      sellerRep: { min: 0.95, span: 0.2 },
      relationship: { min: 0.9, span: 0.2 },
      merchantRepSell: { min: 0.95, span: 0.1 },
    },

    /* ===== 7. Kho bãi ===== */
    warehouse: {
      name: 'Kho Huyện thành',
      baseCapacity: 800, baseDailyFee: 30, upgradeAmount: 300, upgradeCost: 260,
      maxCapacity: 2900, maintainCost: 110, maintainCondition: 20, maintainSecurity: 10,
    },

    /* ===== 5. Thu mua ===== */
    offers: {
      countMin: 4, countBase: 5,
      commodityWeights: { gao: 26, ke: 14, lua_mi: 14, muoi: 12, rau_cu: 14, ca: 11, thit: 9 },
      quantityRanges: { gao: [40, 160], ke: [30, 110], lua_mi: [30, 120], muoi: [20, 90], rau_cu: [20, 80], ca: [15, 55], thit: [12, 45] },
      locations: {
        gao: ['Đồng lúa ven sông', 'Xóm dưới chân đê', 'Cánh đồng phía đông'],
        ke: ['Ruộng kê vùng gò', 'Sườn đồi phía bắc', 'Làng khô hạn'],
        lua_mi: ['Trang viên phía bắc', 'Đồng mạch nước ngầm', 'Xóm thợ xay'],
        muoi: ['Bến muối ven biển', 'Kho thương nhân', 'Chợ đầu mối'],
        rau_cu: ['Vườn rau ngoại thành', 'Liếp rau bên chợ', 'Nhà vườn ven sông'],
        ca: ['Bến cá sông lớn', 'Thuyền chài sớm', 'Chợ cá ven sông'],
        thit: ['Trại chăn nuôi', 'Lò mổ đầu xóm', 'Đội thợ săn rừng'],
        ruou: ['Lò rượu'],
      },
      types: [
        { id: 'nong_dan', name: 'Nông dân', weight: 58 },
        { id: 'trang_trai', name: 'Trang trại', weight: 24 },
        { id: 'thuong_nhan', name: 'Thương nhân', weight: 18 },
      ],
      modes: [
        { id: 'instant', name: 'Mua ngay', priceMult: 1.0, advance: 1.0, delayDays: 0, minQty: 1, desc: 'Trả đủ ngay, giá chào. Thương nhân giao hàng về kho sau 1–2 ngày.' },
        { id: 'bulk', name: 'Mua số lượng lớn', priceMult: 0.92, advance: 1.0, delayDays: 0, minFrac: 0.5, minQty: 20, desc: 'Mua từ nửa số hàng trở lên, giá giảm 8%. Thương nhân giao về kho sau 1–2 ngày.' },
        { id: 'seasonal', name: 'Đặt cọc mùa vụ', priceMult: 0.8, advance: 0.25, delayDays: 5, minQty: 10, risk: 0.12, desc: 'Đặt cọc 25%, hàng giao sau 5 ngày. Rủi ro mất mùa 12% (mất cọc).' },
        { id: 'support', name: 'Hỗ trợ vốn', priceMult: 0.84, advance: 1.0, delayDays: 3, minQty: 20, guaranteed: true, trust: 3, desc: 'Trả trước toàn bộ, giá ưu đãi 16%, hàng giao chắc chắn sau 3 ngày. Tăng uy tín với nông dân.' },
        { id: 'contract', name: 'Ký hợp đồng dài hạn', priceMult: 0.88, advance: 0, delayDays: 3, minQty: 30, installments: 3, gapDays: 4, requiresRep: 55, trust: 2, desc: 'Cần uy tín thương nhân ≥ 55. Giao 3 đợt trong 11 ngày, trả tiền khi nhận hàng, giá ổn định.' },
      ],
    },
    sellerGivenNames: [
      'Văn Tâm', 'Thị Hoa', 'Văn Lực', 'Thị Mai', 'Đức Thịnh', 'Thị Sen', 'Văn Phúc', 'Thị Hồng',
      'Quốc Bảo', 'Thị Lan', 'Văn Sơn', 'Thị Cúc', 'Minh Đức', 'Thị Đào', 'Văn Hùng', 'Thị Mến',
    ],
    sellerPrefixes: ['Lão', 'Bác', 'Cô', 'Ông', 'Bà', 'Anh', 'Chị', 'Lý trưởng', 'Chủ trại', 'Thương khách'],

    /* ===== Tuyến phụ: Hồ thương & Thương hội ===== */
    ho: {
      everyDays: 3, dayOffset: 0, deliveryDays: 1,
      offerCountBase: 5, offerCountMin: 4, offerCountMax: 6,
      repStart: 30,
      barterRatio: 0.86,
      tangPriceMult: 1.05,
      lossMin: 0.10, lossMax: 0.25,
      minRisk: 0.03, maxRisk: 0.12, riskBase: 0.12, riskPerRep: 0.0008,
      priceBase: 1.06, priceRepSlope: 0.0012, priceNoise: 0.08,
      qualityMin: 56, qualityMax: 76, freshnessMin: 88, freshnessMax: 97,
      qtyRanges: {
        len_da: [18, 48], da_thu: [14, 38], ho_tieu: [12, 32],
        luu_ly: [8, 22], ho_phach: [6, 18], ngoc_thach: [4, 12],
      },
      sellerGivenNames: [
        'A Sử', 'Ba Đồ', 'Cách Lặc', 'Đôn Hãn', 'Hốt Tất', 'Tư Mã', 'Bốc Nhĩ', 'Thạch Lỗ',
        'A Cốt', 'Thoát Thoát', 'Mạc Hạ', 'Dã Tiên', 'Hải Đô', 'Nạp Lan', 'Ô Lực', 'Triết Biệt',
      ],
      sellerPrefixes: ['Thương nhân Hồ', 'Đoàn trưởng', 'Lão Hồ', 'Hồ thương', 'Khách buôn Tây', 'Đoàn phó'],
      buyers: [
        { id: 'kinh_do', name: 'Thương hội Kinh đô', regionId: 'kinh_do', priceFactor: 1.02, taxRate: 0.08, weight: 35 },
        { id: 'thanh_tay', name: 'Thương hội Thành Tây', regionId: 'thanh_tay', priceFactor: 0.97, taxRate: 0.07, weight: 35 },
        { id: 'huyen_thanh', name: 'Quý tộc Huyện thành', regionId: 'huyen_thanh', priceFactor: 0.88, taxRate: 0.04, weight: 20 },
        { id: 'thanh_dong', name: 'Thương hội Thành Đông', regionId: 'thanh_dong', priceFactor: 0.92, taxRate: 0.05, weight: 10 },
      ],
      buyerCount: 3,
      buyerQtyMin: 8, buyerQtyMax: 26,
    },

    /* ===== Áp lực tăng trưởng nhẹ ===== */
    growthPressure: {
      trade: { assetThreshold: 30000, fee: 40, label: 'Phí giấy phép thương hội' },
      tavern: { repThreshold: 76, fee: 30, rivalGuestFactor: 0.88, label: 'Phí giấy phép & đối thủ cạnh tranh' },
      side: { assetThreshold: 30000, fee: 35, label: 'Thuế quan biên ải & giấy phép' },
    },

    /* ===== Khế ước chi nhánh (v3.0) ===== */
    branches: {
      unlock: { minLevel: 2, maxActiveByLevel: { 1: 0, 2: 1, 3: 3 }, cooldownDays: 3, maxStrikes: 3 },
      brandFeeRepBase: 0.7, brandFeeRepSlope: 0.6, forecastVariance: 0.14,
      types: [
        {
          id: 'thue', name: 'Khế ước thuê quán', short: 'Thuê quán', han: '租', operating: true,
          desc: 'Tự vận hành chi nhánh, thuê mặt bằng và trả lương nhân sự riêng. Không chia doanh thu, cọc cao hơn.',
          demandMult: 1, depositMult: 1, openingMult: 1, rentMult: 1, wageMult: 1, revenueShare: 0, brandFeeMult: 0,
          reqMenu: 3, reqScore: 48, lockInDays: 4,
        },
        {
          id: 'chia', name: 'Hợp tác chia lãi', short: 'Chia lãi', han: '合', operating: true,
          desc: 'Đối tác góp mặt bằng, giảm cọc, phí mở, thuê và lương; đổi lại chia 12% doanh thu mỗi đêm. Sức hút nhỉnh hơn.',
          demandMult: 1.08, depositMult: 0.6, openingMult: 0.7, rentMult: 0.65, wageMult: 0.8, revenueShare: 0.12, brandFeeMult: 0,
          reqMenu: 3, reqScore: 52, lockInDays: 4,
        },
        {
          id: 'nhuong', name: 'Nhượng quyền thương hiệu', short: 'Nhượng quyền', han: '牌', operating: false,
          desc: 'Đối tác tự vận hành chi nhánh dưới thương hiệu của bạn. Không cọc, không thuê/lương, không chia nguyên liệu; mỗi đêm nhận phí thương hiệu theo danh tiếng nếu chi nhánh đạt chuẩn.',
          demandMult: 0, depositMult: 0, openingMult: 0.8, rentMult: 0, wageMult: 0, revenueShare: 0, brandFeeMult: 1,
          reqMenu: 4, reqScore: 56, lockInDays: 3,
        },
      ],
      sites: [
        {
          id: 'dong', regionId: 'thanh_dong', name: 'Chi nhánh Thành Đông', han: '東',
          tagline: 'Thành phố ven sông sầm uất, khách đông và dễ tính.',
          reqLevel: 2, reqRep: 20, tables: 7, demandFactor: 0.85,
          rentBase: 48, wageBase: 40, openingBase: 170, depositBase: 240, brandFeeBase: 80,
          localBuyMult: 1.15, servicePerGuest: 2,
        },
        {
          id: 'nam', regionId: 'thanh_nam', name: 'Chi nhánh Thành Nam', han: '南',
          tagline: 'Đường đèo hiểm trở nhưng dân cư đông, khách thích món đậm vị.',
          reqLevel: 2, reqRep: 35, tables: 8, demandFactor: 0.95,
          rentBase: 55, wageBase: 46, openingBase: 230, depositBase: 320, brandFeeBase: 105,
          localBuyMult: 1.12, servicePerGuest: 2,
        },
        {
          id: 'tay', regionId: 'thanh_tay', name: 'Chi nhánh Thành Tây', han: '西',
          tagline: 'Giao lộ thương nhân Hồ, giá bán cao, mặt bằng đắt.',
          reqLevel: 3, reqRep: 50, tables: 10, demandFactor: 0.9,
          rentBase: 88, wageBase: 68, openingBase: 360, depositBase: 520, brandFeeBase: 165,
          localBuyMult: 1.16, servicePerGuest: 2,
        },
        {
          id: 'kinh_do', regionId: 'kinh_do', name: 'Chi nhánh Kinh đô', han: '都',
          tagline: 'Chốn quyền quý đông đúc — chi nhánh mơ ước của mọi chưởng quầy.',
          reqLevel: 3, reqRep: 65, tables: 14, demandFactor: 1.0,
          rentBase: 140, wageBase: 105, openingBase: 650, depositBase: 950, brandFeeBase: 280,
          localBuyMult: 1.22, servicePerGuest: 3,
        },
      ],
    },

    /* ===== Thành tựu xuyên ván ===== */
    achievements: [
      { id: 'first_profit', name: 'Lãi đầu tay', han: '利', desc: 'Chốt một phiên có lãi ròng.' },
      { id: 'first_ho', name: 'Giao dịch Hồ thương đầu tiên', han: '胡', desc: 'Mua hoặc đổi hàng từ đoàn Hồ thương.' },
      { id: 'first_barter', name: 'Đổi hàng lấy sản vật', han: '換', desc: 'Dùng trà, tơ lụa hoặc gốm sứ đổi lấy hàng Hồ.' },
      { id: 'guild_3000', name: 'Bán thương hội 3.000 tiền', han: '會', desc: 'Tổng doanh thu ròng bán cho thương hội đạt 3.000 tiền.' },
      { id: 'first_brew', name: 'Mẻ rượu đầu tiên', han: '酒', desc: 'Bắt đầu ủ mẻ rượu đầu tiên.' },
      { id: 'first_regular', name: 'Khách quen đầu tiên', han: '客', desc: 'Giữ chân được một khách quen tại tửu lầu.' },
      { id: 'asset_10k', name: 'Gia sản 1 vạn', han: '萬', desc: 'Gia sản đạt 10.000 tiền.' },
      { id: 'asset_30k', name: 'Gia sản 3 vạn', han: '富', desc: 'Gia sản đạt 30.000 tiền.' },
      { id: 'tavern_level2', name: 'Tửu lầu cấp 2', han: '樓', desc: 'Nâng tửu lầu lên cấp 2.' },
      { id: 'three_paths', name: 'Trải nghiệm đủ ba con đường', han: '三', desc: 'Đã bắt đầu chơi cả ba con đường.' },
      { id: 'branch_first', name: 'Khế ước đầu tiên', han: '契', desc: 'Ký khế ước mở chi nhánh tửu lầu đầu tiên.' },
      { id: 'branch_three', name: 'Mạng lưới ba chi nhánh', han: '網', desc: 'Đồng thời vận hành 3 chi nhánh tửu lầu.' },
      { id: 'branch_10k', name: 'Doanh thu chi nhánh 1 vạn', han: '分', desc: 'Tổng doanh thu chi nhánh (bán món và phí nhượng quyền) đạt 10.000 tiền.' },
    ],

    /* ===== 10–15. Tửu lầu ===== */
    restaurant: {
      name: 'Tửu lầu Hồi Xuân',
      startReputation: 15, startCleanliness: 72, startTables: 5, seatsPerTable: 4,
      cleanlinessDecay: 2, cleanCost: 15, cleanGain: 18,
      tableCost: 120, extraTableRent: 4,
      levels: [
        { level: 1, name: 'Quán ăn nhỏ', rent: 35, maxTables: 8, maxChefs: 1, maxServers: 2, kitchenBonus: 0, ambienceBase: 52, upgradeCost: 0, repReq: 0 },
        { level: 2, name: 'Tửu lầu', rent: 80, maxTables: 14, maxChefs: 2, maxServers: 4, kitchenBonus: 6, ambienceBase: 64, upgradeCost: 650, repReq: 30 },
        { level: 3, name: 'Tửu lầu danh tiếng', rent: 140, maxTables: 22, maxChefs: 3, maxServers: 6, kitchenBonus: 12, ambienceBase: 78, upgradeCost: 1600, repReq: 60 },
      ],
      startChef: { name: 'Đầu bếp Lý An', skill: 46, wage: 35 },
      startServer: { name: 'Tiểu nhị A Phúc', skill: 48, wage: 18 },
      chefWage: { base: 10, perSkill: 0.55 },
      serverWage: { base: 5, perSkill: 0.28 },
      staffPoolSize: 3, staffRefreshDays: 6,
      staffNames: {
        chef: ['Trương Tam', 'Lưu Tứ', 'Vương Ngũ', 'Triệu Lục', 'Hứa Thất', 'Mã Bát', 'Lâm Cửu', 'Tôn Thập', 'Chu Đại', 'Trịnh Nhị'],
        server: ['A Phúc', 'A Thọ', 'Tiểu Liên', 'A Nguyệt', 'Mộc Lan', 'Thu Nguyệt', 'Tiểu Xuân', 'A Minh', 'Bình An', 'Thanh Hà'],
      },
      customerBaseRate: 0.012,
      repFactors: [[0, 0.4], [11, 0.7], [26, 1.0], [51, 1.3], [76, 1.7]],
      maxRepGainPerDay: 8, maxRepLossPerDay: 6,
      winePriceDefault: 40,
      regularFavorite: 70, regularMinSat: 70, maxRegulars: 80,
      startMenu: {
        chao_gao: { enabled: true, price: 12 },
        com_gao: { enabled: true, price: 18 },
        rau_xao: { enabled: true, price: 19 },
      },
    },
    dishes: [
      { id: 'chao_gao', name: 'Cháo gạo trắng', han: '粥', level: 1, ingredients: { gao: 0.6, muoi: 0.03 }, basePrice: 12, recipeScore: 56, desc: 'Món dân dã, dễ nấu, nguyên liệu rẻ.' },
      { id: 'com_gao', name: 'Cơm gạo trắng', han: '飯', level: 1, ingredients: { gao: 1.0, muoi: 0.03 }, basePrice: 18, recipeScore: 60, desc: 'Cơm trắng dẻo thơm, món chủ lực mọi bữa.' },
      { id: 'com_ke', name: 'Cơm kê', han: '稷', level: 1, ingredients: { ke: 1.0, muoi: 0.03 }, basePrice: 16, recipeScore: 58, desc: 'Cơm kê vàng óng, bùi và chắc bụng.' },
      { id: 'banh_mi', name: 'Bánh mì nướng', han: '餅', level: 1, ingredients: { lua_mi: 0.9, muoi: 0.03 }, basePrice: 17, recipeScore: 62, desc: 'Bánh nướng giòn, thơm mùi lúa mì.' },
      { id: 'rau_xao', name: 'Rau củ xào', han: '蔬', level: 1, ingredients: { rau_cu: 1.2, muoi: 0.04 }, basePrice: 19, recipeScore: 64, desc: 'Rau củ xào tỏi, thanh mát.' },
      { id: 'ca_chao', name: 'Cháo cá', han: '魚', level: 2, ingredients: { ca: 0.5, gao: 0.4, muoi: 0.03 }, basePrice: 27, recipeScore: 66, desc: 'Cháo cá tươi nóng hổi, ngọt vị.' },
      { id: 'ca_kho', name: 'Cá kho tộ', han: '鮭', level: 2, ingredients: { ca: 0.9, muoi: 0.05 }, basePrice: 33, recipeScore: 68, desc: 'Cá kho đậm đà trong nồi đất.' },
      { id: 'thit_chao', name: 'Cháo thịt', han: '粥', level: 2, ingredients: { thit: 0.4, gao: 0.4, muoi: 0.03 }, basePrice: 29, recipeScore: 67, desc: 'Cháo thịt bằm thơm nức mũi.' },
      { id: 'thit_kho', name: 'Thịt kho đậm vị', han: '肉', level: 3, ingredients: { thit: 0.7, muoi: 0.05 }, basePrice: 38, recipeScore: 71, desc: 'Thịt ba chỉ kho mềm nhừ, đưa cơm.' },
      { id: 'thit_rau', name: 'Thịt xào rau củ', han: '炒', level: 3, ingredients: { thit: 0.4, rau_cu: 0.8, muoi: 0.04 }, basePrice: 36, recipeScore: 70, desc: 'Thịt xào rau củ nóng hổi, cân bằng.' },
    ],
    dishWeights: { freshness: 0.25, chefSkill: 0.2, doneness: 0.15, heat: 0.1, seasoning: 0.1, recipe: 0.1, presentation: 0.05, hygiene: 0.05 },
    dishFuelPerServing: 1.5,

    /* ===== 12. Khách hàng ===== */
    satisfactionWeights: { dish: 0.4, price: 0.2, service: 0.15, ambience: 0.1, hygiene: 0.1, wait: 0.05 },
    customerTypes: [
      { id: 'dan_thuong', name: 'Dân thường', han: '民', weight: 40, spendMin: 30, spendMax: 52, prefMin: 36, prefMax: 46 },
      { id: 'tieu_thuong', name: 'Tiểu thương', han: '商', weight: 28, spendMin: 45, spendMax: 66, prefMin: 42, prefMax: 52 },
      { id: 'nho_si', name: 'Nho sĩ', han: '士', weight: 18, spendMin: 52, spendMax: 74, prefMin: 48, prefMax: 58 },
      { id: 'hao_phu', name: 'Hào phú', han: '富', weight: 14, spendMin: 70, spendMax: 95, prefMin: 52, prefMax: 64 },
    ],
    customerNames: ['Vương viên ngoại', 'Lý tú tài', 'Trần thương khách', 'Lão nông họ Triệu', 'Bà chủ quán tơ', 'Công tử họ Hứa', 'Thư sinh họ Đỗ', 'Bác sĩ họ Hoa', 'Người lái đò', 'Cô hàng trà', 'Khách buôn phương Bắc', 'Chú tiểu chùa Đông'],

    /* ===== 14. Nấu rượu ===== */
    brewing: {
      grains: ['gao', 'ke', 'lua_mi'],
      yeasts: [
        { id: 'thuong', name: 'Men thường', bonus: 5, costPer10: 10 },
        { id: 'ngon', name: 'Men ngon', bonus: 9, costPer10: 22 },
        { id: 'thuong_hang', name: 'Men thượng hạng', bonus: 13, costPer10: 40 },
      ],
      sizes: [10, 20, 30],
      ages: [3, 5, 8],
      extrasPer10: { fuel: 6, labor: 6, jars: 6 * 2, cellarPerDay: 2 },
      yieldRate: 0.6,
      baseStrength: 36,
      ageBonusPerDay: 2,
      errorMax: 4,
      minStrength: 20, maxStrength: 80,
    },

    /* ===== Sự kiện ngày ===== */
    events: [
      { id: 'hoi_cho', name: 'Hội chợ phiên', han: '會', weight: 10, timeFactor: 1.35, desc: 'Chợ họp đông vui: lượng khách tửu lầu tăng 35% hôm nay.' },
      { id: 'mua_lon', name: 'Mưa lớn', han: '雨', weight: 10, weather: 1.18, supplyMods: { rau_cu: 0.85, ca: 0.9 }, desc: 'Đường sá lầy lội: hao hụt vận chuyển tăng 18%, nguồn rau cá giảm.' },
      { id: 'han_han', name: 'Hạn hán', han: '旱', weight: 9, priceMods: { gao: 1.08, ke: 1.08, lua_mi: 1.06 }, supplyMods: { gao: 0.8, ke: 0.8, lua_mi: 0.85 }, desc: 'Ruộng đồng khô hạn: giá lương thực tăng nhẹ, nguồn cung giảm.' },
      { id: 'mua_vu', name: 'Mùa thu hoạch rộ', han: '豐', weight: 10, seasons: ['thu'], priceMods: { gao: 0.93, ke: 0.93, lua_mi: 0.95 }, supplyMods: { gao: 1.25, ke: 1.2, lua_mi: 1.2 }, desc: 'Lúa chín rộ: giá mua lương thực giảm, nguồn cung dồi dào.' },
      { id: 'khan_muoi', name: 'Khan hiếm muối', han: '鹽', weight: 7, priceMods: { muoi: 1.22 }, supplyMods: { muoi: 0.65 }, desc: 'Thuyền muối về muộn: giá muối tăng 22%, nguồn cung khan.' },
      { id: 'cuop_boc', name: 'Đạo tặc hoành hành', han: '賊', weight: 8, riskMod: 0.035, desc: 'Đạo tặc xuất hiện trên các tuyến đường: rủi ro mất hàng tăng.' },
      { id: 'dich_benh', name: 'Thời tiết trái gió', han: '病', weight: 7, timeFactor: 0.8, desc: 'Người dân ngại ra đường: lượng khách tửu lầu giảm 20%.' },
      { id: 'le_hoi', name: 'Lễ hội mùa', han: '慶', weight: 8, timeFactor: 1.25, priceMods: { ruou: 1.1, thit: 1.05 }, desc: 'Dân chúng mở tiệc: khách tăng 25%, rượu và thịt bán chạy hơn.' },
    ],
    eventChance: 0.4,

    /* ===== Tồn kho & giao dịch ===== */
    startCash: 5000,
    startInventory: [
      { commodity: 'gao', qty: 40, unitCost: 8, quality: 66, freshness: 92 },
      { commodity: 'muoi', qty: 12, unitCost: 5, quality: 62, freshness: 95 },
      { commodity: 'rau_cu', qty: 10, unitCost: 4, quality: 60, freshness: 88 },
      { commodity: 'ca', qty: 6, unitCost: 9, quality: 62, freshness: 90 },
      { commodity: 'thit', qty: 4, unitCost: 12, quality: 60, freshness: 90 },
    ],
    sideStartInventory: [
      { commodity: 'tra', qty: 12, unitCost: 22, quality: 64, freshness: 96 },
      { commodity: 'to_lua', qty: 6, unitCost: 40, quality: 66, freshness: 98 },
      { commodity: 'gom_su', qty: 4, unitCost: 32, quality: 62, freshness: 98 },
    ],
    marketIndexStart: 1.0,
    marketIndexMeanReversion: 0.15,
    marketIndexNoise: 0.08,
    marketSellImpact: 0.12,
    marketSellImpactScale: 1500,
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = DATA;
  else root.GAME_DATA = DATA;
})(typeof window !== 'undefined' ? window : globalThis);
