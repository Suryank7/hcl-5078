import fitz, os, sys

base = r'C:\Users\lalit\IdeaProjects\first_project\Gatekeeper-project\frontend\docs\design-reconstruction\references'
doc = fitz.open(r'C:\Users\lalit\Desktop\Gatekeeper_Frontend_Screen_Design_Specification.pdf')
pdir = os.path.join(base, 'pdf-pages')
os.makedirs(pdir, exist_ok=True)
for i in range(len(doc)):
    pix = doc[i].get_pixmap(matrix=fitz.Matrix(2, 2))
    pix.save(os.path.join(pdir, f'page-{i+1:02d}.png'))

idir = os.path.join(base, 'pdf-embedded')
os.makedirs(idir, exist_ok=True)
seen = set()
for i in range(4, 17):
    p = doc[i]
    for j, info in enumerate(p.get_images(full=True)):
        xref = info[0]
        if xref in seen:
            continue
        seen.add(xref)
        img = doc.extract_image(xref)
        ext = img['ext']
        fn = os.path.join(idir, f'page{i+1:02d}_img{j}_{xref}.{ext}')
        open(fn, 'wb').write(img['image'])
        print(fn, img['width'], img['height'], len(img['image']))
