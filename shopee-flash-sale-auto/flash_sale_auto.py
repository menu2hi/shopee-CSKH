import argparse
import json
import re
import sys
from datetime import datetime, timedelta
from pathlib import Path
from playwright.sync_api import Page, sync_playwright, TimeoutError as PlaywrightTimeoutError


CONFIG_PATH = Path(__file__).with_name("config.json")


def load_config() -> dict:
    with CONFIG_PATH.open("r", encoding="utf-8") as f:
        return json.load(f)


def resolve_target_day(target_date: str) -> int:
    """Trả về số ngày (1-31) cần chọn trên lịch Shopee."""
    today = datetime.now()
    if target_date == "today":
        return today.day
    if target_date == "tomorrow":
        return (today + timedelta(days=1)).day
    return datetime.strptime(target_date, "%Y-%m-%d").day


def open_time_slot_modal(page: Page) -> None:
    btn = page.get_by_role("button", name=re.compile(r"Lựa chọn khung giờ", re.I))
    btn.wait_for(state="visible", timeout=15000)
    btn.click()
    page.get_by_text("Chọn khung giờ Flash sale Của Shop").wait_for(state="visible", timeout=10000)


def select_date_in_modal(page: Page, day: int) -> None:
    modal = page.locator(".eds-modal__box, .shopee-modal__box, [role='dialog']").last
    day_cells = modal.get_by_text(str(day), exact=True)
    count = day_cells.count()
    for i in range(count):
        cell = day_cells.nth(i)
        if cell.is_visible():
            cell.click()
            page.wait_for_timeout(5000)
            return
    raise RuntimeError(f"Không tìm thấy ngày {day} trong lịch chọn khung giờ.")


def get_available_slots(page: Page) -> list[str]:
    """Lấy danh sách text khung giờ khả dụng (chưa bị disable) trong modal."""
    modal = page.locator(".eds-modal__box, .shopee-modal__box, [role='dialog']").last
    rows = modal.locator("tr, .time-slot-item, label").filter(
        has_text=re.compile(r"\d{2}:\d{2}:\d{2}\s*-\s*\d{2}:\d{2}:\d{2}")
    )
    slots: list[str] = []
    for i in range(rows.count()):
        row = rows.nth(i)
        if not row.is_visible():
            continue
        cls = (row.get_attribute("class") or "").lower()
        if "disabled" in cls:
            continue
        radio = row.locator("input[type='radio']")
        if radio.count() > 0 and radio.first.is_disabled():
            continue
        match = re.search(r"\d{2}:\d{2}:\d{2}\s*-\s*\d{2}:\d{2}:\d{2}", row.inner_text())
        if match:
            slot_text = match.group(0)
            if slot_text not in slots:
                slots.append(slot_text)
    return slots


def pick_slot_and_confirm(page: Page, slot_text: str) -> None:
    modal = page.locator(".eds-modal__box, .shopee-modal__box, [role='dialog']").last
    slot_row = modal.locator("tr, .time-slot-item, label").filter(has_text=slot_text).first

    # Shopee EDS yêu cầu click đúng vào radio button mới kích hoạt nút Xác nhận
    radio = slot_row.locator(".eds-radio__indicator, .eds-radio, [role='radio'], input[type='radio']").first
    if radio.count() > 0:
        radio.click(force=True)
    else:
        slot_row.click()

    page.wait_for_timeout(400)
    confirm_btn = modal.get_by_role("button", name=re.compile(r"^\s*Xác nhận\s*$", re.I))
    confirm_btn.wait_for(state="visible", timeout=5000)
    # Đợi nút Xác nhận hết bị disabled
    page.wait_for_function(
        "(btn) => !btn.disabled && !btn.className.includes('disabled')",
        arg=confirm_btn.element_handle(),
        timeout=5000,
    )
    confirm_btn.click()
    page.wait_for_timeout(800)


def exclude_products_if_needed(page: Page, exclude_list: list[str], delay_ms: int) -> None:
    """Bỏ tick / tắt các sản phẩm nằm trong danh sách loại trừ."""
    if not exclude_list:
        return
    for keyword in exclude_list:
        # Tìm khối header sản phẩm chứa mã/tên sản phẩm cần chừa ra
        prod_headers = page.locator("div").filter(has_text=keyword)
        for i in range(prod_headers.count()):
            hdr = prod_headers.nth(i)
            cb = hdr.locator("input[type='checkbox']").first
            if cb.count() > 0 and cb.is_visible() and cb.is_checked():
                cb.uncheck(force=True)
                print(f"  [Loại trừ] Đã bỏ chọn sản phẩm chứa '{keyword}'")
                page.wait_for_timeout(delay_ms)
                break


def exclude_variants_if_needed(page: Page, exclude_variants: list[str], delay_ms: int) -> None:
    """Chỉ tắt riêng các phân loại hàng (variant) nằm trong danh sách loại trừ."""
    if not exclude_variants:
        return
    for variant in exclude_variants:
        # Khớp linh hoạt (vd: AMM166,41 hoặc AMM166, 41)
        pattern = re.compile(re.escape(variant).replace(r"\,", r"[\s,]*"), re.I)
        rows = page.locator("tr, div").filter(has_text=pattern)
        for i in range(rows.count()):
            row = rows.nth(i)
            switches = row.locator("[role='switch'], .eds-switch")
            if switches.count() == 1:
                toggle = switches.first
                toggle.scroll_into_view_if_needed()
                cls = (toggle.get_attribute("class") or "").lower()
                aria = (toggle.get_attribute("aria-checked") or "").lower()
                if "open" in cls or "checked" in cls or aria == "true":
                    toggle.click()
                    print(f"  [Loại trừ phân loại] Đã tắt phân loại '{variant}'")
                    page.wait_for_timeout(delay_ms)
                    break


def bulk_set_qty_and_enable(page: Page, default_qty: int, delay_ms: int) -> None:
    # Tick checkbox tổng "Phân loại hàng" (click vào .eds-checkbox__indicator vì input bị ẩn)
    header_row = page.get_by_text("Phân loại hàng").locator("..")
    indicator = header_row.locator(".eds-checkbox__indicator, .eds-checkbox").first
    if indicator.count() > 0:
        indicator.click(force=True)
    else:
        header_row.locator("input[type='checkbox']").first.click(force=True)
    page.wait_for_timeout(delay_ms)

    # Điền SL sản phẩm khuyến mãi ở khu vực Chỉnh sửa hàng loạt (input thứ 1 là %GIẢM, thứ 2 là SL)
    update_btn = page.get_by_role("button", name=re.compile(r"Cập nhật được chọn", re.I))
    qty_input = page.get_by_text("SL sản phẩm khuyến mãi").first.locator("xpath=following::input[2]")
    qty_input.click()
    qty_input.fill(str(default_qty))
    page.wait_for_timeout(200)

    # Bấm "Cập nhật được chọn"
    update_btn.click()
    page.wait_for_timeout(delay_ms)

    # Bấm "Bật"
    page.get_by_role("button", name=re.compile(r"^\s*Bật\s*$", re.I)).click()
    page.wait_for_timeout(800)


def fix_stock_errors(page: Page, auto_disable_low_stock: bool, delay_ms: int) -> int:
    """
    Tìm các dòng SKU báo lỗi số lượng kho, đọc cột Kho hàng và sửa thành kho // 2.
    Nếu kho <= 1 và auto_disable_low_stock=True thì gạt tắt SKU đó.
    Trả về số dòng đã xử lý.
    """
    fixed_count = 0
    for _ in range(5):  # tối đa 5 vòng quét để tránh lặp vô hạn
        error_msgs = page.locator("text=/Số lượng kho phải|không hợp lệ|vượt quá/i")
        if error_msgs.count() == 0:
            break

        changed_in_pass = False
        for i in range(error_msgs.count()):
            err = error_msgs.nth(i)
            if not err.is_visible():
                continue

            # Đi lên container dòng SKU chứa ô input và số kho
            row = err.locator("xpath=ancestor::tr[1]")
            if row.count() == 0:
                row = err.locator("xpath=ancestor::div[contains(@class,'row') or contains(@class,'item')][1]")
            if row.count() == 0:
                continue

            row_text = row.inner_text()
            # Tìm các số nguyên đứng riêng trong dòng (thường cột Kho hàng nằm ngay sau ô SL khuyến mãi)
            nums = [int(n) for n in re.findall(r"\b\d+\b", row_text)]
            # Lọc số kho hợp lý: lấy số cuối cùng trước nút bật/tắt hoặc số nhỏ nhất khác giá tiền
            stock_candidates = [n for n in nums if n < 100000]
            if not stock_candidates:
                continue

            stock = stock_candidates[-1]
            qty_input = row.locator("input[type='text'], input[type='number']").last

            if stock >= 1:
                # Kho >= 1: đặt tối đa theo kho (kho 1 -> 1, kho 2 -> 2, tối đa 3)
                new_qty = max(1, min(3, stock))
                qty_input.click()
                qty_input.fill(str(new_qty))
                page.keyboard.press("Tab")
                fixed_count += 1
                changed_in_pass = True
                print(f"  [Sửa kho] Kho={stock} -> đặt SL khuyến mãi={new_qty}")
            elif auto_disable_low_stock:
                toggle = row.locator("[role='switch'], .eds-switch, input[type='checkbox']").last
                if toggle.count() > 0:
                    cls = (toggle.get_attribute("class") or "").lower()
                    if "open" in cls or "checked" in cls:
                        toggle.click()
                # Bỏ tick checkbox dòng để hết báo lỗi đỏ
                cb = row.locator(".eds-checkbox__indicator, .eds-checkbox").first
                if cb.count() > 0:
                    cb.click(force=True)
                fixed_count += 1
                changed_in_pass = True
                print(f"  [Tắt SKU] Kho={stock} (<=1) -> đã tắt & bỏ tick")

            page.wait_for_timeout(2000)

        if not changed_in_pass:
            break

        # Bấm lại nút "Bật" để Shopee kiểm tra lại và hiện các ô lỗi kho tiếp theo (nếu còn)
        page.get_by_role("button", name=re.compile(r"^\s*Bật\s*$", re.I)).click()
        page.wait_for_timeout(1000)

    return fixed_count


def submit_and_return(page: Page, auto_confirm: bool) -> None:
    page.evaluate("window.scrollTo(0, document.body.scrollHeight)")
    page.wait_for_timeout(500)

    confirm_btn = page.get_by_role("button", name=re.compile(r"^\s*Xác nhận\s*$", re.I)).last
    if not auto_confirm:
        print("  [Dry-run] Đã điền xong, bỏ qua bấm Xác nhận (auto_confirm=false).")
        return

    confirm_btn.click()
    try:
        page.get_by_text("Tạo thành công").wait_for(state="visible", timeout=15000)
        print("  [Thành công] Đã tạo chương trình Flash Sale!")
        back_btn = page.get_by_role("button", name=re.compile(r"Quay lại trang Danh sách", re.I))
        if back_btn.count() > 0:
            back_btn.click()
            page.wait_for_timeout(1000)
    except PlaywrightTimeoutError:
        print("  [Cảnh báo] Chưa thấy popup 'Tạo thành công', kiểm tra lại trên trình duyệt.")


def run() -> int:
    parser = argparse.ArgumentParser(description="Shopee Flash Sale Auto")
    parser.add_argument("--slot", help="Khung giờ cụ thể, vd: '12:00:00 - 15:00:00'")
    parser.add_argument("--date", help="Ngày: today, tomorrow, hoặc YYYY-MM-DD")
    args = parser.parse_args()

    cfg = load_config()
    day = resolve_target_day(args.date or cfg.get("target_date", "today"))
    default_qty = int(cfg.get("default_qty", 3))
    delay_ms = int(cfg.get("step_delay_ms", 500))

    with sync_playwright() as p:
        print(f"Đang kết nối Chrome tại {cfg['cdp_url']}...")
        browser = p.chromium.connect_over_cdp(cfg["cdp_url"])
        context = browser.contexts[0] if browser.contexts else browser.new_context()
        page = context.new_page()

        try:
            page.goto(cfg["source_url"], wait_until="domcontentloaded", timeout=30000)
            page.wait_for_timeout(8000)

            open_time_slot_modal(page)
            select_date_in_modal(page, day)
            available_slots = get_available_slots(page)

            if not available_slots:
                print(f"Không có khung giờ nào khả dụng cho ngày {day}.")
                return 0

            wanted = [args.slot] if args.slot else cfg.get("time_slots", "all")
            target_slots = available_slots if wanted == "all" else [s for s in available_slots if s in wanted]
            print(f"Tìm thấy {len(target_slots)} khung giờ cần tạo: {target_slots}")

            for idx, slot in enumerate(target_slots):
                print(f"\n[{idx + 1}/{len(target_slots)}] Đang tạo khung giờ: {slot}")
                if idx > 0:
                    page.goto(cfg["source_url"], wait_until="domcontentloaded", timeout=30000)
                    page.wait_for_timeout(8000)
                    open_time_slot_modal(page)
                    select_date_in_modal(page, day)

                pick_slot_and_confirm(page, slot)
                bulk_set_qty_and_enable(page, default_qty, delay_ms)
                exclude_products_if_needed(page, cfg.get("exclude_products", []), delay_ms)
                fixed = fix_stock_errors(page, cfg.get("auto_disable_low_stock", True), delay_ms)
                if fixed:
                    print(f"  Đã tự động xử lý {fixed} dòng lỗi kho.")
                exclude_variants_if_needed(page, cfg.get("exclude_variants", []), delay_ms)
                submit_and_return(page, cfg.get("auto_confirm", True))

        finally:
            page.close()

    return 0


if __name__ == "__main__":
    sys.exit(run())
