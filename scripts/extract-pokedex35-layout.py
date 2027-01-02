import pdfplumber,json,sys,collections,hashlib
pdf=pdfplumber.open(sys.argv[1]); out=[]
for i,p in enumerate(pdf.pages,1):
    ws=[[round(w['x0'],1),round(w['top'],1),round(w['x1'],1),w['text'],w['fontname'].split('+')[-1],round(w['size'],1)] for w in p.extract_words(extra_attrs=['fontname','size'])]
    im=[[round(m['x0'],1),round(m['top'],1),round(m['x1'],1),round(m['bottom'],1),m.get('srcsize'),str(getattr(m.get('stream'),'objid',None))] for m in p.images]
    out.append({'page':i,'w':p.width,'h':p.height,'words':ws,'images':im}); p.close()
json.dump(out,open(sys.argv[2],'w',encoding='utf-8'),ensure_ascii=False)
