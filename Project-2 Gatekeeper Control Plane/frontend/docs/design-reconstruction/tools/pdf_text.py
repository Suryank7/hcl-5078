import fitz, io

doc = fitz.open(r'C:\Users\lalit\Desktop\Gatekeeper_Frontend_Screen_Design_Specification.pdf')
out = []
for i in range(len(doc)):
    out.append('=' * 30 + f' PAGE {i+1} ' + '=' * 30)
    out.append(doc[i].get_text())
    out.append('')
open(r'C:\Users\lalit\IdeaProjects\first_project\Gatekeeper-project\frontend\docs\design-reconstruction\tools\pdf_text.txt', 'w', encoding='utf-8').write('\n'.join(out))
print('done')

for i in range(len(doc)):
    p = doc[i]
    print('PAGE', i+1)
    for info in p.get_image_info(xrefs=True):
        print('  ', info['xref'], [round(v, 1) for v in info['bbox']])
