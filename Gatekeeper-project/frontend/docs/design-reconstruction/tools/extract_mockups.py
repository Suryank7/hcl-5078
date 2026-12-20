import fitz, os

base = r'C:\Users\lalit\IdeaProjects\first_project\Gatekeeper-project\frontend\docs\design-reconstruction\references'
doc = fitz.open(r'C:\Users\lalit\Desktop\Gatekeeper_Frontend_Screen_Design_Specification.pdf')
names = {
    7: '01-sign-in',
    8: '02-overview',
    9: '03-route-registry',
    10: '04-route-details',
    11: '05-route-form',
    12: '06-analytics-overview',
    13: '07-usage-explorer',
    14: '08-request-details',
    15: '09-services',
}
outdir = os.path.join(base, 'pdf-mockups')
os.makedirs(outdir, exist_ok=True)
for pno, name in names.items():
    p = doc[pno - 1]
    infos = p.get_image_info(xrefs=True)
    xref = infos[0]['xref']
    img = doc.extract_image(xref)
    fn = os.path.join(outdir, name + '.png')
    open(fn, 'wb').write(img['image'])
    print(fn, img['width'], img['height'])
