from pathlib import Path
src=Path(__file__).resolve().parent
out=src.parents[1]/'design-demos'
for name,title in [('a','审批工作台'),('b','单据审核'),('c','审批流程台')]:
    css=(src/'common.css').read_text()+(src/f'{name}.css').read_text()
    js=(src/f'{name}.js').read_text()+(src/'shared.js').read_text()
    page=f'''<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title} · 徐州供应链</title>
<style>{css}</style>
</head>
<body>
<div id="app"></div>
<dialog id="dialog" aria-label="操作窗口"></dialog>
<div id="toast" role="status" aria-live="polite"></div>
<script>{js}</script>
</body>
</html>
'''
    (out/f'{name}.html').write_text(page)
