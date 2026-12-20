from PIL import Image
import os
base = r'C:\Users\lalit\IdeaProjects\first_project\Gatekeeper-project\frontend\docs\design-reconstruction\references\pdf-mockups'

def load(fn):
    return Image.open(os.path.join(base, fn)).convert('RGB')

def hexc(p): return '#%02X%02X%02X' % p

def bbox_color(im, color, region=None, tol=0):
    W, H = im.size
    x0, y0, x1, y1 = region or (0, 0, W, H)
    target = tuple(int(color[i:i+2], 16) for i in (1, 3, 5))
    minx, miny, maxx, maxy = W, H, -1, -1
    count = 0
    for y in range(y0, y1):
        for x in range(x0, x1):
            p = im.getpixel((x, y))
            if max(abs(p[i]-target[i]) for i in range(3)) <= tol:
                count += 1
                if x < minx: minx = x
                if x > maxx: maxx = x
                if y < miny: miny = y
                if y > maxy: maxy = y
    return (minx, miny, maxx, maxy, count)

im = load('02-overview.png')
print('logo purple bbox', bbox_color(im, '#6558E8', (0,0,260,100), 20))
print('active nav bg', bbox_color(im, '#EFEDFF', (0,100,260,220)))
print('user card bg', bbox_color(im, '#F7F8FC', (0,900,260,1000)))
print('search bg', bbox_color(im, '#F7F8FB', (260,0,900,92)))
print('pill bg', bbox_color(im, '#FFF4E2', (1000,0,1300,92)))
print('bell red', bbox_color(im, '#D75B64', (1280,0,1360,92), 20))
print('avatar bg', bbox_color(im, '#EFEDFF', (1350,0,1450,92), 10))
print('kpi icon1 bg', bbox_color(im, '#EFEDFF', (300,250,600,438)))
print('kpi icon2 bg', bbox_color(im, '#EAF2FF', (600,250,910,438)))
print('kpi icon4 bg', bbox_color(im, '#E5F7F4', (1220,250,1530,438)))
print('kpi status tbd bg', bbox_color(im, '#FFF4E2', (1071,466,1551,850)))
print('last24 pill bg', bbox_color(im, '#EAF2FF', (300,466,1050,850)))
print('footnote text color?')
# card corners: look at pixel run at top of card y=250..252
for y in range(248, 260):
    row = []
    prev = None
    for x in range(298, 330):
        p = hexc(im.getpixel((x,y)))
        if p != prev:
            row.append((x,p)); prev = p
    print('y', y, row[:8])

# Sign in
si = load('01-sign-in.png')
print('signin left panel', bbox_color(si, '#242B52'))
print('signin card border/white', bbox_color(si, '#FFFFFF', (800,100,1600,900)))
print('signin primary btn', bbox_color(si, '#6558E8'))
print('signin highlight pill', bbox_color(si, '#FFF4E2'))
print('signin control plane pill', bbox_color(si, '#3D4578', (50,150,500,300), 8))
# card corner
for y in range(168, 180):
    row=[]; prev=None
    for x in range(860, 900):
        p=hexc(si.getpixel((x,y)))
        if p!=prev: row.append((x,p)); prev=p
    print('si y', y, row[:6])

# services
sv = load('09-services.png')
print('service icon bg', bbox_color(sv, '#EFEDFF', (300,250,500,420)))
print('service pill bg', bbox_color(sv, '#FFF4E2', (1100,250,1550,420)))
print('service callout', bbox_color(sv, '#FFF4E2', (280,820,1580,920)))
print('source configured bg', bbox_color(sv, '#E5F7F4', (1300,100,1560,180)))

# routes
rt = load('03-route-registry.png')
print('new route btn', bbox_color(rt, '#6558E8', (1250,240,1580,340)))
print('table header line / card', bbox_color(rt, '#FFFFFF', (290,340,1570,900)))
print('draft pill bg', bbox_color(rt, '#FFF4E2', (1300,400,1450,500)))
print('icon tile bg', bbox_color(rt, '#EFEDFF', (20,190,260,280), 5))

# analytics
an = load('06-analytics-overview.png')
print('analytics filter card', bbox_color(an, '#FFFFFF', (290,240,1570,330)))
print('green bar', bbox_color(an, '#24976D', (1070,650,1550,800), 25))
print('blue bar', bbox_color(an, '#377AE6', (1070,650,1550,800), 25))
print('orange bar', bbox_color(an, '#CE8B2C', (1070,650,1550,800), 25))
print('red bar', bbox_color(an, '#D75B64', (1070,650,1550,800), 25))

# request details
rd = load('08-request-details.png')
print('req strip white', bbox_color(rd, '#FFFFFF', (280,230,1570,380)))
print('http503 pill bg', bbox_color(rd, '#FDEBEC', (1300,270,1500,340), 8))
print('diagnostic box bg', bbox_color(rd, '#F7F8FB', (1070,480,1540,770), 4))
print('sensitive callout', bbox_color(rd, '#FFF4E2', (1070,720,1540,830), 4))
