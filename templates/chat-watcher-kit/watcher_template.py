import argparse
import json
import sys
import time
from datetime import datetime
from pathlib import Path
from playwright.sync_api import sync_playwright

# === CẤU HÌNH CHO SÀN (Agent bên nhận tự chỉnh cho TikTok Shop / sàn khác) ===
CHAT_URL = "https://seller-vn.tiktok.com/chat"  # Thay bằng URL trang Chat thực tế của sàn
CHAT_HOST_PREFIX = "https://seller-vn.tiktok.com/chat"  # URL prefix ổn định sau khi login xong
PROFILE_DIR = Path(__file__).resolve().parent / ".chrome-profile-watcher"
STATE_FILE = Path(__file__).resolve().parent / "watcher_state.json"
WORK_HOUR_START = 8
WORK_HOUR_END = 23

# Khóa cứng shop_id sau lần đăng nhập đầu tiên để chống đăng nhập nhầm shop.
# Để None nếu chưa biết; hoặc truyền qua --shop-id <id>.
DEFAULT_EXPECTED_SHOP_ID = None


def is_within_working_hours() -> bool:
    now = datetime.now()
    return WORK_HOUR_START <= now.hour < WORK_HOUR_END


def is_login_url(url: str) -> bool:
    lower = url.lower()
    return any(k in lower for k in ("/login", "/signin", "passport", "accounts.", "/auth"))


def extract_api_snapshot(page, wait_ms: int = 12000) -> dict:
    """
    Reload hoặc mở trang Chat và lắng nghe trực tiếp JSON API response của sàn
    (chính xác hơn nhiều so với chỉ đọc inner_text DOM).

    Agent bên nhận cần log thử các API response thực tế của TikTok Shop Chat
    rồi cập nhật phần `handle_response(resp)` bên dưới để map đúng:
      - shop_id          (ID shop đang đăng nhập, chống nhầm shop)
      - unread           (số hội thoại chưa đọc)
      - unreplied        (số hội thoại chưa phản hồi)
      - manual_replied   (số hội thoại đã trả lời để đối chiếu khớp giao diện)
      - unreplied_buyers (danh sách [{"name": ..., "unread_count": ..., "last_msg": ...}])
    """
    snapshot = {
        "checked_at": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "status": "UNKNOWN",
        "shop_id": None,
        "unread": 0,
        "unreplied": 0,
        "manual_replied": 0,
        "unreplied_buyers": [],
        "need_ai": False,
        "detail": "",
    }

    captured = {
        "shop_id": None,
        "unread": 0,
        "unreplied": 0,
        "manual_replied": 0,
        "unreplied_buyers": [],
        "saw_api": False,
    }

    def handle_response(resp):
        url = resp.url
        if resp.status != 200:
            return
        ctype = resp.headers.get("content-type", "")
        if "json" not in ctype.lower():
            return
        try:
            data = resp.json()
            if not isinstance(data, dict):
                return

            # TODO (Agent TikTok Shop): Thay các điều kiện URL & key JSON bên dưới
            # theo đúng response thực tế của TikTok Shop Seller Center Chat.
            if any(k in url.lower() for k in ("conversation", "chat/list", "unread", "shop_info")):
                captured["saw_api"] = True
                # Ví dụ mẫu — cần kiểm tra JSON thật của TikTok Shop rồi sửa lại:
                # if data.get("data", {}).get("shop_id"):
                #     captured["shop_id"] = str(data["data"]["shop_id"])
                # if isinstance(data.get("data", {}).get("unread_count"), int):
                #     captured["unread"] = max(captured["unread"], data["data"]["unread_count"])
                # if isinstance(data.get("data", {}).get("unreplied_count"), int):
                #     captured["unreplied"] = max(captured["unreplied"], data["data"]["unreplied_count"])
        except Exception:
            pass

    page.on("response", handle_response)
    try:
        if page.url.startswith(CHAT_HOST_PREFIX):
            page.reload(wait_until="domcontentloaded", timeout=30000)
        else:
            page.goto(CHAT_URL, wait_until="domcontentloaded", timeout=30000)

        deadline = time.time() + (wait_ms / 1000.0)
        while time.time() < deadline:
            if is_login_url(page.url):
                snapshot["status"] = "LOGIN_REQUIRED"
                snapshot["detail"] = f"Redirected to {page.url}"
                return snapshot
            if captured["saw_api"]:
                page.wait_for_timeout(1500)
                break
            page.wait_for_timeout(500)

        if is_login_url(page.url):
            snapshot["status"] = "LOGIN_REQUIRED"
            snapshot["detail"] = f"Redirected to {page.url}"
            return snapshot

        snapshot["shop_id"] = captured["shop_id"]
        snapshot["unread"] = captured["unread"]
        snapshot["unreplied"] = captured["unreplied"]
        snapshot["manual_replied"] = captured["manual_replied"]
        snapshot["unreplied_buyers"] = captured["unreplied_buyers"]

        if not captured["saw_api"]:
            snapshot["status"] = "NO_API_DATA"
            snapshot["detail"] = f"URL={page.url} (chưa bắt được API JSON mục tiêu)"
        else:
            snapshot["status"] = "OK"
            snapshot["need_ai"] = (captured["unread"] > 0) or (captured["unreplied"] > 0)
        return snapshot
    except Exception as exc:
        snapshot["status"] = "ERROR"
        snapshot["detail"] = str(exc)
        return snapshot
    finally:
        try:
            page.remove_listener("response", handle_response)
        except Exception:
            pass


def write_state(res: dict):
    STATE_FILE.write_text(json.dumps(res, ensure_ascii=False, indent=2), encoding="utf-8")


def run_login():
    PROFILE_DIR.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        ctx = p.chromium.launch_persistent_context(
            user_data_dir=str(PROFILE_DIR),
            channel="chrome",
            headless=False,
            viewport={"width": 1280, "height": 800},
            args=["--disable-blink-features=AutomationControlled"],
        )
        page = ctx.pages[0] if ctx.pages else ctx.new_page()
        page.goto(CHAT_URL, wait_until="domcontentloaded", timeout=30000)
        # Chờ redirect ban đầu tránh đóng cửa sổ sớm trước khi chuyển sang trang login
        page.wait_for_timeout(5000)
        print(
            "Vui long dang nhap DUNG SHOP tren cua so Chrome.\n"
            "Sau khi vao on dinh trang Chat, cua so se tu dong xac nhan.",
            flush=True,
        )
        deadline = time.time() + 300
        stable_hits = 0
        while time.time() < deadline:
            cur = page.url.lower()
            in_chat = cur.startswith(CHAT_HOST_PREFIX.lower()) and not is_login_url(cur)
            if in_chat:
                stable_hits += 1
                if stable_hits >= 2:
                    break
            else:
                stable_hits = 0
            page.wait_for_timeout(2000)

        res = extract_api_snapshot(page, wait_ms=12000)
        write_state(res)
        print(json.dumps(res, ensure_ascii=False), flush=True)
        ctx.close()
        return 0 if res["status"] == "OK" else 1


def run_watch(once: bool, interval: int, expected_shop_id: str | None):
    PROFILE_DIR.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        ctx = p.chromium.launch_persistent_context(
            user_data_dir=str(PROFILE_DIR),
            channel="chrome",
            headless=True,
            viewport={"width": 1280, "height": 800},
            args=["--disable-blink-features=AutomationControlled"],
        )
        page = ctx.pages[0] if ctx.pages else ctx.new_page()
        try:
            # Giữ 1 browser sống suốt, mỗi chu kỳ chỉ reload() -> nhẹ RAM/CPU
            while True:
                if not once and not is_within_working_hours():
                    time.sleep(min(interval, 300))
                    continue

                res = extract_api_snapshot(page, wait_ms=12000)
                if expected_shop_id and res.get("shop_id") and str(res["shop_id"]) != str(expected_shop_id):
                    res["status"] = "WRONG_SHOP"
                    res["detail"] = f"Expected shop_id={expected_shop_id}, got shop_id={res['shop_id']}"
                    res["need_ai"] = False

                write_state(res)
                print(json.dumps(res, ensure_ascii=False), flush=True)

                if once:
                    return 0

                if res["status"] == "LOGIN_REQUIRED":
                    print("ALERT_LOGIN_REQUIRED", flush=True)
                    return 2
                if res["status"] == "WRONG_SHOP":
                    print("ALERT_WRONG_SHOP", flush=True)
                    return 3
                if res["need_ai"]:
                    print("ALERT_NEW_MESSAGE", flush=True)
                    return 0

                time.sleep(interval)
        finally:
            ctx.close()


def main():
    parser = argparse.ArgumentParser(description="Generic Chat local API watcher (0 AI quota)")
    parser.add_argument("--once", action="store_true", help="Run a single check and exit")
    parser.add_argument("--login", action="store_true", help="Open visible browser to login correct shop")
    parser.add_argument("--interval", type=int, default=150, help="Polling interval in seconds (safe default: 150s)")
    parser.add_argument("--shop-id", type=str, default=DEFAULT_EXPECTED_SHOP_ID, help="Expected shop_id guard")
    args = parser.parse_args()

    if args.login:
        sys.exit(run_login())

    sys.exit(run_watch(once=args.once, interval=args.interval, expected_shop_id=args.shop_id))


if __name__ == "__main__":
    main()
