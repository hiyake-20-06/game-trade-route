# Thương Lộ 3.0 — Kinh doanh lương thực & tửu lầu thời Đường

Game quản lý thương mại 2D **chơi hoàn toàn offline**, dựng theo `Form thiết kế game V1.1_ Kinh doanh lương thực và tửu lầu.docx`. Mở trực tiếp `index.html` bằng trình duyệt (chạy được qua `file://`), không cần build, không cần mạng, không dùng tài nguyên hay phông chữ bên ngoài.

Bản **3.0.0** bổ sung hệ thống **khế ước chi nhánh tửu lầu** cho con đường Chủ tửu lầu, đồng thời giữ nguyên ba con đường, 3 ô lưu, thành tựu xuyên ván, biểu đồ SVG nội tuyến và áp lực tăng trưởng của bản 2.0.

## Cách chạy

- Mở `index.html` bằng trình duyệt hiện đại (Edge/Chrome/Firefox).
- Không cần cài đặt hay máy chủ.

## Màn hình đầu tiên & ô lưu

- **3 ô lưu độc lập**: mỗi ô chứa một ván riêng, tự động lưu sau mỗi thao tác. Từ danh sách ô có thể chơi tiếp, chơi ván mới, xóa từng ô, hoặc xuất/nhập JSON.
- **Xuất JSON**: tải bản lưu hiện tại với tên `ThuongLo_o{ô}_{con đường}_ngay{ngày}.json`.
- **Nhập JSON**: nhận tệp bản lưu `3.0.0` và vẫn nhận tệp `2.0.0` (tự nâng cấp lên 3.0.0 khi nhập), xem trước thông tin ván và chọn ô lưu đích.
- **Nâng cấp bản lưu 2.0 tự động**: ô lưu 2.0 cũ (`thuonglo_v20_*`) được đọc và chuyển sang khóa 3.0 (`thuonglo_v30_*`) khi mở/lưu; dữ liệu chi nhánh được khởi tạo mặc định, thành tựu/hồ sơ được giữ.
- **Ván mới trong ô hiện tại**: chỉ xóa ván trong ô đang chọn; các ô khác và thành tựu xuyên ván giữ nguyên.
- Khóa lưu trữ: `thuonglo_v30_slot_1..3`, `thuonglo_v30_active_slot`, `thuonglo_v30_profile`.

## Ba con đường & khóa chéo

Chọn một con đường sẽ khóa hai con đường còn lại trong suốt ván:

| Con đường | Mở khóa | Khóa lại |
| --- | --- | --- |
| **Thương nhân lương thực** (`trade`) | Thu mua & mặc cả chợ đầu mối, kho bãi, vận chuyển xa, chợ bán 7 khu vực | Tửu lầu / nấu ăn / ủ rượu / chi nhánh, Chợ Hồ, Thương hội Hồ |
| **Chủ tửu lầu** (`tavern`) | Thu mua nguyên liệu, bếp & thực đơn, phục vụ khách, ủ rượu, nâng cấp tửu lầu, **khế ước chi nhánh** | Vận chuyển xa, chợ bán nông sản, Chợ Hồ, Thương hội Hồ |
| **Thương nhân người Hồ** (`side`) | Chợ Hồ thương, quầy hàng Đường, Thương hội thu mua, kho bãi | Chợ nông dân / mặc cả, vận chuyển xa, chợ bán nông sản, tửu lầu / chi nhánh |

Nguyên tắc kế toán giữ nguyên: tiền tệ tính bằng số nguyên `tiền` (1 vạn = 10 quan = 10.000 tiền; hiển thị `X quan Y mạch Z tiền`), mọi thao tác có bảng dự báo trước khi xác nhận và kết quả thực tế sau đó; mỗi báo cáo ngày thỏa `netProfit === reconciliation` (`assetsEnd - assetsStart`).

## Khế ước chi nhánh (mới ở 3.0)

Tính năng chỉ dành cho **Chủ tửu lầu** (`tavern`), nằm trong **Tửu lầu → tab Chi nhánh**.

### Điều kiện mở

- Tửu lầu cấp **2** trở lên.
- Số chi nhánh đang hiệu lực tối đa theo cấp: cấp 1 = 0, cấp 2 = 1, cấp 3 = 3.
- Mỗi địa điểm chỉ có 1 khế ước đang hiệu lực.
- Sau khi chấm dứt khế ước, địa điểm đó nghỉ **3 ngày** (cooldown).

### Địa điểm

| Địa điểm | Cấp/DT tối thiểu | Bàn | Sức hút | Thuê | Lương | Phí mở | Cọc | Phí thương hiệu cơ sở |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Thành Đông | Lv2 / 20 | 7 | 0.85 | 48 | 40 | 170 | 240 | 80 |
| Thành Nam | Lv2 / 35 | 8 | 0.95 | 55 | 46 | 230 | 320 | 105 |
| Thành Tây | Lv3 / 50 | 10 | 0.90 | 88 | 68 | 360 | 520 | 165 |
| Kinh đô | Lv3 / 65 | 14 | 1.00 | 140 | 105 | 650 | 950 | 280 |

### Ba loại khế ước

| Loại | Vận hành | Cọc | Phí mở | Thuê | Lương | Chia doanh thu | Phí thương hiệu | Khóa | Chuẩn tối thiểu |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| **Thuê quán** | Có | 100% | 100% | 100% | 100% | 0% | 0 | 4 ngày | ≥3 món, điểm TB ≥48 |
| **Hợp tác chia lãi** | Có | 60% | 70% | 65% | 80% | 12% | 0 | 4 ngày | ≥3 món, điểm TB ≥52 |
| **Nhượng quyền thương hiệu** | Không (đối tác tự vận hành) | 0% | 80% | 0 | 0 | 0% | Có | 3 ngày | ≥4 món, điểm TB ≥56 |

- **Phí thương hiệu / đêm** (nhượng quyền, khi đạt chuẩn): `brandFeeBase × (0.7 + danhTiếngTửuLầu/100 × 0.6)`.
- Chi nhánh chia lãi có hệ số nhu cầu +8%; không có loại nào giảm nhu cầu gốc.

### Chuẩn vận hành & lỗi

- Chuẩn căn cứ vào **thực đơn quán chính đang bật**: số món đang bật và điểm món trung bình (điểm món tính theo độ tươi/tay nghề/vệ sinh/thiết bị như quán chính).
- Đêm **không đạt chuẩn**: không có khách/doanh thu/phí thương hiệu, ghi **+1 lỗi**; chi nhánh đang vận hành vẫn phải trả thuê + lương cố định.
- Đạt chuẩn liên tục sẽ xóa lỗi về 0.
- Đủ **3 lỗi liên tiếp**: khế ước tự chấm dứt, **mất cọc** (ghi vào chi phí chi nhánh, không hoàn tiền mặt), uy tín thanh toán −4, danh tiếng tửu lầu −2, địa điểm vào cooldown 3 ngày.

### Ký / chấm dứt

- **Ký khế ước**: trả ngay **cọc + phí mở**. Phí mở là chi phí ngày ký (`branchCost`); cọc chuyển thành tài sản `cọc khế ước chi nhánh` (`depositOut`, không tính là chi phí). Modal ký hiển thị đầy đủ điều kiện, điều khoản, dự phóng đêm thấp/cơ sở/cao và tác động tiền mặt/tài sản.
- **Chấm dứt hợp lệ** (hết khóa): hoàn toàn bộ cọc về tiền mặt (`depositRefund`, không ảnh hưởng lợi nhuận).
- **Chấm dứt sớm** (còn khóa): mất toàn bộ cọc, ghi vào chi phí chi nhánh (giảm lợi nhuận/tài sản), không có tiền hoàn về.
- Khi chấm dứt, chi nhánh ngừng hoạt động ngay từ đêm đó.

### Vận hành đêm & kế toán

- Chi nhánh chạy trong `endDay` sau khi tính quán chính.
- Chi nhánh đang vận hành: ước tính khách theo dân số vùng, sức hút địa điểm, biến động mùa/sự kiện, danh tiếng, chất lượng/giá/thực đơn/WOM của quán chính và áp lực đối thủ (×0.88 khi danh tiếng ≥76). Khách tối đa = `số bàn × 4`.
- Mỗi khách chọn món theo mức hấp dẫn; nguyên liệu lấy từ **kho chung (FIFO)**. Nếu thiếu, chi nhánh mua tại chỗ với giá cao hơn (`giá mua cơ sở × hệ số giá vùng × localBuyMult`), ghi vào chi phí chi nhánh.
- Báo cáo/ledger có: `Doanh thu chi nhánh`, `Chi phí chi nhánh`, `Cọc chi nhánh đã trả/hoàn`, dòng cọc đang giữ trong tổng tài sản, và mục “Khế ước chi nhánh” với kết quả từng chi nhánh.
- Dự phóng trong modal dùng giả định mua nguyên liệu tại chỗ (trần chi phí); thực tế lấy kho có thể rẻ hơn, phần lấy kho được phản ánh ở giá vốn cuối ngày.

## Tuyến phụ: Thương nhân người Hồ (giữ nguyên 2.0)

- Chợ Hồ thương mở ngày 1,4,7,10...; 4-6 chào hàng (len dạ, da thú, hồ tiêu, lưu ly, hổ phách, ngọc thạch) theo uy tín Hồ thương.
- Mua bằng tiền hoặc đổi hàng Đường (trà/tơ lụa/gốm sứ) với định giá đổi rõ ràng.
- Rủi ro biên ải 3%–12% (giảm theo uy tín Hồ thương), cướp dọc đường mất 10%–25% số lượng đơn.
- Thương hội thu mua 3 đơn vị/ngày, thu mua hàng Hồ theo phẩm chất FIFO và thuế từng nơi.
- Mọi hoạt động Hồ chỉ dành cho con đường `side`.

## Mục tiêu ván & thành tựu xuyên ván

- Mỗi con đường có mục tiêu ván hiển thị ở Tổng quan.
- Chủ tửu lầu có **6 mục tiêu** (thêm “Ký khế ước chi nhánh đầu tiên”).
- **13 thành tựu xuyên ván** lưu trong `thuonglo_v30_profile`: các mốc cũ của 2.0 + **Khế ước đầu tiên**, **Mạng lưới ba chi nhánh**, **Doanh thu chi nhánh 10 quan**.

## Áp lực tăng trưởng nhẹ

| Con đường | Ngưỡng | Tác động mỗi ngày |
| --- | --- | --- |
| Thương nhân lương thực | Tổng tài sản ≥ 30.000 tiền | Phí giấy phép thương hội **40 tiền/ngày** |
| Chủ tửu lầu | Danh tiếng tửu lầu ≥ 76 | Phí giấy phép **30 tiền/ngày** và đối thủ cạnh tranh làm lượng khách (quán chính & chi nhánh) còn **88%** |
| Thương nhân người Hồ | Tổng tài sản ≥ 30.000 tiền | Thuế quan biên ải & giấy phép **35 tiền/ngày** |

## Cấu trúc tệp

```text
game2/
├── index.html          # khung ứng dụng, nạp script theo thứ tự cố định
├── styles.css          # giao diện giấy dó / mực son / ngọc bích (gồm khối 3.0)
├── data.js             # số liệu cân bằng, chi nhánh, thành tựu, đường
├── engine.js           # công thức thuần: giá, uy tín, chi nhánh, dự phóng, mục tiêu
├── sim.js              # trạng thái ván, thao tác, chi nhánh, kết thúc ngày, kế toán
├── core.js             # ô lưu 3.0, migrate 2.0, hồ sơ thành tựu, điều hướng, modal
├── views-trade.js      # Tổng quan, Thu mua, Kho bãi, Vận chuyển, Chợ bán
├── views-rest.js       # Tửu lầu (kể cả Chi nhánh), Báo cáo, Kết thúc ngày, Cẩm nang
├── views-meta.js       # sparkline SVG, biểu đồ tài sản, thẻ mục tiêu, thành tựu
├── views-side.js       # Chợ Hồ, quầy Đường, Thương hội, báo cáo tuyến phụ
├── tests/test.js       # kiểm thử logic Node (không cần trình duyệt)
├── backup/             # bản sao lưu v1.0/v2.0 + README các bản
└── Form thiết kế game V1.1_ Kinh doanh lương thực và tửu lầu.docx  # đề bài gốc
```

- Script chạy theo thứ tự: `data.js → engine.js → sim.js → core.js → views-trade.js → views-rest.js → views-meta.js → views-side.js`.
- Biến toàn cục: `window.GAME_DATA`, `window.Engine`, `window.Sim`, `window.App`.
- Số liệu cân bằng tập trung ở `data.js` (kể cả `DATA.branches`, `DATA.ho`, `DATA.growthPressure`, `DATA.achievements`).
- Bản backup v1.0/v2.0 và tệp docx gốc được giữ nguyên.

## Kiểm thử

Chạy từ thư mục game:

```powershell
node tests/test.js
```

Bộ kiểm thử 3.0.0 kiểm tra tiền tệ/mùa/giá, các thao tác và khóa chéo của ba con đường, tuyến Hồ 2.0, áp lực tăng trưởng, lịch sử giá, mục tiêu/thành tựu, xuất-nhập/tương thích trạng thái, và hệ thống chi nhánh v3.0 (điều kiện ký, cọc/phí mở, dự phóng, vận hành đêm thuê quán/chia lãi/nhượng quyền, lỗi/đình chỉ, chấm dứt hoàn cọc/mất cọc, cooldown, bất biến kế toán) cùng fuzz **3 con đường × 5 seed × 22 ngày = 330 báo cáo**.

Kết quả chạy gần nhất:

```text
✅ Tất cả kiểm thử đạt: {
  reports: 330,
  dishes: 1941,
  shipments: 41,
  wineVats: 296,
  hoBuys: 77,
  hoBarters: 96,
  tangBuys: 125,
  guildRevenue: 32085,
  branchSigned: 18,
  branchNights: 109,
  branchRevenue: 64763,
  branchEvents: 110
}
```

## Ghi chú phát hành 3.0

- Thêm tab **Chi nhánh** trong Tửu lầu (chỉ tavern).
- Thêm dự phóng/khế ước/chấm dứt chi nhánh với kiểm tra đầy đủ trước khi xác nhận.
- Thêm dòng chi nhánh vào kết thúc ngày, kết quả đêm, báo cáo và sổ cái.
- Tự nâng cấp bản lưu 2.0.0 lên 3.0.0; giữ nguyên thành tựu.
- Không dùng build tool/tài nguyên ngoài; chạy `file://`.
