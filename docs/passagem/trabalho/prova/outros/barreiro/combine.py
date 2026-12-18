import pickle,json,glob,warnings
warnings.filterwarnings('ignore')
from shapely import wkt
from shapely.ops import transform
import pyproj
t20790=pyproj.Transformer.from_crs(20790,3763,always_xy=True).transform
t4326=pyproj.Transformer.from_crs(20790,4326,always_xy=True).transform
U=json.load(open('/mnt/project-files/prova/barreiro/barreiro-uopg-validadas.json'))['unidades']
A={u['ordem_publicacao']:u for u in U}
cfgs=['0.72,0.84_0.15_2','0.72,0.84_0.6_2','0.72,0.84,0.24_0.6_2','0.72,0.84,0.24,0.48_0.6_2']
C={c:pickle.load(open(f'/tmp/w/bdl/cand_{c}.pkl','rb')) for c in cfgs}
out={};rep=[]
for n in range(1,178):
    ref=A[n]['area_total_ha'];best=None
    for c in cfgs:
        for a,fw,gw in C[c].get(n,[]):
            g=transform(t20790,wkt.loads(gw))
            tol=max(0.05*ref, g.length*5/1e4)  # 5 % ou perímetro x 5 m
            err=abs(a-ref)
            if best is None or err<best[0]: best=(err,a,tol,c,g)
    if best is None: rep.append((n,'sem face'));continue
    err,a,tol,c,g=best
    ok=err<=tol
    # check label shared with other units in same face
    out[n]={'area_ha':round(a,3),'ref':ref,'erro_pct':round(100*(a-ref)/ref,1),'tol_ha':round(tol,3),'ok':ok,'cfg':c,'geom':g}
    if not ok: rep.append((n,round(a,2),ref,round(100*(a-ref)/ref)))
print('validadas',sum(o['ok'] for o in out.values()),'de 177');print(rep)
pickle.dump(out,open('/tmp/w/bdl/best.pkl','wb'))
