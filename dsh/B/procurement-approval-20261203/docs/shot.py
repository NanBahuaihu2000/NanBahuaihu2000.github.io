#!/usr/bin/env python3
"""截图助手（本目录专用）。

用法：
  python3 docs/shot.py <html> <out.png> [width] [height] [--full] [--wait 800]
"""
import argparse
import pathlib
import sys

from playwright.sync_api import sync_playwright


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("html")
    ap.add_argument("out")
    ap.add_argument("width", nargs="?", type=int, default=1366)
    ap.add_argument("height", nargs="?", type=int, default=768)
    ap.add_argument("--full", action="store_true", help="整页长截图")
    ap.add_argument("--wait", type=int, default=800)
    args = ap.parse_args()

    html = pathlib.Path(args.html).resolve()
    if not html.exists():
        print(f"找不到 {html}")
        return 1
    out = pathlib.Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)

    issues = []
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(
            viewport={"width": args.width, "height": args.height},
            device_scale_factor=1,
        )
        page.on(
            "console",
            lambda m: issues.append(f"console.{m.type}: {m.text}")
            if m.type in ("error", "warning")
            else None,
        )
        page.on("pageerror", lambda e: issues.append(f"pageerror: {e}"))
        page.goto(html.as_uri(), wait_until="load")
        page.wait_for_timeout(args.wait)
        try:
            page.evaluate("document.fonts.ready.then(() => true)")
        except Exception:
            pass
        page.wait_for_timeout(200)
        size = page.evaluate(
            "() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight]"
        )
        page.screenshot(path=str(out), full_page=args.full)
        hscroll = size[0] > args.width + 1
        print(
            f"saved {out} | viewport {args.width}x{args.height} | "
            f"scroll {size[0]}x{size[1]} | {'H-SCROLL!' if hscroll else 'no h-scroll'}"
        )
        for item in issues:
            print("  ", item)
        browser.close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
