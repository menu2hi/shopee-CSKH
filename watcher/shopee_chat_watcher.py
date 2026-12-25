import argparse
import json
import re
import sys
import time
from datetime import datetime
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE_DIR = Path(__file__).resolve().parent.parent
PROFILE_DIR = BASE_DIR / ".chrome-profile-watcher"
STATE_FILE = Path(__file__).resolve().parent / "watcher_state.json"
CHAT_URL = "https://banhang.shopee.vn/new-webchat/conversations"


def is_within_working_hours() -> bool:
    now = datetime.now()
    return 8 <= now.hour < 23


def check_once(headless: bool = True, wait_login: bool = False) -> dict:
    PROFILE_DIR.mkdir(parents=True, exist_ok=True)
    result = {
        "checked_at": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "status": "UNKNOWN",
        "unread": 0,
        "unreplied": 0,
        "need_ai": False,
        "detail": "",
    }

    with sync_playwright() as p:
        context = p.chromium.launch_persistent_context(
            user_data_dir=str(PROFILE_DIR),
            channel="chrome",
            headless=headless,
            args=["--disable-blink-features=AutomationControlled"],
        )
        page = context.pages[0] if context.pages else context.new_page()
        try:
            page.goto(CHAT_URL, wait_until="domcontentloaded", timeout=30000)
            page.wait_for_timeout(4000)

            if "signin" in page.url.lower() or "login" in page.url.lower():
                if wait_login and not headless:
                    print("Vui long dang nhap Shopee trong cua so trinh duyet...", flush=True)
                    page.wait_for_url("**/new-webchat/**", timeout=300000)
                    page.wait_for_timeout(3000)
                else:
                    result["status"] = "LOGIN_REQUIRED"
                    result["detail"] = f"Redirected to {page.url}"
                    return result

            # Wait briefly for conversation tabs/counts to render
            page.wait_for_timeout(3000)
            body_text = page.inner_text("body")

            unread = 0
            unreplied = 0

            m_unread = re.search(r"Chưa đọc\s*\((\d+)\)", body_text)
            if m_unread:
                unread = int(m_unread.group(1))

            m_unreplied = re.search(r"Chưa phản hồi\s*\((\d+)\)", body_text)
            if m_unreplied:
                unreplied = int(m_unreplied.group(1))

            result["status"] = "OK"
            result["unread"] = unread
            result["unreplied"] = unreplied
            result["need_ai"] = (unread > 0) or (unreplied > 0)
            return result
        except Exception as exc:
            result["status"] = "ERROR"
            result["detail"] = str(exc)
            return result
        finally:
            context.close()


def main():
    parser = argparse.ArgumentParser(description="Shopee Chat local watcher (0 AI quota)")
    parser.add_argument("--once", action="store_true", help="Run a single check and exit")
    parser.add_argument("--login", action="store_true", help="Open visible browser to login Shopee")
    parser.add_argument("--interval", type=int, default=150, help="Polling interval in seconds (default 150s)")
    args = parser.parse_args()

    if args.login:
        res = check_once(headless=False, wait_login=True)
        print(json.dumps(res, ensure_ascii=False))
        sys.exit(0 if res["status"] == "OK" else 1)

    if args.once:
        res = check_once(headless=True)
        STATE_FILE.write_text(json.dumps(res, ensure_ascii=False, indent=2), encoding="utf-8")
        print(json.dumps(res, ensure_ascii=False))
        sys.exit(0)

    while True:
        if is_within_working_hours():
            res = check_once(headless=True)
            STATE_FILE.write_text(json.dumps(res, ensure_ascii=False, indent=2), encoding="utf-8")
            print(json.dumps(res, ensure_ascii=False), flush=True)
            if res["status"] == "LOGIN_REQUIRED":
                print("ALERT_LOGIN_REQUIRED", flush=True)
                break
            if res["need_ai"]:
                print("ALERT_NEW_MESSAGE", flush=True)
                break
        time.sleep(args.interval)


if __name__ == "__main__":
    main()
