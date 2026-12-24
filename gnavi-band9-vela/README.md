# Gnavi 222 — App Bản đồ cho Xiaomi Smart Band 9 (Vela OS QuickApp `.rpk`)

Đây là ứng dụng chạy trực tiếp trên mặt đồng hồ **Xiaomi Smart Band 9** (màn hình viên thuốc AMOLED `192 × 490`), nhận dữ liệu đường đi Vector thời gian thực từ app điện thoại **GNav Nội Bộ** và vẽ trực tiếp bản đồ lên cổ tay giống hệt G Navigation.

---

## 1. Tính năng trên mặt đồng hồ Band 9

- **Vẽ Bản đồ Vector 2D trực tiếp trên `<canvas>` 192×490**:
  - Đường lộ trình màu xanh dương viền trắng theo góc nhìn người lái (**Head-Up**), chấm vị trí GPS + mũi tên xe, các khối phố và ngã rẽ phía trước.
  - Biển giới hạn tốc độ đỏ-trắng (`50`) + Vòng tròn tốc độ hiện tại (`34 km/h`, tự đổi sang đỏ khi vượt tốc độ).
  - Cảnh báo `Camera 350 m`, đồng hồ giờ hiện tại, giờ đến dự kiến (ETA), mũi tên hướng rẽ, khoảng cách và tên đường tiếng Việt có dấu.
- **Hỗ trợ Xoay ngang cổ tay (`Tay trái` / `Tay phải`)**:
  - Khi bạn chuyển sang *Tay trái* hoặc *Tay phải* trên điện thoại, mặt đồng hồ tự động xoay hệ tọa độ Canvas sang `490 × 192` nằm ngang để đọc thẳng khi tay đang cầm ghi-đông xe máy!
- **Phần cứng thật trên Band 9**:
  - `@system.vibrator`: Rung đúng số nhịp (`1 / 2 / 3`) khi sắp rẽ, tới điểm rẽ, vượt tốc độ hoặc gặp camera.
  - `@system.brightness`: Tự giữ sáng màn hình khi dẫn đường, hỗ trợ **Tiết kiệm pin** (tự hạ độ sáng màn hình xuống mức tối khi còn xa chỗ rẽ, tự sáng rực lại khi gần tới ngã rẽ).
- **2 kênh nhận dữ liệu từ điện thoại**:
  1. **Vela Map Relay (`@system.fetch` qua Bluetooth Mi Fitness)**: Chạy được với **cả Android, iPhone (iOS) và Expo Go** thông qua Mã PIN 4 số (`8899`)!
  2. **Xiaomi Native BLE Interconnect (`@system.interconnect`)**: Truyền offline trực tiếp qua Mi Fitness trên Android khi đóng gói APK kèm `xms-wearable-lib.aar` và ký bằng file `sign/release/gnav-shared-keystore.p12` (đã tạo sẵn cùng khóa RSA với `.rpk`!).

---

## 2. Cách xuất file `.rpk` và cài lên Xiaomi Smart Band 9

> Dự án đã được tạo sẵn cặp chứng chỉ ký (`sign/debug` & `sign/release`) và icon `src/common/logo.png` — bạn không cần tự chạy OpenSSL nữa.

### Bước 1: Build ra file `.rpk`
1. Tải công cụ chính thức **Xiaomi Vela AIoT-IDE** (miễn phí của Xiaomi dành cho Windows/macOS).
2.*(Tùy chọn đi ngoài đường 4G/5G)*: Mở file `src/pages/pair/pair.ux`, dán link Cloudflare Worker của bạn vào dòng `CUSTOM_CLOUD_RELAY_URL`.
3. Trong AIoT-IDE: chọn **Open Project** → trỏ tới thư mục `gnavi-band9-vela`.
4. Bấm nút **Build / Package** trên thanh công cụ → File **`com.internal.gnav.release.rpk`** (hoặc `.debug.rpk`) sẽ xuất hiện trong thư mục `dist/`.

### Bước 2: Cài `.rpk` lên Xiaomi Smart Band 9 (bằng AstroBox)
1. Đảm bảo Band 9 đã kết nối với app **Mi Fitness** trên điện thoại.
2. Mở app **AstroBox** (tải tại https://abox.run cho Android hoặc iOS) → kết nối với **Xiaomi Smart Band 9**.
3. Chọn mục **Install `.rpk` / Push App** → chọn file `com.internal.gnav...rpk` vừa build ở Bước 1.
4. Đợi khoảng 15–30 giây là icon màu xanh **Gnavi** xuất hiện ngay trong menu ứng dụng trên đồng hồ Xiaomi Smart Band 9!

### Bước 3: Mở bản đồ & ghép đôi với điện thoại
1. Mở app **Gnavi** trên đồng hồ.
2. **Chạm đúp** vào mặt đồng hồ (hoặc bấm vào góc phải trên `PIN 8899`) để mở màn hình cài đặt trên đồng hồ:
   - Bạn có thể bấm **"Chạy Demo Bản đồ"** để xem ngay bản đồ chuyển động và rung thử ngay trên cổ tay!
   - Chọn chế độ Relay và kiểm tra **Mã PIN** (mặc định `8899`).
3. Trên điện thoại: Mở **GNav Nội Bộ → tab Kết nối**, nhập cùng URL Relay + Mã PIN `8899` → bấm **"Gửi Bản đồ thử"** hoặc mở bản đồ tìm đường rồi bắt đầu chạy xe!
