# Hệ thống GNav Nội Bộ Full (App Điện Thoại + App Bản Đồ Đồng Hồ Xiaomi Smart Band 9)

Bộ mã nguồn đầy đủ gồm **3 thành phần** giúp hiển thị trực tiếp **Bản đồ dẫn đường Vector, tốc độ, biển giới hạn, camera và xoay ngang cổ tay** lên màn hình **Xiaomi Smart Band 9** giống G Navigation:

1. **`gnav-internal/`** — App Điện thoại (**Android & iOS** - React Native Expo):
   - Bản đồ dẫn đường GPS từng chặng, giọng nói tiếng Việt (`vi-VN`), cảnh báo tốc độ / camera (OSM + OSRM + Overpass miễn phí 100%, hoặc dán Google Maps API Key).
   - Giao diện Dark Mode & hệ thống **Tùy chỉnh giao diện** giống 17 ảnh mẫu.
   - Chiếu đường đi phía trước sang hệ tọa độ Vector theo hướng xe (**Head-Up**) và truyền thời gian thực sang đồng hồ Xiaomi Smart Band 9.
2. **`gnavi-band9-vela/`** — App Đồng hồ **Gnavi 222** (Xiaomi Vela JS QuickApp `.rpk` cho màn hình `192 × 490` của Smart Band 9):
   - Vẽ trực tiếp bản đồ đường đi, ngã rẽ, chấm GPS, biển tốc độ đỏ-trắng, tốc độ hiện tại, cảnh báo camera lên `<canvas>` của Band 9.
   - Tự xoay ngang `490 × 192` khi chọn **Tay trái / Tay phải**, tự hạ độ sáng khi bật **Tiết kiệm pin**, và rung cổ tay theo đúng số nhịp cài đặt.
   - Đã tạo sẵn chứng chỉ ký `.rpk` (`sign/debug`, `sign/release`), keystore đồng bộ cho Android (`gnav-shared-keystore.p12`) và icon `logo.png`.
3. **`vela-relay-server/`** — Cầu nối truyền gói Vector Map siêu nhẹ (~350 bytes/giây) qua Bluetooth của Mi Fitness (`@system.fetch`), hoạt động trên **cả Android, iPhone (iOS) và Expo Go**:
   - `local-lan-relay.js`: Chạy thử ngay trong mạng Wi-Fi nhà bằng 1 lệnh `node local-lan-relay.js` (không cần cài thêm thư viện).
   - `cloudflare-worker.js`: Deploy miễn phí 100% lên Cloudflare Workers để dùng 4G/5G khi đi xe ngoài đường.

---

## Quy trình cài đặt & chạy nhanh

### A. Chạy thử tại nhà trên Điện thoại + Đồng hồ
1. **Chạy Relay nội bộ trên máy tính:**
   ```powershell
   cd vela-relay-server
   node local-lan-relay.js
   ```
   *(Màn hình sẽ in ra địa chỉ IP Wi-Fi, ví dụ `http://192.168.1.100:18990`).*
2. **Chạy App điện thoại (`gnav-internal`):**
   ```powershell
   cd gnav-internal
   npm install
   npx expo start
   ```
   Quét mã QR bằng **Expo Go** (hoặc build file `.apk` bằng `eas build -p android --profile preview`).
3. **Build & Cài app `Gnavi` (`.rpk`) lên Xiaomi Smart Band 9:**
   - Mở thư mục `gnavi-band9-vela` bằng **Xiaomi Vela AIoT-IDE** → bấm **Package** để lấy file `.rpk` trong `dist/`.
   - Dùng app **AstroBox** trên điện thoại đẩy file `.rpk` lên **Xiaomi Smart Band 9**.
   - Mở **Gnavi** trên đồng hồ, nhập cùng Mã PIN `8899` và URL Relay trên app điện thoại (**tab Kết nối**) → bấm **Gửi Bản đồ thử** hoặc bắt đầu dẫn đường!

### B. Đi xe ngoài đường qua 4G/5G (Không cần bật máy tính)
1. Deploy `vela-relay-server/cloudflare-worker.js` lên tài khoản Cloudflare miễn phí (`npx wrangler deploy`) để nhận link `https://gnav-vela-relay.<tên-bạn>.workers.dev`.
2. Dán link đó vào dòng `CUSTOM_CLOUD_RELAY_URL` trong `gnavi-band9-vela/src/pages/pair/pair.ux` (trước khi build `.rpk`) và nhập vào ô **URL Relay** trong tab **Kết nối** của app điện thoại.
