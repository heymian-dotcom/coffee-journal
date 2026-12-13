"""Bundle the journal into one offline-friendly GitHub Pages document."""
from pathlib import Path
from base64 import b64encode
import json

root = Path(__file__).resolve().parent
src = root / 'src'
template = (src / 'app.html').read_text(encoding='utf-8')
data = json.loads((src / 'example.json').read_text(encoding='utf-8'))
for key, value in {
    '/*CSS*/': (src / 'style.css').read_text(encoding='utf-8'),
    '/*ICONS*/': (src / 'icons.js').read_text(encoding='utf-8'),
    '/*JS*/': (src / 'journal.js').read_text(encoding='utf-8'),
    'SEEDJSON': json.dumps(data,ensure_ascii=False).replace('<',r'\u003c'),
    'DATAART': 'data:image/svg+xml;base64,' + b64encode((src / 'hills.svg').read_bytes()).decode('ascii'),
}.items():
    assert template.count(key) == 1
    template = template.replace(key, value)
(root / 'index.html').write_text(template, encoding='utf-8')
