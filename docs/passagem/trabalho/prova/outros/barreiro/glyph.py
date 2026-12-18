import pymupdf as fitz,numpy as np,json
from PIL import Image,ImageDraw
p=fitz.open('uopg.pdf')[0];dr=[d for d in p.get_drawings() if round(d.get('width') or 0,2)==0.6]
def pts(it):
    if it[0]=='l': return [it[1],it[2]]
    if it[0]=='c':
        a,b,c,d=it[1:5];return [a*(1-t)**3+b*3*t*(1-t)**2+c*3*t*t*(1-t)+d*t**3 for t in np.linspace(0,1,8)]
    if it[0]=='qu': q=it[1];return [q.ul,q.ur,q.lr,q.ll,q.ul]
    return []
G=[]
for d in dr:
    r=d['rect'];S=8
    im=Image.new('L',(int(4*S),int(3.2*S)),0);g=ImageDraw.Draw(im)
    for it in d['items']:
        ps=pts(it)
        g.line([((q.x-r.x0)*S,(q.y-r.y0)*S) for q in ps],fill=255,width=3)
    a=np.array(im.resize((10,8)))>60
    G.append({'x':(r.x0+r.x1)/2,'y':(r.y0+r.y1)/2,'w':r.width,'h':r.height,'bits':a})
# cluster
cl=[]
for i,gl in enumerate(G):
    best=None
    for c in cl:
        dist=(c['bits']!=gl['bits']).sum()+abs(c['h']-gl['h'])*10
        if dist<12 and (best is None or dist<best[0]): best=(dist,c)
    if best: best[1]['m'].append(i); gl['c']=best[1]['id']
    else: cl.append({'id':len(cl),'bits':gl['bits'],'h':gl['h'],'m':[i]}); gl['c']=len(cl)-1
print('clusters',len(cl),[len(c['m']) for c in cl])
# exemplar sheet: each cluster, render big from page
sheet=Image.new('L',(60*len(cl),70),255)
for c in cl:
    d=dr[c['m'][0]];r=d['rect']
    pix=p.get_pixmap(clip=fitz.Rect(r.x0-1,r.y0-1,r.x1+1,r.y1+1),dpi=600)
    im=Image.frombytes('RGB',(pix.width,pix.height),pix.samples).convert('L').rotate(90,expand=True).resize((40,50))
    sheet.paste(im,(c['id']*60+5,5))
    ImageDraw.Draw(sheet).text((c['id']*60+5,57),str(c['id']),fill=0)
sheet.save('clusters.png')
import pickle;pickle.dump((G,[{'id':c['id'],'m':c['m']} for c in cl]),open('glyphs.pkl','wb'))
