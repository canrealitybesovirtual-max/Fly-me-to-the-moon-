"""Builds index.html, the complete game in one file, from dev.html + assets/.

Every quoted 'assets/<name>' in dev.html becomes a base64 data: URL, so index.html runs from anywhere:
opened as a local file, any static host, or an HTML preview, with no server and no other files.
Only three.js / PeerJS still come from their CDNs (internet needed).
Edit dev.html (served over http for development), then run: python3 tools/bundle.py
"""
import base64, pathlib, re

root = pathlib.Path(__file__).resolve().parent.parent
src = (root / 'dev.html').read_text(encoding='utf-8')
MIME = {'.gz': 'application/gzip', '.glb': 'model/gltf-binary', '.json': 'application/json', '.jpg': 'image/jpeg'}

def embed(m):
    f = root / 'assets' / m.group(1)
    return "'data:%s;base64,%s'" % (MIME[f.suffix], base64.b64encode(f.read_bytes()).decode())

out, n = re.subn(r"'assets/([\w.\-]+)'", embed, src)
(root / 'index.html').write_text(out, encoding='utf-8')
print('index.html: %d assets embedded, %.1f MB' % (n, len(out) / 1e6))
