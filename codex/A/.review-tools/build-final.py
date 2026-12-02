from pathlib import Path
out=Path(__file__).resolve().parent.parent/'output'
src=out/'src'
styles='\n'.join((src/f).read_text() for f in ['base.css','interaction.css','supplier.css'])
scripts='\n'.join((src/f).read_text() for f in ['icons.js','model.js','order-view.js','supplier.js','app.js'])
(out/'index.html').write_text(f'''<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>审批流程台 · 徐州供应链</title>
<style>{styles}</style>
</head>
<body>
<div id="app"></div>
<dialog id="dialog" aria-labelledby="dialog-title"></dialog>
<div id="toast" role="status" aria-live="polite"></div>
<script>{scripts}</script>
</body>
</html>
''')
