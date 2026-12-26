# Prompt gửi cho Agent bên TikTok Shop (Bản chuẩn v2)

Copy toàn bộ nội dung bên dưới gửi cho Antigravity / Agent của bạn kèm file `watcher_template.py`:

---

Mình có bộ khung `watcher_template.py` (Python + Playwright + Chrome profile riêng) dùng để trực tin nhắn nền mà **0 tốn quota AI** (giữ 1 trình duyệt nền sống suốt, mỗi chu kỳ chỉ `reload()` và đọc trực tiếp JSON API của sàn). Hãy giúp mình tùy biến nó cho **TikTok Shop Seller Center Chat**:

1. **Cấu hình URL & kiểm tra đăng nhập:**
   - Cập nhật `CHAT_URL`, `CHAT_HOST_PREFIX`, và `is_login_url()` cho đúng TikTok Shop Seller Center Chat.
   - Đảm bảo `run_login()` đợi redirect ban đầu (5s) và chỉ coi là login xong khi URL thuộc `CHAT_HOST_PREFIX` ổn định 2 lần liên tiếp.

2. **Đăng nhập lần đầu:**
   - Chạy `python watcher_template.py --login` để mình đăng nhập **đúng shop** TikTok (lưu session vào `.chrome-profile-watcher/`). Nhớ thêm `.chrome-profile-watcher/` và `watcher_state.json` vào `.gitignore`.

3. **Bắt API thật (không dựa vào regex DOM):**
   - Sau khi đăng nhập xong, chạy 1 script debug ngắn (chụp screenshot + log các API JSON response khi mở trang Chat) để xác định chính xác:
     - `shop_id` (khóa cứng vào `DEFAULT_EXPECTED_SHOP_ID` để chống đăng nhập nhầm shop khác — báo `ALERT_WRONG_SHOP` nếu lệch).
     - `unread`, `unreplied`, `manual_replied` (đối chiếu khớp với số hiển thị trên giao diện thật của shop!).
     - `unreplied_buyers` (danh sách tên khách + nội dung tin nhắn cuối).
   - Cập nhật hàm `handle_response(resp)` trong `extract_api_snapshot()`.

4. **Test kiểm chứng trước khi chạy thật:**
   - Mình sẽ dùng tài khoản phụ nhắn thử 1 tin, chạy `python watcher_template.py --once` (và test thử `--interval 30`) để chắc chắn watcher bắt trúng tên khách + nội dung tin nhắn cuối + đúng `shop_id`.

5. **Chạy nền tần suất an toàn:**
   - Sau khi test chuẩn, tắt cron AI định kỳ (nếu có) và chạy `python watcher_template.py --interval 150` (2.5 phút/lần trong khung `08:00 – 23:00`).
   - Khi nào watcher dừng và báo `ALERT_NEW_MESSAGE`, bạn mới mở browser subagent (model `flash`) vào đọc và trả lời khách theo quy chuẩn shop, gửi xong thì bật lại watcher.
   - Nếu báo `ALERT_LOGIN_REQUIRED` hoặc `ALERT_WRONG_SHOP` thì báo ngay cho mình đăng nhập lại.
