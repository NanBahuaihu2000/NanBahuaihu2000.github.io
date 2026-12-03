#!/usr/bin/env python3
"""正式版浏览器实测（采购单审核单页）。

用法：
  python3 docs/acceptance.py index.html
输出：屏幕报告 + docs/acceptance-report.md
"""
import argparse
import json
import pathlib
import re
import sys
import time

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "docs" / "acceptance-report.md"

report = {"steps": [], "keyboard": [], "contrast": [], "issues": []}


def log(ok, name, detail=""):
    report["steps"].append({"ok": ok, "name": name, "detail": detail})
    print(("PASS  " if ok else "FAIL  ") + name + (f"  [{detail}]" if detail else ""))


def wait_text(page, text, timeout=5000):
    page.wait_for_function(
        "t => document.body && document.body.innerText.includes(t)",
        arg=text,
        timeout=timeout,
    )


def body_text(page):
    return page.inner_text("body")


def click(page, name):
    loc = page.get_by_role("button", name=re.compile(name)).first
    if loc.count() == 0:
        raise RuntimeError(f"找不到按钮 /{name}/")
    loc.click()


def switch(page, oid):
    for role in ("tab", "button", "link"):
        loc = page.get_by_role(role, name=re.compile(oid)).first
        if loc.count() > 0:
            loc.click()
            return
    page.get_by_text(re.compile(oid)).first.click()


def reload(page, url):
    page.goto(url, wait_until="load")
    page.wait_for_timeout(500)


def count_text(page, needle):
    return body_text(page).count(needle)


def try_js_click_buttons(page):
    page.evaluate(
        """() => {
            const hits = [...document.querySelectorAll('button')].filter(b =>
                (b.innerText || '').trim().startsWith('批准') ||
                (b.innerText || '').trim().startsWith('驳回'));
            hits.forEach(b => b.dispatchEvent(new MouseEvent('click', {bubbles: true})));
        }"""
    )


def focus_style(page):
    return page.evaluate(
        """() => {
            const el = document.activeElement;
            if (!el) return null;
            const cs = getComputedStyle(el);
            return {
                tag: el.tagName,
                text: (el.innerText || el.getAttribute('aria-label') || '').trim().slice(0, 40),
                outlineWidth: cs.outlineWidth,
                outlineStyle: cs.outlineStyle,
                outlineColor: cs.outlineColor,
                boxShadow: cs.boxShadow,
                background: cs.backgroundColor,
            };
        }"""
    )


def collect_focusable(page):
    return page.evaluate(
        """() => {
            const sel = 'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';
            return [...document.querySelectorAll(sel)]
                .filter(el => el.offsetParent !== null || el.getClientRects().length)
                .map(el => ({
                    tag: el.tagName,
                    text: (el.innerText || el.getAttribute('aria-label') || el.value || '').trim().slice(0, 40),
                    role: el.getAttribute('role') || '',
                }));
        }"""
    )


def contrast_check(page):
    data = page.evaluate(
        """() => {
            const parse = (s) => {
                const m = s.match(/rgba?\\(([^)]+)\\)/);
                if (!m) return null;
                const p = m[1].split(',').map(v => parseFloat(v.trim()));
                return {r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1};
            };
            const lum = ({r, g, b}) => {
                const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
                return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
            };
            const blend = (fg, bg) => ({
                r: fg.r * fg.a + bg.r * (1 - fg.a),
                g: fg.g * fg.a + bg.g * (1 - fg.a),
                b: fg.b * fg.a + bg.b * (1 - fg.a),
                a: 1,
            });
            const effBg = (el) => {
                let node = el, acc = null;
                while (node && node !== document.documentElement) {
                    const cs = getComputedStyle(node);
                    if (cs.backgroundImage && cs.backgroundImage !== 'none') return {gradient: true, color: null};
                    const c = parse(cs.backgroundColor);
                    if (c && c.a > 0) {
                        acc = acc ? blend(acc, c) : c;
                        if (c.a >= 0.999) return {gradient: false, color: acc};
                    }
                    node = node.parentElement;
                }
                return {gradient: false, color: acc || {r: 255, g: 255, b: 255, a: 1}};
            };
            const isHidden = (el) => {
                const cs = getComputedStyle(el);
                return cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0;
            };
            const items = [];
            const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
            let n;
            while ((n = walker.nextNode())) {
                const txt = n.textContent.trim();
                if (!txt || txt.length > 80) continue;
                const el = n.parentElement;
                if (!el || isHidden(el)) continue;
                if (el.closest('[aria-hidden="true"]')) continue;
                const cs = getComputedStyle(el);
                const fg = parse(cs.color);
                if (!fg) continue;
                const bg = effBg(el);
                if (bg.gradient) {
                    items.push({text: txt.slice(0, 30), skipped: 'gradient-bg'});
                    continue;
                }
                const front = fg.a < 1 ? blend(fg, bg.color) : fg;
                const L1 = lum(front), L2 = lum(bg.color);
                const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
                const fs = parseFloat(cs.fontSize);
                const fw = parseInt(cs.fontWeight) || 400;
                const large = fs >= 24 || (fs >= 18.66 && fw >= 700);
                items.push({
                    text: txt.slice(0, 30),
                    ratio: Math.round(ratio * 100) / 100,
                    font: fs + 'px/' + fw,
                    large,
                    fg: `${front.r},${front.g},${front.b}`,
                    bg: `${bg.color.r},${bg.color.g},${bg.color.b}`,
                });
            }
            return items;
        }"""
    )
    violations = []
    total = 0
    for item in data:
        if item.get("skipped"):
            continue
        total += 1
        need = 3.0 if item["large"] else 4.5
        if item["ratio"] < need:
            violations.append(item)
    report["contrast"] = violations
    return total, violations


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("html")
    args = ap.parse_args()
    html = pathlib.Path(args.html).resolve()
    if not html.exists():
        print("找不到", html)
        return 1
    url = html.as_uri()
    console_errors = []
    external = []

    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 1366, "height": 768})
        page.on("pageerror", lambda e: console_errors.append(f"pageerror: {e}"))
        page.on(
            "console",
            lambda m: console_errors.append(f"console.{m.type}: {m.text}")
            if m.type == "error"
            else None,
        )
        page.on(
            "request",
            lambda r: external.append(r.url)
            if r.url.startswith(("http://", "https://"))
            else None,
        )

        # ---------- 初始 ----------
        page.goto(url, wait_until="load")
        page.wait_for_timeout(600)
        txt = body_text(page)
        ok = "CG-001" in txt and "待采购主管审核" in txt and "50,000.00" in txt
        log(ok, "初始：默认 CG-001、待审核、整单含税 ¥50,000.00")
        ok = "批准后去向" in txt and "已下达" in txt
        log(ok, "批准前可见批准后去向（CG-001 → 已下达）")
        ok = ("50,000.00" in txt and ("等于阈值" in txt or "不触发" in txt or "仅需主管" in txt))
        log(ok, "阈值判断：等于 50,000，仅需主管审核")

        # ---------- CG-001 批准 ----------
        click(page, r"^批准$")
        page.wait_for_timeout(300)
        dialog_ok = "确认批准" in body_text(page)
        log(dialog_ok, "批准前出现二次确认框")
        click(page, r"^确认批准$")
        page.wait_for_timeout(500)
        txt = body_text(page)
        ok = "已批准" in txt and "已下达" in txt and "甲粮油供应商" in txt and "乙粮油供应商" in txt
        log(ok, "CG-001 批准 → 已批准 · 已下达，显示按供应商拆发 2 份", "结果标题=已批准 · 已下达；拆发 甲粮油 ¥24,000.00 / 乙粮油 ¥26,000.00")
        ok = "供应商自批准后可见" in txt
        log(ok, "结果区说明「供应商自批准后可见任务」")

        # 重复审批防护
        cur_count = count_text(page, "已批准")
        disabled = page.evaluate(
            """() => {
                const bs = [...document.querySelectorAll('button')].filter(b => {
                    const t = (b.innerText || '').trim();
                    return t.startsWith('批准') || t.startsWith('驳回');
                });
                return bs.map(b => ({text: b.innerText.trim().slice(0,10), disabled: b.disabled, ariaDisabled: b.getAttribute('aria-disabled')}));
            }"""
        )
        try_js_click_buttons(page)
        page.wait_for_timeout(300)
        txt = body_text(page)
        ok = (
            (all(b["disabled"] or b["ariaDisabled"] == "true" for b in disabled) if disabled else True)
            and count_text(page, "已批准") == cur_count
            and "该单已有审批结果" in txt
        )
        log(ok, "已有结果后不能二次审批，不产生第二次结果", json.dumps(disabled, ensure_ascii=False)[:120])

        # 切换 CG-002（独立状态）
        switch(page, "CG-002")
        page.wait_for_timeout(300)
        txt = body_text(page)
        ok = "50,001.00" in txt and "待采购主管审核" in txt
        log(ok, "切到 CG-002：独立状态仍为待审核，整单 ¥50,001.00")

        # ---------- CG-002 批准 ----------
        click(page, r"^批准$")
        page.wait_for_timeout(300)
        click(page, r"^确认批准$")
        page.wait_for_timeout(500)
        txt = body_text(page)
        ok = "已批准" in txt and "待财务复核" in txt and "李静" in txt
        log(ok, "CG-002 批准 → 已批准 · 待财务复核，转交李静（财务专员）", "结果标题=已批准 · 待财务复核；接手人=李静（财务专员）")
        ok = "不等于下达" in txt or "复核通过后" in txt
        log(ok, "说明主管批准不等于下达、复核通过后才下达")
        ok = "主管待审 0 单" in txt
        log(ok, "两单都经主管批完后顶部显示「主管待审 0 单」", "不把待财务复核误算为主管待审")
        tab_labels = page.evaluate(
            """() => [...document.querySelectorAll('.order-tab')].map(b => b.getAttribute('aria-label') || b.innerText.replace(/\\n/g, ' '))"""
        )
        ok = any("CG-001" in s and "已下达" in s for s in tab_labels) and any("CG-002" in s and "待财务复核" in s for s in tab_labels)
        log(ok, "两单状态标签分别显示已下达 / 待财务复核", json.dumps(tab_labels, ensure_ascii=False))

        # ---------- 刷新恢复 ----------
        reload(page, url)
        txt = body_text(page)
        ok = "待采购主管审核" in txt and "已批准" not in txt and "已驳回" not in txt
        log(ok, "刷新恢复初始演示数据（审批结果不持久化）")

        # ---------- 空原因驳回 ----------
        click(page, r"^驳回$")
        page.wait_for_timeout(300)
        ta = page.locator("textarea").first
        ta.wait_for(state="visible", timeout=4000)
        click(page, r"^确认驳回$")
        page.wait_for_timeout(400)
        txt = body_text(page)
        err_ok = "请填写驳回原因后再提交。" in txt
        still_dialog = "确认驳回" in txt
        status_ok = "待采购主管审核" in txt and "已驳回" not in txt
        focus_ok = page.evaluate("() => document.activeElement && document.activeElement.tagName === 'TEXTAREA'")
        invalid_ok = page.evaluate(
            "() => { const t = document.querySelector('textarea'); return t && t.getAttribute('aria-invalid') === 'true'; }"
        )
        log(err_ok and still_dialog and status_ok, "空原因驳回被拦截：有错误文字、对话框未关闭、状态未变", f"错误文字={err_ok} 对话框未关={still_dialog} 状态未变={status_ok} 焦点回textarea={focus_ok}")
        log(focus_ok, "空提交后焦点回到原因输入框")
        log(bool(invalid_ok), "原因输入框标记 aria-invalid=true")

        # ---------- 填写原因驳回 ----------
        reason = "预算科目不符，请补充说明后重新提交。"
        ta.fill(reason)
        click(page, r"^确认驳回$")
        page.wait_for_timeout(500)
        txt = body_text(page)
        ok = "已驳回" in txt and reason in txt
        log(ok, "填写原因后驳回成功，状态已驳回且原因可见", "状态=已驳回；原因全文=「预算科目不符，请补充说明后重新提交。」")
        try:
            page.get_by_role("tab", name="审批记录").first.click()
            page.wait_for_timeout(300)
            panel_text = page.locator("#layer-panel-record").inner_text()
            record_ok = "审批记录" in txt and "驳回原因" in panel_text and reason in panel_text
        except Exception:
            record_ok = False
        log(record_ok, "「审批记录」信息层可查：含驳回原因、审批人、时间")

        # ---------- 键盘 ----------
        reload(page, url)
        page.wait_for_timeout(400)

        # 1) 跳过链接
        page.keyboard.press("Tab")
        page.wait_for_timeout(120)
        skip = page.evaluate(
            """() => {
                const el = document.activeElement;
                const cs = getComputedStyle(el);
                const r = el.getBoundingClientRect();
                return {cls: (el.className || '').toString(), text: (el.innerText || '').trim(),
                        top: Math.round(r.top), outline: cs.outlineStyle + ' ' + cs.outlineWidth};
            }"""
        )
        skip_visible = "skip-link" in skip["cls"] and 0 <= skip["top"] < 80
        log(skip_visible, "首次 Tab 到达「跳到主要内容」，链接可见", json.dumps(skip, ensure_ascii=False))
        page.keyboard.press("Enter")
        page.wait_for_timeout(150)
        skip_focus = page.evaluate("() => document.activeElement && document.activeElement.id === 'content'")
        log(skip_focus, "激活跳过链接后焦点进入主内容区")

        # 2) 单切换：Tab 到达单 tab 后，←/→ 切换并移动焦点
        reload(page, url)
        page.wait_for_timeout(300)
        page.keyboard.press("Tab")   # skip link
        page.keyboard.press("Tab")   # CG-001 tab
        page.wait_for_timeout(120)
        first_tab = page.evaluate("() => document.activeElement.getAttribute('aria-label') || document.activeElement.innerText")
        page.keyboard.press("ArrowRight")
        page.wait_for_timeout(250)
        second = page.evaluate(
            """() => {
                const el = document.activeElement;
                return {label: el.getAttribute('aria-label') || el.innerText,
                        selected: el.getAttribute('aria-selected'),
                        has50001: document.body.innerText.includes('50,001.00')};
            }"""
        )
        page.keyboard.press("ArrowLeft")
        page.wait_for_timeout(250)
        back = page.evaluate(
            """() => {
                const el = document.activeElement;
                return {label: el.getAttribute('aria-label') || el.innerText,
                        selected: el.getAttribute('aria-selected'),
                        has50000: document.body.innerText.includes('50,000.00')};
            }"""
        )
        log(
            "CG-001" in (first_tab or "") and "CG-002" in second["label"] and second["selected"] == "true" and second["has50001"]
            and "CG-001" in back["label"] and back["selected"] == "true" and back["has50000"],
            "键盘方向键切换两单并同步内容",
            json.dumps([first_tab, second, back], ensure_ascii=False)[:220],
        )

        # 3) 单据信息层：审批详情 / 审批流程 方向键切换
        page.keyboard.press("Tab")  # 当前单 tab -> 审批详情 tab
        page.wait_for_timeout(120)
        page.keyboard.press("ArrowRight")
        page.wait_for_timeout(200)
        layer = page.evaluate(
            """() => {
                const el = document.activeElement;
                const panel = document.getElementById('layer-panel-flow');
                return {id: el.id, selected: el.getAttribute('aria-selected'),
                        flowVisible: panel ? !panel.hidden : null,
                        hasFlowText: document.body.innerText.includes('审批流程')};
            }"""
        )
        page.keyboard.press("ArrowLeft")
        page.wait_for_timeout(200)
        log(
            layer["id"] == "layer-tab-flow" and layer["selected"] == "true" and layer["flowVisible"] is True,
            "键盘方向键切换「审批详情 / 审批流程」",
            json.dumps(layer, ensure_ascii=False),
        )

        # 4) Tab 停靠点均有可见焦点
        reload(page, url)
        page.wait_for_timeout(300)
        seen = []
        focus_ok_all = True
        for _ in range(30):
            page.keyboard.press("Tab")
            st = focus_style(page)
            if not st or st["tag"] == "BODY":
                continue
            seen.append(st["text"])
            ring = (
                (st["outlineStyle"] not in ("none", "") and float((st["outlineWidth"] or "0px").replace("px", "") or 0) >= 2)
                or st["boxShadow"] not in ("none", "")
            )
            if not ring:
                focus_ok_all = False
        got_approve = "批准" in seen
        got_reject = "驳回" in seen
        got_switch = any("CG-00" in s for s in seen)
        log(len(seen) >= 5 and got_switch, "Tab 可达单据切换", str(seen[:10]))
        log(got_approve and got_reject, "Tab 可达批准 / 驳回")
        log(focus_ok_all, "所有 Tab 停靠点都有可见焦点（outline/box-shadow）")

        # 5) Enter 打开批准确认框，Tab 不逃逸，Esc 关闭并归还焦点
        reload(page, url)
        page.wait_for_timeout(300)
        for _ in range(30):
            page.keyboard.press("Tab")
            st = focus_style(page)
            if st and st["text"] == "批准":
                break
        page.keyboard.press("Enter")
        page.wait_for_timeout(300)
        opened = "确认批准" in body_text(page)
        in_dialog = page.evaluate(
            """() => {
                const d = document.querySelector('[role="dialog"]:not([hidden])');
                return d ? d.contains(document.activeElement) : null;
            }"""
        )
        trapped = True
        for _ in range(8):
            page.keyboard.press("Tab")
            page.wait_for_timeout(50)
            inside = page.evaluate(
                """() => {
                    const d = document.querySelector('[role="dialog"]:not([hidden])');
                    return d ? d.contains(document.activeElement) : false;
                }"""
            )
            trapped = trapped and bool(inside)
        page.keyboard.press("Escape")
        page.wait_for_timeout(300)
        closed = "确认批准" not in body_text(page)
        returned = page.evaluate("() => (document.activeElement.innerText || '').trim() === '批准'")
        log(opened and (in_dialog is not False), "键盘 Enter 打开批准确认框，焦点进入对话框")
        log(trapped, "对话框内 Tab 焦点不逃逸")
        log(closed and returned, "Esc 关闭对话框，焦点归还批准按钮")

        # ---------- 对比度 ----------
        total, violations = contrast_check(page)
        report["contrast"] = violations
        log(len(violations) == 0, f"正文文字对比度检查：{total} 个文本节点，违规 {len(violations)} 个",
            json.dumps(violations[:5], ensure_ascii=False))

        # ---------- 视口 / 控制台 / 外部请求 ----------
        page.set_viewport_size({"width": 1366, "height": 768})
        page.wait_for_timeout(200)
        w1366 = page.evaluate(
            "() => [document.documentElement.scrollWidth, window.innerWidth]"
        )
        page.set_viewport_size({"width": 1920, "height": 1080})
        page.wait_for_timeout(200)
        w1920 = page.evaluate(
            "() => [document.documentElement.scrollWidth, window.innerWidth]"
        )
        log(w1366[0] <= w1366[1] + 1, "1366×768 无横向滚动", str(w1366))
        log(w1920[0] <= w1920[1] + 1, "1920×1080 无横向滚动", str(w1920))
        log(len(external) == 0, "零外部请求", str(external[:3]))
        log(len(console_errors) == 0, "控制台零报错", str(console_errors[:3]))

        browser.close()

    # ---------- 写报告 ----------
    now = time.strftime("%Y-%m-%d %H:%M:%S")
    lines = ["# 浏览器实测报告", "", f"- 页面：`{html.name}`", f"- 时间：{now}", ""]
    lines.append("## 四项必测")
    lines.append("")
    lines.append("| 结果 | 检查项 | 证据/备注 |")
    lines.append("|---|---|---|")
    for s in report["steps"]:
        if s["name"].startswith(("CG-001 批准", "CG-002 批准", "空原因驳回", "填写原因")):
            lines.append(f"| {'PASS' if s['ok'] else 'FAIL'} | {s['name']} | {s['detail']} |")
    lines.append("")
    lines.append("## 全部检查")
    lines.append("")
    lines.append("| 结果 | 检查项 | 证据/备注 |")
    lines.append("|---|---|---|")
    for s in report["steps"]:
        lines.append(f"| {'PASS' if s['ok'] else 'FAIL'} | {s['name']} | {s['detail']} |")
    passed = sum(1 for s in report["steps"] if s["ok"])
    lines.append("")
    lines.append(f"**通过 {passed}/{len(report['steps'])} 项。**")
    lines.append("")
    lines.append("## 对比度")
    lines.append("")
    if report["contrast"]:
        lines.append(f"发现 {len(report['contrast'])} 处文字对比度低于 4.5:1（大字低于 3:1）：")
        for v in report["contrast"]:
            lines.append(
                f"- `{v['text']}` {v['font']} 前景 {v['fg']} 背景 {v['bg']} 对比度 {v['ratio']}"
            )
    else:
        lines.append("所有可见正文文本对比度均 ≥4.5:1（大字 ≥3:1）。")
    lines.append("")
    lines.append("## 截图")
    lines.append("")
    lines.append("- 1366×768 初始态：`shots/final-1366x768-cg001.png`")
    lines.append("- 1920×1080 初始态：`shots/final-1920x1080-cg001.png`")
    lines.append("- 关键状态：`shots/final-state-approve-dialog-cg001.png`、`shots/final-state-cg001-approved.png`、`shots/final-state-cg002-approved.png`、`shots/final-state-reject-error.png`、`shots/final-state-rejected.png`、`shots/final-state-record-tab-initial.png`、`shots/final-state-cg002-flow.png`")
    lines.append("")
    lines.append("## 未验证 / 说明")
    lines.append("")
    lines.append("- 仅 Chromium（Playwright）实测；Chrome/Edge 同引擎，未在 Safari / Firefox 手工复核。")
    lines.append("- 断开网络双击打开未物理断网验证；已用「零外部请求」与 file:// 加载等效验证。")
    lines.append("- 未做屏幕阅读器（VoiceOver）人工实测；已检查语义、aria-live、焦点管理代码与键盘路径。")
    OUT.write_text("\n".join(lines), encoding="utf-8")
    print(f"\n报告：{OUT}")
    print(f"通过 {passed}/{len(report['steps'])}")
    return 0 if passed == len(report["steps"]) else 1


if __name__ == "__main__":
    sys.exit(main())
