from PIL import Image
import os
base = r'C:\Users\lalit\IdeaProjects\first_project\Gatekeeper-project\frontend\docs\design-reconstruction\references\pdf-mockups'

def analyze(fn):
    im = Image.open(os.path.join(base, fn)).convert('RGB')
    return im

def hexc(p):
    return '#%02X%02X%02X' % p

def most_common(im, box):
    reg = im.crop(box)
    c = {}
    for p in reg.getdata():
        c[p] = c.get(p, 0) + 1
    return sorted(c.items(), key=lambda kv: -kv[1])[:6]

im = analyze('02-overview.png')
print('sidebar active area colors', [(hexc(k), v) for k, v in most_common(im, (10, 140, 250, 200))])
print('topbar search', [(hexc(k), v) for k, v in most_common(im, (340, 25, 800, 67))])
print('topbar pill', [(hexc(k), v) for k, v in most_common(im, (1125, 30, 1245, 60))])
print('metric card 1 region', [(hexc(k), v) for k, v in most_common(im, (300, 250, 590, 440))])
print('icon bg', [(hexc(k), v) for k, v in most_common(im, (316, 266, 360, 310))])
print('card border row y=250', end=' ')
# runs helper
def runs_row(im, y, x0=0, x1=None, tol=2):
    W, _ = im.size
    x1 = x1 or W
    out = []
    prev = im.getpixel((x0, y)); start = x0
    for x in range(x0+1, x1):
        p = im.getpixel((x, y))
        if max(abs(p[i]-prev[i]) for i in range(3)) > tol:
            out.append((start, x-1, hexc(prev)))
            start = x; prev = p
    out.append((start, x1-1, hexc(prev)))
    return out
def runs_col(im, x, y0=0, y1=None, tol=2):
    _, H = im.size
    y1 = y1 or H
    out = []
    prev = im.getpixel((x, y0)); start = y0
    for y in range(y0+1, y1):
        p = im.getpixel((x, y))
        if max(abs(p[i]-prev[i]) for i in range(3)) > tol:
            out.append((start, y-1, hexc(prev)))
            start = y; prev = p
    out.append((start, y1-1, hexc(prev)))
    return out
print([r for r in runs_row(im, 250, 280, 1580) if r[1]-r[0] >= 0][:30])
print('row y=280', [(r[0], r[1], r[2]) for r in runs_row(im, 280, 280, 1580)][:40])
print('col x=450', runs_col(im, 450, 200, 900)[:40])
print('col x=1100', runs_col(im, 1100, 200, 950)[:40])
print('row y=170 sidebar', runs_row(im, 170, 0, 265)[:20])
print('col x=120 sidebar', runs_col(im, 120, 0, 1000)[:50])
# sign-in measurements
si = analyze('01-sign-in.png')
print('SIGNIN row y=500', runs_row(si, 500, 0, 1600, tol=3)[:20])
print('SIGNIN col x=400', runs_col(si, 400, 0, 1000, tol=3)[:20])
print('SIGNIN col x=1100', runs_col(si, 1100, 0, 1000, tol=3)[:20])
print('SIGNIN row y=100', runs_row(si, 100, 0, 1600, tol=3)[:20])
print('SIGNIN colors dark', [(hexc(k), v) for k, v in most_common(si, (100, 100, 700, 900))][:5])
print('SIGNIN primary', [(hexc(k), v) for k, v in most_common(si, (930, 660, 1440, 715))][:5])
