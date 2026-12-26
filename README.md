# Thương Lộ 2.0.0 — Kinh doanh lương thực & tửu lầu thời Đường

![Phiên bản](https://img.shields.io/badge/version-2.0.0-b03a2e)
![Nền tảng](https://img.shields.io/badge/platform-Windows%2010%2F11%20x64-2c5240)
![Chế độ](https://img.shields.io/badge/mode-offline-f1b02a)
![Đóng gói](https://img.shields.io/badge/dist-Electron%2045.8.2-3e5670)

**Thương Lộ 2.0.0** là game quản lý thương mại 2D lấy bối cảnh thời Đường, chơi hoàn toàn **offline**. Bạn chọn một trong ba con đường để khởi nghiệp: buôn lương thực, mở tửu lầu, hoặc trở thành thương nhân người Hồ giao thương dọc biên ải. Mỗi quyết định đều có bảng dự báo trước khi xác nhận và báo cáo tài chính đối chiếu sau mỗi ngày.

> Kho này phân phối **bản desktop đã đóng gói sẵn cho Windows 64-bit** — chỉ cần tải ZIP, giải nén và chạy `ThuongLo.exe`, không cần cài đặt, không cần Node.js hay kết nối Internet.

---

## Tải xuống & chạy

[![Tải bản desktop v2.0.0](https://img.shields.io/badge/download-v2.0.0-2c5240?style=for-the-badge&logo=windows&logoColor=white)](./ThuongLo-Desktop-v2.0.0-win32-x64.zip)

1. Tải tệp **`ThuongLo-Desktop-v2.0.0-win32-x64.zip`** (≈ 151 MiB) ở thư mục gốc kho này.
2. Giải nén **toàn bộ** tệp ZIP; bạn sẽ có thư mục `ThuongLo-2.0.0-win32-x64`.
3. Mở thư mục và chạy **`ThuongLo.exe`** — không chạy trực tiếp từ trong ZIP.
4. Nếu Windows SmartScreen hiện cảnh báo (bản dựng chưa ký số), chọn **More info → Run anyway**.

> **Lưu ý Git LFS:** tệp ZIP được lưu bằng **Git LFS** vì vượt giới hạn 100 MB của Git thường. Khi clone kho, hãy cài sẵn Git LFS (`git lfs install`) rồi chạy `git lfs pull` nếu tệp chưa được tải. GitHub Desktop tự xử lý; trên web chỉ cần bấm vào tệp ZIP để tải.

### Yêu cầu hệ thống

| Hạng mục | Yêu cầu |
| --- | --- |
| Hệ điều hành | Windows 10 / Windows 11 (64-bit) |
| Dung lượng sau giải nén | Khoảng 358 MB |
| Kết nối mạng | Không cần — chơi hoàn toàn offline |
| Cài đặt thêm | Không cần Node.js, trình duyệt hay runtime phụ |

---

## Điểm nổi bật của phiên bản 2.0.0

- **Ba con đường chơi, khóa chéo rõ ràng** — chọn một con đường sẽ khóa hai con đường còn lại trong suốt ván:
  - **Thương nhân lương thực:** thu mua, kho bãi, vận chuyển xa và chợ bán nông sản.
  - **Chủ tửu lầu:** thu mua nguyên liệu, bếp & thực đơn, phục vụ khách, ủ rượu và nâng cấp tửu lầu.
  - **Thương nhân người Hồ (tuyến phụ):** Chợ Hồ thương, quầy hàng Đường, thương hội thu mua, kho bãi và rủi ro biên ải.
- **Ba ô lưu độc lập** — mỗi ô chứa một ván riêng và tự động lưu sau mỗi thao tác; hỗ trợ **xuất/nhập JSON** để sao lưu hoặc chuyển máy.
- **Mục tiêu ván chơi & thành tựu xuyên ván** — 5 mục tiêu cho mỗi con đường và 10 thành tựu được ghi nhớ qua mọi ô lưu.
- **Chợ Hồ thương sống động** — đoàn Hồ thương đến mỗi 3 ngày (ngày 1, 4, 7…), bày 4–6 chào hàng sản vật phương Tây; có thể mua bằng tiền hoặc đổi bằng Trà, Tơ lụa, Gốm sứ.
- **Thương hội thu mua hằng ngày** — 3 thương hội ở các khu vực khác nhau, giá mua phụ thuộc phẩm chất lô hàng và uy tín Hồ thương.
- **Kế toán minh bạch** — dự báo đầy đủ trước mọi giao dịch; báo cáo ngày luôn thỏa bất biến `lợi nhuận ròng = đối chiếu tài sản` (`assetsEnd − assetsStart`).
- **Biểu đồ SVG nội tuyến** — lịch sử giá 12 ngày cho các mặt hàng tại từng khu vực và biểu đồ tổng tài sản 10 ngày gần nhất trong báo cáo.
- **Áp lực tăng trưởng nhẹ** — phí giấy phép và đối thủ cạnh tranh xuất hiện khi cơ nghiệp đạt ngưỡng lớn, luôn được dự báo trước.

---

## Ba con đường & khóa chéo

| Con đường | Được mở | Bị khóa |
| --- | --- | --- |
| **Thương nhân lương thực** (`trade`) | Thu mua & mặc cả nông sản, kho bãi, vận chuyển xa, chợ bán 7 khu vực | Tửu lầu / nấu ăn / ủ rượu, Chợ Hồ, Thương hội Hồ |
| **Chủ tửu lầu** (`tavern`) | Thu mua nguyên liệu, bếp & thực đơn, phục vụ khách, ủ rượu, nâng cấp tửu lầu | Vận chuyển xa, chợ bán nông sản, Chợ Hồ, Thương hội Hồ |
| **Thương nhân người Hồ** (`side`) | Chợ Hồ thương, quầy hàng Đường, Thương hội thu mua, kho bãi | Chợ nông dân / mặc cả, vận chuyển xa, chợ bán nông sản, tửu lầu |

### Tuyến phụ: Thương nhân người Hồ

- **Đoàn Hồ thương** đến vào các ngày **1, 4, 7, 10…** (`isHoDay`), mỗi phiên có **4–6 chào hàng**:
  - Len dạ, Da thú — mở từ uy tín 0.
  - Hồ tiêu — mở từ uy tín 10.
  - Lưu ly — mở từ uy tín 20.
  - Hổ phách — mở từ uy tín 40.
  - Ngọc thạch — mở từ uy tín 55.
- **Hình thức mua:** trả tiền mặt hoặc **đổi hàng Đường** (Trà, Tơ lụa, Gốm sứ mua tại quầy hàng Đường). Giá trị hàng đổi khoảng **86%** giá trị hàng Hồ; hệ thống ưu tiên loại hàng đang thiếu ít nhất trong kho.
- **Rủi ro biên ải:** cơ bản `12% − uy tín Hồ thương × 0,08%`, giới hạn **3%–12%**. Nếu bị cướp, mất **10%–25%** số lượng đơn; phần mất ghi vào hao hụt cuối ngày. Hàng mua tại quầy Đường có rủi ro 0%.
- **Thương hội thu mua:** mỗi ngày có 3 thương hội đặt mua sản vật Hồ; bán ngay lấy tiền mặt, không chịu rủi ro biên ải. Giá mua phụ thuộc khu vực, phẩm chất và uy tín Hồ thương.
- **Uy tín Hồ thương** khởi đầu 30/100: mua hàng Hồ `+0,7`, đổi hàng Đường `+1,0`, bán cho thương hội `+0,4` mỗi đơn.

### Áp lực tăng trưởng nhẹ

| Con đường | Ngưỡng kích hoạt | Tác động mỗi ngày |
| --- | --- | --- |
| Thương nhân lương thực | Tổng tài sản ≥ 30.000 tiền | Phí giấy phép thương hội **40 tiền/ngày** |
| Chủ tửu lầu | Danh tiếng tửu lầu ≥ 76 | Phí giấy phép **30 tiền/ngày** + đối thủ làm lượng khách dự kiến còn **88%** |
| Thương nhân người Hồ | Tổng tài sản ≥ 30.000 tiền | Thuế quan biên ải & giấy phép **35 tiền/ngày** |

Mức phí và hệ số đối thủ luôn hiển thị trước trong hộp **Kết thúc ngày** và ghi rõ trong báo cáo ngày.

---

## Ô lưu, mục tiêu & thành tựu

- **Ba ô lưu** riêng biệt: `thuonglo_v20_slot_1`, `thuonglo_v20_slot_2`, `thuonglo_v20_slot_3`; ô đang chọn lưu ở `thuonglo_v20_active_slot`. Bản lưu cũ 1.x (`thuonglo_v12_save`) được bỏ qua an toàn.
- **Xuất JSON:** tải bản lưu hiện tại với tên `ThuongLo_o{số}_{con đường}_ngay{ngày}.json`.
- **Nhập JSON:** xem trước thông tin ván và chọn ô lưu đích; tệp lỗi hoặc sai định dạng bị từ chối, không ghi đè dữ liệu đang có.
- **Ván mới trong ô hiện tại:** chỉ xóa ván trong ô đang chọn, các ô khác và thành tựu xuyên ván vẫn được giữ nguyên.
- **5 mục tiêu mỗi con đường** hiển thị tiến độ ngay ở Tổng quan.
- **10 thành tựu xuyên ván** lưu trong `thuonglo_v20_profile`, xem qua nút **功** trên thanh trên cùng. Hoàn thành cả ba con đường để mở thành tựu *Trải nghiệm đủ ba con đường*.
- **Lịch sử giá:** mỗi ngày chụp giá bán lẻ của 7 nông sản cơ sở và 6 sản vật Hồ tại 7 khu vực, lưu tối đa 12 ngày; hiển thị sparkline SVG trên thẻ khu vực và thẻ thương hội.
- **Báo cáo ngày:** đầy đủ doanh thu, chi phí, tồn kho, tài sản, dòng tiền và biểu đồ tổng tài sản 10 phiên gần nhất.

---

## Cách chơi nhanh

1. Chọn một trong **3 ô lưu** ở màn hình đầu tiên.
2. Chọn **một con đường** — hai con đường còn lại sẽ khóa trong suốt ván.
3. Mỗi ngày thực hiện các thao tác mua bán / sản xuất / giao dịch; mọi giao dịch đều có hộp xem trước trước khi xác nhận.
4. Bấm **Kết thúc ngày** để xem tóm tắt chi phí, rủi ro và dự báo trước khi chốt sổ.
5. Đọc **Báo cáo ngày** để đối chiếu lợi nhuận và tài sản, rồi tiếp tục sang ngày mới.

> Game **không** có hệ thống đơn hàng ràng buộc hay khoản vay (các tính năng Gói C không nằm trong phiên bản 2.0.0).

### Phím tắt & thao tác

- Trò chơi vận hành hoàn toàn bằng **chuột** trên giao diện.
- Nút **Đổi ô lưu** ở menu trái hoặc chip ô lưu trên thanh trên cùng đưa về màn hình quản lý 3 ô lưu.
- Nút **功** mở danh sách thành tựu và mục tiêu ván hiện tại.
- Dữ liệu được **tự động lưu** sau mỗi thao tác vào ô đang chọn.

---

## Nội dung kho

| Tệp | Mô tả |
| --- | --- |
| [`ThuongLo-Desktop-v2.0.0-win32-x64.zip`](./ThuongLo-Desktop-v2.0.0-win32-x64.zip) | Bản desktop Windows 64-bit đã đóng gói sẵn (Electron 45.8.2), lưu bằng Git LFS |
| `README.md` | Tài liệu giới thiệu, hướng dẫn tải và chơi |
| `.gitattributes` | Cấu hình Git LFS cho tệp ZIP |

Kho này chỉ chứa **bản phát hành đóng gói**; mã nguồn không được đưa vào kho.

---

## Kiểm tra toàn vẹn

| Tệp | SHA-256 |
| --- | --- |
| `ThuongLo-Desktop-v2.0.0-win32-x64.zip` | `90DA60DAED0376F35C1FD52CFF8BBCDB7ABF3B25E956FD6F82105C0C0C1BD4D7` |
| `ThuongLo.exe` (sau khi giải nén) | `91E34EF103E0A1E5C21364323576EE4EC0E8DFAE787FD407B6D332CA26AC9E93` |

Kiểm tra trên PowerShell:

```powershell
Get-FileHash .\ThuongLo-Desktop-v2.0.0-win32-x64.zip -Algorithm SHA256
```

---

## Công nghệ

- **Giao diện:** HTML5, CSS3 và JavaScript thuần — không framework, không tài nguyên hay font bên ngoài.
- **Đóng gói desktop:** Electron 45.8.2 (Windows x64), toàn bộ runtime và game nằm trong gói giải nén.
- **Lưu trữ:** `localStorage` của ứng dụng desktop, dữ liệu nằm trên máy người chơi.
- **Biểu đồ:** SVG nội tuyến vẽ trực tiếp, không cần thư viện hay mạng.

---

## Câu hỏi thường gặp

**Windows hiện cảnh báo “Windows protected your PC” khi mở?**
Bản dựng chưa ký số nên SmartScreen có thể cảnh báo. Chọn **More info → Run anyway**.

**Mở game bị lỗi hoặc thiếu tệp?**
Hãy giải nén toàn bộ tệp ZIP ra một thư mục và chạy `ThuongLo.exe` bên trong thư mục `ThuongLo-2.0.0-win32-x64`.

**Dữ liệu lưu ở đâu?**
Trong thư mục người dùng của ứng dụng: `%APPDATA%\ThuongLo`. Xóa thư mục này sẽ đặt lại toàn bộ ô lưu và thành tựu.

**Có cần mạng, Node.js hay cài đặt gì không?**
Không. Game chạy hoàn toàn offline sau khi giải nén.

**Có bản cho macOS, Linux hay điện thoại không?**
Phiên bản 2.0.0 hiện chỉ phát hành cho Windows 10/11 64-bit.

**Tại sao tệp ZIP không tải được khi clone kho?**
Tệp dùng Git LFS. Cài Git LFS, chạy `git lfs install` và `git lfs pull`, hoặc tải trực tiếp tệp ZIP từ trang kho trên GitHub.

---

## Lịch sử phiên bản

### v2.0.0 — 26/12/2026

- Mở khóa con đường thứ ba **Thương nhân người Hồ** với Chợ Hồ thương, quầy hàng Đường, thương hội thu mua và rủi ro biên ải.
- Bổ sung **3 ô lưu**, xuất/nhập JSON và màn hình quản lý ô lưu.
- Bổ sung **5 mục tiêu mỗi con đường** và **10 thành tựu xuyên ván**.
- Bổ sung biểu đồ SVG, lịch sử giá 12 ngày và biểu đồ tài sản trong báo cáo.
- Bổ sung áp lực tăng trưởng nhẹ (phí giấy phép, thuế quan biên ải, đối thủ cạnh tranh).
- Đóng gói bản desktop Windows 64-bit chạy độc lập, không cần trình duyệt.

### v1.x

- Hai con đường Thương nhân lương thực và Chủ tửu lầu; hệ thống thu mua, vận chuyển, tửu lầu, nấu ăn và ủ rượu.

---

## Giấy phép & ghi công

Dự án cá nhân, **chưa phát hành giấy phép mã nguồn mở** (`UNLICENSED`). Vui lòng liên hệ tác giả nếu muốn sử dụng lại hoặc phân phối lại.

Nội dung được xây dựng theo tài liệu thiết kế *“Form thiết kế game V1.1 — Kinh doanh lương thực và tửu lầu”*.
