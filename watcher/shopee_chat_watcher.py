import argparse
import json
import sys
import time
from datetime import datetime
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE_DIR = Path(__file__).resolve().parent.parent
PROFILE_DIR = BASE_DIR / ".chrome-profile-watcher"
STATE_FILE = Path(__file__).resolve().parent / "watcher_state.json"
CHAT_URL = "https://banhang.shopee.vn/new-webchat/conversations"

# Expected Shopee shop_id for Generos to guard against wrong-shop login.
DEFAULT_EXPECTED_SHOP_ID = 913496573


def is_within_working_hours() -> bool:
    now = datetime.now()
    return 8 <= now.hour < 23


def is_login_url(url: str) -> bool:
    lower = url.lower()
    return any(k in lower for k in ("/signin", "/login", "accounts.shopee.vn"))


def extract_api_snapshot(page, wait_ms: int = 10000) -> dict:
    """
    Reload or inspect current Shopee Seller Chat page and capture real API payloads:
      - workbenchapi/v1.2/shop/setting       -> shop_id
      - v1.2/conversation/attr               -> with_buyer_attribute.serving_today_attributions
      - v1.2/conversation/serving/list       -> unreplied & unread conversation items
      - v1.2/conversation/unread-count       -> total_unread_count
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
        "attr_unread": 0,
        "attr_unreplied": 0,
        "attr_manual_replied": 0,
        "unread_endpoint": 0,
        "serving_unreplied": 0,
        "serving_unread": 0,
        "unreplied_buyers": [],
        "saw_attr": False,
        "saw_serving": False,
    }

    def handle_response(resp):
        url = resp.url
        if resp.status != 200:
            return
        try:
            if "workbenchapi/v1.2/shop/setting" in url:
                data = resp.json()
                if isinstance(data, dict) and data.get("shop_id"):
                    captured["shop_id"] = int(data["shop_id"])
            elif "v1.2/conversation/attr" in url:
                data = resp.json()
                if isinstance(data, dict):
                    captured["saw_attr"] = True
                    buyer_today = (
                        data.get("with_buyer_attribute", {}).get("serving_today_attributions")
                        or data.get("serving_today_attributions")
                        or {}
                    )
                    captured["attr_unread"] = int(buyer_today.get("total_unread_conv_count") or 0)
                    captured["attr_unreplied"] = int(buyer_today.get("total_unreplied_conv_count") or 0)
                    captured["attr_manual_replied"] = int(buyer_today.get("total_manual_replied_count") or 0)
            elif "v1.2/conversation/unread-count" in url:
                data = resp.json()
                if isinstance(data, dict):
                    cnt = int(data.get("total_unread_count") or 0)
                    captured["unread_endpoint"] = max(captured["unread_endpoint"], cnt)
            elif "v1.2/conversation/serving/list" in url:
                data = resp.json()
                if isinstance(data, dict):
                    captured["saw_serving"] = True
                    attrs = data.get("attributes") or {}
                    captured["serving_unreplied"] = int(attrs.get("total_unreplied_conv_count") or 0)
                    captured["serving_unread"] = int(attrs.get("total_unread_conv_count") or 0)
                    buyers = []
                    for group in data.get("conversation_list") or []:
                        gtype = group.get("type")
                        for conv in group.get("conversations") or []:
                            u_cnt = int(conv.get("unread_count") or 0)
                            if gtype == "unreplied" or u_cnt > 0:
                                msg_obj = conv.get("latest_message_content") or {}
                                text = msg_obj.get("text") if isinstance(msg_obj, dict) else ""
                                buyers.append({
                                    "name": conv.get("to_name") or "",
                                    "unread_count": u_cnt,
                                    "type": gtype,
                                    "last_msg": (text or "")[:120],
                                })
                    captured["unreplied_buyers"] = buyers
        except Exception:
            pass

    page.on("response", handle_response)
    try:
        if page.url.startswith(CHAT_URL):
            page.reload(wait_until="domcontentloaded", timeout=30000)
        else:
            page.goto(CHAT_URL, wait_until="domcontentloaded", timeout=30000)

        # Wait up to wait_ms until both attr and serving/list arrive (or login redirect)
        deadline = time.time() + (wait_ms / 1000.0)
        while time.time() < deadline:
            if is_login_url(page.url):
                snapshot["status"] = "LOGIN_REQUIRED"
                snapshot["detail"] = f"Redirected to {page.url}"
                return snapshot
            if captured["saw_attr"] and captured["saw_serving"]:
                page.wait_for_timeout(1000)
                break
            page.wait_for_timeout(500)

        if is_login_url(page.url):
            snapshot["status"] = "LOGIN_REQUIRED"
            snapshot["detail"] = f"Redirected to {page.url}"
            return snapshot

        unread = max(
            captured["attr_unread"],
            captured["serving_unread"],
            captured["unread_endpoint"],
        )
        unreplied = max(
            captured["attr_unreplied"],
            captured["serving_unreplied"],
            len([b for b in captured["unreplied_buyers"] if b.get("type") == "unreplied"]),
        )

        snapshot["shop_id"] = captured["shop_id"]
        snapshot["unread"] = unread
        snapshot["unreplied"] = unreplied
        snapshot["manual_replied"] = captured["attr_manual_replied"]
        snapshot["unreplied_buyers"] = captured["unreplied_buyers"]
        if not captured["saw_attr"] and not captured["saw_serving"]:
            snapshot["status"] = "NO_API_DATA"
            snapshot["detail"] = f"URL={page.url} (chat API did not respond in time)"
        else:
            snapshot["status"] = "OK"
            snapshot["need_ai"] = (unread > 0) or (unreplied > 0)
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
        page.wait_for_timeout(5000)
        print(
            "Vui long dang nhap DUNG SHOP (Generos) tren cua so Chrome.\n"
            "Sau khi vao trang Shopee Chat (banhang.shopee.vn/new-webchat/conversations), cua so se tu dong xac nhan.",
            flush=True,
        )
        deadline = time.time() + 300
        stable_hits = 0
        while time.time() < deadline:
            cur = page.url.lower()
            in_chat = cur.startswith("https://banhang.shopee.vn/new-webchat/") and not is_login_url(cur)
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


def run_watch(once: bool, interval: int, expected_shop_id: int | None, ignore_buyers: set[str]):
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
            while True:
                if not once and not is_within_working_hours():
                    time.sleep(min(interval, 300))
                    continue

                res = extract_api_snapshot(page, wait_ms=12000)
                if expected_shop_id and res.get("shop_id") and res["shop_id"] != expected_shop_id:
                    res["status"] = "WRONG_SHOP"
                    res["detail"] = f"Expected shop_id={expected_shop_id}, got shop_id={res['shop_id']}"
                    res["need_ai"] = False
                elif ignore_buyers and res["status"] == "OK":
                    ignored_lower = {b.lower() for b in ignore_buyers}
                    active_buyers = [
                        b for b in res.get("unreplied_buyers", [])
                        if (b.get("name") or "").lower() not in ignored_lower
                    ]
                    ignored_unreplied = sum(
                        1 for b in res.get("unreplied_buyers", [])
                        if (b.get("name") or "").lower() in ignored_lower and b.get("type") == "unreplied"
                    )
                    ignored_unread = sum(
                        1 for b in res.get("unreplied_buyers", [])
                        if (b.get("name") or "").lower() in ignored_lower and (b.get("unread_count") or 0) > 0
                    )
                    eff_unread = max(0, res["unread"] - ignored_unread)
                    eff_unreplied = max(0, res["unreplied"] - ignored_unreplied)
                    res["ignored_buyers"] = sorted(ignore_buyers)
                    res["effective_unread"] = eff_unread
                    res["effective_unreplied"] = eff_unreplied
                    res["unreplied_buyers"] = active_buyers
                    res["need_ai"] = (eff_unread > 0) or (eff_unreplied > 0)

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
    parser = argparse.ArgumentParser(description="Shopee Chat local API watcher (0 AI quota)")
    parser.add_argument("--once", action="store_true", help="Run a single check and exit")
    parser.add_argument("--login", action="store_true", help="Open visible browser to login correct shop")
    parser.add_argument("--interval", type=int, default=90, help="Polling interval in seconds (default 90s)")
    parser.add_argument("--shop-id", type=int, default=DEFAULT_EXPECTED_SHOP_ID, help="Expected Shopee shop_id")
    parser.add_argument("--ignore", type=str, default="", help="Comma-separated buyer usernames to ignore (owner handling)")
    args = parser.parse_args()

    if args.login:
        sys.exit(run_login())

    ignore_buyers = {x.strip() for x in args.ignore.split(",") if x.strip()}
    sys.exit(run_watch(once=args.once, interval=args.interval, expected_shop_id=args.shop_id, ignore_buyers=ignore_buyers))


if __name__ == "__main__":
    main()
