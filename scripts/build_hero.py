"""Build hero frame sequences from the two generated clips.

usage: python3 scripts/build_hero.py FRAMES_DIR_V1 FRAMES_DIR_V2
(each dir holds PNG frames extracted with: ffmpeg -i clip.mp4 -vsync 0 dir/%03d.png)
Writes assets/hero/d/NNN.webp (1920x1080) and assets/hero/m/NNN.webp (750x810).
"""
import sys, glob, os, shutil
import numpy as np
from PIL import Image

v1 = sorted(glob.glob(os.path.join(sys.argv[1], '*.png')))
v2 = sorted(glob.glob(os.path.join(sys.argv[2], '*.png')))[1:]  # v2 starts on v1's last frame

# v2 is a touch brighter at the seam: fade the difference out over the first frames of v2
a = np.array(Image.open(v1[-1]).convert('RGB'), float).mean((0, 1))
b = np.array(Image.open(v2[0]).convert('RGB'), float).mean((0, 1))
off, RAMP = a - b, 18

for sub in 'dm':
    shutil.rmtree(f'assets/hero/{sub}', ignore_errors=True)
    os.makedirs(f'assets/hero/{sub}')

for n, path in enumerate(v1 + v2):
    im = Image.open(path).convert('RGB')
    k = n - len(v1)
    if 0 <= k < RAMP:
        x = np.array(im, float) + off * (1 - k / RAMP)
        im = Image.fromarray(x.clip(0, 255).astype(np.uint8))
    d = im.resize((1920, 1080), Image.LANCZOS)
    d.save(f'assets/hero/d/{n:03d}.webp', quality=78, method=6)
    d.crop((800, 0, 1800, 1080)).resize((750, 810), Image.LANCZOS).save(
        f'assets/hero/m/{n:03d}.webp', quality=78, method=6)
print('frames', len(v1) + len(v2))
