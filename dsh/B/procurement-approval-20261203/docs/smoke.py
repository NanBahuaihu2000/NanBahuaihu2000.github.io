#!/usr/bin/env python3
"""交互冒烟测试（三版通用，按固定文案定位）。

用法：
  python3 docs/smoke.py design-demos/dir-1.html
退出码 0 = 全过；1 = 有失败。会打印每一步 PASS/FAIL。
"""
import argparse
import pathlib
import re
import sys

from playwright.sync_api import sync_playwright


class Fail(Exception):
    pass


def wait_text(page, text, timeout=5000):
    try:
        page.wait_for_function(
            "t => document.body && document.body.innerText.includes(t)",
            arg=text,
            timeout=timeout,
        )
    except Exception as exc:
        body = page.evaluate("() => document.body ? document.body.innerText.slice(0, 1200) : ''")
        raise Fail(f"等不到文字「{text}」；当前正文片段：{body[:600]!r}") from exc


def find_button(page, pattern):
    loc = page.get_by_role("button", name=re.compile(pattern)).first
    if loc.count() == 0:
        raise Fail(f"找不到按钮 /{pattern}/")
    return loc


def click_button(page, pattern):
    find_button(page, pattern).click()


def switch_order(page, oid):
    for role in ("tab", "button", "link"):
        loc = page.get_by_role(role, name=re.compile(oid)).first
        if loc.count() > 0:
            loc.click()
            return
    loc = page.get_by_text(re.compile(oid)).first
    if loc.count() == 0:
        raise Fail(f"找不到切换控件 {oid}")
    loc.click()


def reload_initial(page, url):
    page.goto(url, wait_until="load")
    page.wait_for_timeout(500)
    wait_text(page, "待采购主管审核")


def results(html: pathlib.Path):
    external = []
    console_issues = []
    passed = []

    def step(name, fn):
        try:
            fn()
            passed.append(name)
            print(f"PASS  {name}")
        except Exception as exc:
            print(f"FAIL  {name}: {exc}")
            raise

    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 1366, "height": 768})
        page.on("pageerror", lambda e: console_issues.append(f"pageerror: {e}"))
        page.on(
            "console",
            lambda m: console_issues.append(f"console.{m.type}: {m.text}")
            if m.type == "error"
            else None,
        )
        page.on(
            "request",
            lambda r: external.append(r.url)
            if r.url.startswith(("http://", "https://"))
            else None,
        )
        url = html.as_uri()

        try:
            page.goto(url, wait_until="load")
            page.wait_for_timeout(600)
            step("初始：CG-001 默认打开且待审", lambda: (
                wait_text(page, "CG-001"),
                wait_text(page, "待采购主管审核"),
                wait_text(page, "50,000.00"),
            ))
            step("CG-001 批准 → 已下达", lambda: (
                click_button(page, r"^批准"),
                wait_text(page, "确认批准"),
                click_button(page, r"^确认批准$"),
                wait_text(page, "已批准"),
                wait_text(page, "已下达"),
                wait_text(page, "该单已有审批结果"),
            ))
            step("切换到 CG-002", lambda: (
                switch_order(page, "CG-002"),
                wait_text(page, "50,001.00"),
            ))
            step("CG-002 批准 → 待财务复核", lambda: (
                click_button(page, r"^批准"),
                wait_text(page, "确认批准"),
                click_button(page, r"^确认批准$"),
                wait_text(page, "已批准"),
                wait_text(page, "待财务复核"),
                wait_text(page, "李静"),
            ))
            step("刷新恢复初始演示数据", lambda: (
                reload_initial(page, url),
                wait_text(page, "CG-001"),
            ))
            step("空原因驳回被拦截", lambda: (
                click_button(page, r"^驳回"),
                page.locator("textarea").first.wait_for(state="visible", timeout=4000),
                click_button(page, r"^确认驳回$"),
                wait_text(page, "请填写驳回原因后再提交。"),
                wait_text(page, "待采购主管审核"),
            ))
            step("填写原因后驳回成功且可查", lambda: (
                page.locator("textarea").first.fill("预算科目不符，请补充说明后重新提交。"),
                click_button(page, r"^确认驳回$"),
                wait_text(page, "已驳回"),
                wait_text(page, "预算科目不符，请补充说明后重新提交。"),
            ))
        except Fail as exc:
            print(f"\n结果：{len(passed)} 项通过，有失败。")
            print(f"最后错误：{exc}")
            browser.close()
            return 1

        # 刷新后应恢复初始
        page.goto(url, wait_until="load")
        page.wait_for_timeout(500)
        reset_ok = "待采购主管审核" in page.inner_text("body") and "已批准" not in page.inner_text("body")
        print(("PASS  " if reset_ok else "FAIL  ") + "最终刷新回到待审核、不残留审批结果")
        if not reset_ok:
            passed.append("__reset_failed__")
        if external:
            print("FAIL  存在外部请求：", external[:5])
        else:
            print("PASS  零外部请求（无 CDN / 字体 / 图片）")
        if console_issues:
            print("FAIL  控制台问题：", console_issues[:5])
        else:
            print("PASS  控制台零报错")
        browser.close()

    ok = reset_ok and not external and not console_issues
    print(f"\n结果：{'全部通过' if ok else '有失败'}")
    return 0 if ok else 1


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("html")
    args = ap.parse_args()
    html = pathlib.Path(args.html).resolve()
    if not html.exists():
        print(f"找不到 {html}")
        return 1
    return results(html)


if __name__ == "__main__":
    sys.exit(main())
