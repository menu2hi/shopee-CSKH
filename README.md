# Shopee Chat CSKH - Generos

Project hỗ trợ chăm sóc khách hàng trên Shopee Chat cho thương hiệu **Generos**.

## Cấu trúc thư mục

- `.agents/rules/cskh-generos.md`: Quy tắc bắt buộc cho AI Agent (luôn mở đầu bằng `"Generos xin chào ạ"`).
- `templates/reply-templates.md`: Bộ mẫu câu trả lời nhanh theo từng tình huống trên Shopee Chat.
- `knowledge-base.md`: Thông tin sản phẩm, chính sách đổi trả, vận chuyển của Generos (bạn điền thêm thông tin thực tế của shop vào đây).

## Cách sử dụng

1. Mở thư mục `C:\Users\Admin\.gemini\antigravity\scratch\shopee-chat-cskh` làm **Workspace** trong Antigravity.
2. Cập nhật thông tin shop vào `knowledge-base.md`.
3. Khi cần trả lời khách, chỉ cần dán tin nhắn của khách vào chat — Agent sẽ tự động soạn câu trả lời đúng chuẩn Generos và luôn bắt đầu bằng `"Generos xin chào ạ"`.
