from pathlib import Path
import sys
root = Path(__file__).resolve().parent.parent
layout, destination = sys.argv[1:]
source = (root / ('.huashu-design/final-page.html' if layout == 'final' else '.huashu-design/page.html')).read_text()
style = (root / f'.huashu-design/{layout}.css').read_text()
(root / destination).write_text(source.replace('@layout@', layout).replace('@layout-css@', style))
