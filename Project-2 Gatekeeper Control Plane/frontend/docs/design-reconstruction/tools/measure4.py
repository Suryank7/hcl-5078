from PIL import Image
import os
base = r'C:\Users\lalit\IdeaProjects\first_project\Gatekeeper-project\frontend\docs\design-reconstruction\references\pdf-mockups'
def load(fn): return Image.open(os.path.join(base, fn)).convert('RGB')
def hx(p): return '#%02X%02X%02X' % p
def runs(im, y, x0=0, x1=None, tol=3):
    W,_=im.size; x1=x1 or W; out=[]; prev=im.getpixel((x0,y)); s=x0
    for x in range(x0+1,x1):
        p=im.getpixel((x,y))
        if max(abs(p[i]-prev[i]) for i in range(3))>tol:
            out.append((s,x-1,hx(prev))); s=x; prev=p
    out.append((s,x1-1,hx(prev)))
    return [r for r in out if r[1]-r[0]>=1]
def cruns(im, x, y0=0, y1=None, tol=3):
    _,H=im.size; y1=y1 or H; out=[]; prev=im.getpixel((x,y0)); s=y0
    for y in range(y0+1,y1):
        p=im.getpixel((x,y))
        if max(abs(p[i]-prev[i]) for i in range(3))>tol:
            out.append((s,y-1,hx(prev))); s=y; prev=p
    out.append((s,y1-1,hx(prev)))
    return [r for r in out if r[1]-r[0]>=1]

def summarize(name, rows, cols):
    im=load(name)
    print('==========', name, '==========')
    for y in rows: print(' row', y, runs(im, y, 280, 1580))
    for x in cols: print(' col', x, cruns(im, x, 90, 1000))

summarize('03-route-registry.png', [270, 300, 370, 390, 860], [320, 700, 1200, 1530])
summarize('04-route-details.png', [260, 350, 400, 440, 490, 600, 830], [330, 500, 1080, 1500])
summarize('05-route-form.png', [260, 300, 500, 700, 860], [320, 700, 1200, 1500])
summarize('06-analytics-overview.png', [260, 300, 360, 420, 490, 600, 840], [320, 700, 1100, 1500])
summarize('07-usage-explorer.png', [260, 300, 350, 420, 500, 820, 850], [320, 700, 1200, 1500])
summarize('08-request-details.png', [260, 320, 400, 500, 760, 820], [320, 700, 1080, 1500])
summarize('09-services.png', [260, 300, 400, 430, 620, 860, 900], [320, 500, 1200, 1500])
