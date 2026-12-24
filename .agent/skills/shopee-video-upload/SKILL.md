---
name: shopee-video-upload
description: Quy trình chuẩn hóa video (FFmpeg H.264), nhận diện sản phẩm từ thư mục ảnh mẫu, tạo tiêu đề SEO và đăng tự động hàng loạt lên Shopee Video Creator Center bằng tool Playwright cục bộ.
---

# Quy trình Upload Video lên Shopee Creator Center

## Tài nguyên & Đường dẫn cố định
- **Tool tự động hóa cục bộ (100% Auto, không hỏi Submit từng file):**
  `c:\Users\Admin\.gemini\antigravity\scratch\shopee-chat-cskh\shopee-video-tool\`
- **Kho video Google Drive (qua Drive for Desktop, đa nguồn):**
  - `MEDIA GENEROS` (lọc các thư mục có `"video"`, loại trừ `"gốc"`, `"video 12.8.26"`, `"video live 3.11"`, `"video smct slim"`).
  - `G:\.shortcut-targets-by-id\1Lg8ECkFI8zLam0Q5hB_HLLerQUrEhBWe\2026` (các thư mục theo tháng).
- **Thư mục làm việc cục bộ:** `D:\hx\hx\video`
- **Thư mục ảnh mẫu sản phẩm (63 bộ SKU, tên folder = tên SP + mã SKU):** `D:\hx\ảnh đăng sàn\chốt`
- **Trang upload Shopee:** `https://banhang.shopee.vn/creator-center/video-upload/upload`

## Cách chạy nhanh bằng Tool cục bộ (Khuyên dùng cho lô 10 video/ngày)

```powershell
cd "c:\Users\Admin\.gemini\antigravity\scratch\shopee-chat-cskh\shopee-video-tool"

# 1. Xem tồn kho video chưa đăng theo từng thư mục (báo ngay khi hết kho)
python shopee_uploader.py status

# 2. Đăng nhập Shopee lần đầu (lưu profile riêng trong chrome_profile/)
python shopee_uploader.py login

# 3. Nhặt N video chưa đăng, tự convert sang MP4 H.264, tạo data\queue.json
python shopee_uploader.py prepare --count 10

# 4. Nếu có video needs_review (thư mục chưa có rule SKU):
#    Tool tự cắt 3 frame (25%, 50%, 75%) và đối chiếu offline bằng OpenCLIP (local_matcher.py)
#    với data\sku_embeddings.pt (63 SKU từ D:\hx\ảnh đăng sàn\chốt), lưu kết quả vào data\sku_memory.json.
#    Ràng buộc cứng: Tuyệt đối KHÔNG tự chế SKU; chỉ dùng SKU có trong D:\hx\ảnh đăng sàn\chốt.

# 5. Chạy đăng tự động 100% (chọn --mode publish | schedule | draft | dry_run)
python shopee_uploader.py upload --include-review --mode schedule
```

Hoặc người dùng có thể nhấp đúp `Chay_Tool_Dang_Video.bat` để dùng giao diện Desktop (Tkinter).

## Lưu ý kỹ thuật quan trọng (đã kiểm chứng thực tế)
1. **Định dạng video Shopee:** Bắt buộc `.mp4` codec **H.264 (`libx264`, `yuv420p`, `aac`, `-movflags +faststart`)**, thời lượng **3s – 180s**. File `.mov` hoặc `HEVC (H.265)` sẽ gây lỗi hình ảnh trên Shopee -> tool `video_utils.py` tự động phát hiện và convert.
2. **Selector Shopee quan trọng:**
   - Nút gắn sản phẩm phải scope trong `form`: `page.locator("form").get_by_text("Thêm sản phẩm").first` (nếu không scope sẽ bấm nhầm link sidebar `"Thêm Sản Phẩm"`!).
   - Checkbox trong modal sản phẩm có `<input type="checkbox">` bị ẩn -> phải bấm vào wrapper `row.locator("label").first`.
   - **Chọn giờ hẹn lịch (`--mode schedule`):** Ô ngày/giờ của Shopee là readonly picker -> phải click chọn giờ và bấm nút `Xác nhận` (không dùng `fill()`).
   - **Tìm kiếm sản phẩm gắn giỏ:** Chuyển phân trang sang `50 / Trang`, hỗ trợ tìm sang trang 2 và fallback 5 số cuối của mã SKU nếu tìm mã đầy đủ không ra.
3. **Công thức Tiêu đề & Hashtag SEO (tối đa 150 ký tự):**
   `[Tên sản phẩm ngắn gọn ~5 từ] #VideohangThoiTrang #[loai_san_pham] #[tu_khoa_lien_quan]`
4. **Chống đăng trùng:** Mỗi video đăng xong được ghi ngay vào `shopee-video-tool\data\posted_log.json` với `repost_cooldown_days: 3` (cho phép đăng lại sau 3 ngày), kết hợp kiểm tra trùng trực tiếp trên trang `Video đã đăng` của Shopee. Khi kho hết video khả dụng, tool sẽ báo `[HẾT KHO VIDEO]`.
