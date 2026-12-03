"""Open the standalone review pages in an offline desktop browser."""

from decimal import Decimal
from pathlib import Path
import re
from playwright.sync_api import sync_playwright


DEMOS = Path(__file__).resolve().parents[1] / "design-demos"
BUTTONS = {
    1: ("[data-modal='approve']", "[data-modal='reject']", "[data-order='CG-001']"),
    2: ("#approve", "#reject", "[data-order='CG-001']"),
    3: ("#approve", "#reject", "#open-CG-001"),
}
STATES = {1: ".title-row .state", 2: "#process-state", 3: "#status"}
REASON = "请核对菜籽油的到货日。"


def check_amounts(page, three_items):
    rows = page.locator("tbody tr").all()
    assert len(rows) == (3 if three_items else 2)
    by_supplier = {}
    for row in rows:
        cols = row.locator("td").all_inner_texts()
        qty, price, amount = cols[-3:]
        supplier = next(value for value in cols if "供方" in value)
        name = re.search(r"[甲乙]供方", supplier)[0]
        quantity = Decimal(re.search(r"\d+", qty)[0])
        assert re.fullmatch(r"[\d,]+\.\d{4}", price.strip())
        value = Decimal(amount.replace(",", "").replace("¥", "").strip())
        assert quantity * Decimal(price.replace(",", "")) == value
        by_supplier[name] = by_supplier.get(name, 0) + value
    assert by_supplier == {"甲供方": Decimal("30000"), "乙供方": Decimal("20000.01" if three_items else "20000")}


def check_screen(page, number, width, height):
    approve, _, _ = BUTTONS[number]
    assert "CG-002" in page.locator("main").inner_text()
    assert page.locator(STATES[number]).inner_text() == "待采购主管审核"
    assert "50,000.01" in page.locator("main").inner_text()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    rect = page.locator(approve).bounding_box()
    assert rect["y"] + rect["height"] <= height + 1, (width, height, rect)
    assert page.locator(approve).evaluate("""el => {
        const r=el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
    }""")
    if width == 1440:
        page.screenshot(path=DEMOS / f"dir-{number}.png", animations="disabled")
    else:
        page.screenshot(path=DEMOS / "polish" / f"dir-{number}" / "1366x768.png", animations="disabled")


def check_actions(page, number):
    approve, reject, small = BUTTONS[number]
    state = page.locator(STATES[number])
    page.locator(approve).click()
    page.keyboard.press("Escape")
    assert state.inner_text() == "待采购主管审核"
    page.locator(approve).click()
    page.get_by_role("button", name="确认通过", exact=True).click()
    assert state.inner_text() == "待财务复核"
    assert not page.locator(approve).is_visible()

    if number == 1:
        page.locator("#pendingNav").click()
    page.locator(small).click()
    check_amounts(page, False)
    page.locator(approve).click()
    page.get_by_role("button", name="确认通过", exact=True).click()
    assert state.inner_text() == "已下达"
    assert not page.locator(approve).is_visible()

    page.reload()
    page.locator(reject).click()
    confirm_reject = page.get_by_role("button", name="确认驳回", exact=True)
    if number != 2:
        confirm_reject.click()
    assert state.inner_text() == "待采购主管审核"
    page.locator("textarea:visible").fill(REASON)
    if number == 2:
        page.locator(reject).click()
    confirm_reject.click()
    assert state.inner_text() == "已驳回"
    assert not page.locator(reject).is_visible()
    if number == 1:
        page.locator("[data-modal='history']").first.click()
    if number == 2:
        page.locator("#order-history").click()
    record = page.locator("dialog[open]" if number != 3 else "#sheet").inner_text()
    for value in (REASON, "周岚", "V1", "释放"):
        assert value in record, value
    page.reload()
    assert state.inner_text() == "待采购主管审核"
    check_amounts(page, True)


with sync_playwright() as runtime:
    browser = runtime.chromium.launch()
    print(f"Chromium {browser.version}")
    for number in BUTTONS:
        for width, height in [(1440, 900), (1366, 768)]:
            session = browser.new_context(offline=True, viewport={"width": width, "height": height},
                                          locale="zh-CN", timezone_id="Asia/Shanghai", device_scale_factor=1)
            page = session.new_page()
            page.set_default_timeout(4000)
            errors, remote = [], []
            page.on("pageerror", lambda err: errors.append(str(err)))
            page.on("console", lambda msg: errors.append(msg.text) if msg.type in ("error", "assert") else None)
            page.on("request", lambda req: remote.append(req.url) if req.url.startswith(("http:", "https:")) else None)
            page.goto((DEMOS / f"dir-{number}.html").as_uri())
            page.evaluate("document.fonts.ready")
            check_screen(page, number, width, height)
            check_actions(page, number)
            assert not errors and not remote, (errors, remote)
            print(f"dir-{number} {width}×{height} OK | line sums, both thresholds, reject, audit, reset, offline")
            session.close()
    browser.close()
