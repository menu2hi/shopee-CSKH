# Shopee Flash Sale Auto

Tự động tạo chương trình Flash Sale của Shop hàng ngày từ mẫu có sẵn (`?from=...`).

## Quy tắc hoạt động
1. **Số lượng khuyến mãi:**
   - Mặc định điền `3` cho tất cả phân loại hàng.
   - Nếu kho không đủ (`kho < 3`): tự động lấy **tối đa theo kho** (`kho = 2` -> `2`, `kho = 1` -> `1`).
   - Chỉ tắt & bỏ tick nếu `kho = 0`.
2. **Xử lý lỗi đỏ tồn kho:**
   - Delay **2 giây** sau mỗi ô lỗi đỏ được xử lý.
   - Sau mỗi lượt sửa, bấm lại nút **Bật** để Shopee kiểm tra lại toàn bộ và hiện các ô lỗi tiếp theo (nếu còn), lặp cho đến khi sạch lỗi.
3. **Loại trừ phân loại (`exclude_variants`):**
   - Tự động cuộn tới các phân loại trong danh sách `exclude_variants`, gạt tắt và chờ **5 giây** để kiểm tra.
4. **Lịch chạy hàng ngày:**
   - **09:00 – 19:00:** Tự động chạy theo lịch (`12:00 - 15:00`, `15:00 - 17:00`, `17:00 - 19:00`).
   - **19:00 – 09:00:** Chủ động chạy tool và theo dõi.

## 1. Mở Chrome ở chế độ Debug
Double-click `open_chrome_debug.bat` (hoặc chạy lệnh):
```cmd
"C:\Program Files\Google\Chrome\Application\chrome.exe" --remote-debugging-port=9222 --user-data-dir="C:\chrome-shopee-profile"
```
Đăng nhập sẵn vào `https://banhang.shopee.vn` trên cửa sổ Chrome đó.

## 2. Cấu hình (`config.json`)
- `source_url`: Link tạo Flash Sale mẫu (`?from=...`).
- `default_qty`: Số lượng khuyến mãi mặc định mỗi SKU (`3`).
- `target_date`: `"today"`, `"tomorrow"`, hoặc `"YYYY-MM-DD"`.
- `time_slots`: `"all"` hoặc danh sách cụ thể như `["12:00:00 - 15:00:00"]`.
- `exclude_products`: Danh sách mã/tên sản phẩm cần bỏ chọn hoàn toàn.
- `exclude_variants`: Danh sách phân loại hàng cần tắt riêng (vd: `"AMM166, 41"`).
- `auto_disable_low_stock`: `true` sẽ tự tắt SKU có kho `<= 0`.
- `auto_confirm`: `true` để tự bấm **Xác nhận** tạo, `false` để chạy thử (dry-run).

## 3. Chạy & Đồng bộ Drive
- Chạy mặc định theo `config.json`: double-click `run_flash_sale.bat`.
- Chạy 1 khung giờ cụ thể: `python flash_sale_auto.py --slot "12:00:00 - 15:00:00"`.
- Đồng bộ code mới nhất lên Google Drive local: double-click `sync_to_drive.bat`.
