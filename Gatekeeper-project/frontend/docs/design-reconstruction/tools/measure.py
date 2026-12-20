from PIL import Image
import os, collections

base = r'C:\Users\lalit\IdeaProjects\first_project\Gatekeeper-project\frontend\docs\design-reconstruction\references\pdf-mockups'
im = Image.open(os.path.join(base, '02-overview.png')).convert('RGB')
W, H = im.size
print('size', W, H)

def col(x, y):
    return '#%02X%02X%02X' % im.getpixel((x, y))

# horizontal run changes along y=10 (topbar) and y=500
def runs_row(y, x0=0, x1=None, tol=0):
    x1 = x1 or W
    out = []
    prev = im.getpixel((x0, y))
    start = x0
    for x in range(x0+1, x1):
        p = im.getpixel((x, y))
        if max(abs(p[i]-prev[i]) for i in range(3)) > tol:
            out.append((start, x-1, '#%02X%02X%02X' % prev))
            start = x
            prev = p
    out.append((start, x1-1, '#%02X%02X%02X' % prev))
    return [r for r in out if r[1]-r[0] >= 0]

print('row y=10:', runs_row(10)[:20])
print('row y=200:', runs_row(200, 0, 400))
print('row y=500:', runs_row(500, 0, 400))
print('row y=500 right:', runs_row(500, 1500, 1600))

# vertical transitions at x=280 (main content) and x=100 (sidebar)
def runs_col(x, y0=0, y1=None, tol=0):
    y1 = y1 or H
    out = []
    prev = im.getpixel((x, y0))
    start = y0
    for y in range(y0+1, y1):
        p = im.getpixel((x, y))
        if max(abs(p[i]-prev[i]) for i in range(3)) > tol:
            out.append((start, y-1, '#%02X%02X%02X' % prev))
            start = y
            prev = p
    out.append((start, y1-1, '#%02X%02X%02X' % prev))
    return out

print('col x=10:', runs_col(10)[:20])
print('col x=280:', runs_col(280)[:20])
print('col x=500:', runs_col(500)[:30])

# sample key colors
for name, xy in [('canvas', (290, 300)), ('white card', (600, 300)), ('topbar', (800, 20)), ('sidebar', (100, 500)), ('primary btn', (1400, 285)), ('active nav bg', (150, 170))]:
    print(name, xy, col(*xy))
