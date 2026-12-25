# Shopee Chat Watcher (Tiết kiệm 80–90% Quota AI)

Script Python + Playwright chạy ngầm kiểm tra `Chưa đọc` / `Chưa phản hồi` trên Shopee Kênh Người Bán (`0` tốn quota AI). Chỉ khi có tin nhắn mới, script mới dừng và báo `ALERT_NEW_MESSAGE` để AI vào xử lý.

## 1. Yêu cầu
- Python 3.10+
- Google Chrome đã cài trên máy
- Cài thư viện Playwright:
  ```powershell
  pip install playwright
  ```

## 2. Đăng nhập Shopee lần đầu (1 lần duy nhất)
Chạy lệnh sau để mở cửa sổ Chrome riêng và đăng nhập Shopee Seller Center:
```powershell
python watcher/shopee_chat_watcher.py --login
```
Sau khi đăng nhập thành công vào trang Chat, phiên đăng nhập sẽ được lưu vào `.chrome-profile-watcher/`.

## 3. Chạy quét nền
- Kiểm tra 1 lần:
  ```powershell
  python watcher/shopee_chat_watcher.py --once
  ```
- Chạy nền liên tục (mặc định quét mỗi 150 giây trong khung `08:00 – 23:00`):
  ```powershell
  python watcher/shopee_chat_watcher.py --interval 150
  ```

## 4. Tích hợp với Antigravity
Khi dùng Antigravity, chỉ cần nhắn:
> *"Chạy `python watcher/shopee_chat_watcher.py --interval 150` ở chế độ nền; khi nào có `ALERT_NEW_MESSAGE` thì vào trả lời khách theo chuẩn shop rồi chạy lại watcher."*
