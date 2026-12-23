"""Build a single self-contained HTML page (every asset as a data URI) for the Claude artifact preview.

usage: python3 scripts/build_preview.py OUT.html [STEP]
STEP: use every STEP-th hero frame (default 2) to stay under the 16 MB page limit.
"""
import sys, re, base64, io, glob, json, os
from PIL import Image

out, step = sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 2
mime = {'.webp': 'image/webp', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png'}

def uri_file(path):
    with open(path, 'rb') as f:
        return f'data:{mime[os.path.splitext(path)[1]]};base64,' + base64.b64encode(f.read()).decode()

def uri_img(im, q):
    b = io.BytesIO(); im.save(b, 'WEBP', quality=q, method=6)
    return 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode()

html = open('index.html', encoding='utf-8').read()
css = open('assets/css/style.css', encoding='utf-8').read()
js = open('assets/js/main.js', encoding='utf-8').read()

css = re.sub(r'url\(\.\./img/([^)]+)\)', lambda m: f'url("{uri_file("assets/img/" + m.group(1))}")', css)

frames = sorted(glob.glob('assets/hero/d/*.webp'))[::step]
fd, fm = [], []
for p in frames:
    im = Image.open(p).convert('RGB')
    fd.append(uri_img(im, 82))
    fm.append(uri_img(im.crop((800, 0, 1800, 1080)), 80))

assets = {p: uri_file(p) for p in glob.glob('assets/img/*.webp') + glob.glob('assets/img/p/*.webp') + glob.glob('assets/reviews/*')}
html = re.sub(r'\s*<link rel="preload"[^>]*>', '', html)
html = re.sub(r'<link rel="stylesheet" href="assets/css/style\.css[^"]*">', lambda m: f'<style>{css}</style>', html)
html = html.replace('srcset="assets/hero/m/000.webp"', f'srcset="{fm[0]}"')
html = html.replace('src="assets/hero/d/000.webp"', f'src="{fd[0]}"')
for p, u in assets.items():
    html = html.replace(f'"{p}"', f'"{u}"')
boot = ('<script>window.EMBEDDED_ASSETS=' + json.dumps(assets) + ';window.EMBEDDED_FRAMES='
        + json.dumps({'d': fd, 'm': fm}) + ';</script>\n<script>' + js + '</script>')
html = re.sub(r'<script src="assets/js/main\.js[^"]*"></script>', lambda m: boot, html)

# the artifact host supplies the document skeleton
head = re.search(r'<head>(.*?)</head>', html, re.S).group(1)
body = re.search(r'<body>(.*?)</body>', html, re.S).group(1)
open(out, 'w', encoding='utf-8').write(head + body)
print(out, round(os.path.getsize(out) / 1024), 'KB,', len(frames), 'frames')
