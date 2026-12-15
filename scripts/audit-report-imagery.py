import urllib.request, urllib.parse, xml.etree.ElementTree as ET, re, math, struct
SERVICE='https://geo.dgterritorio.gov.pt/wms/ortos2025'
ORIGIN='https://pedroalmeida-del.github.io'
def get(params):
    url=SERVICE+'?'+urllib.parse.urlencode(params)
    req=urllib.request.Request(url,headers={'Origin':ORIGIN,'User-Agent':'Laplace report imagery check'})
    with urllib.request.urlopen(req,timeout=25) as response:
        return response.read(),response.headers
xml,headers=get(dict(service='WMS',request='GetCapabilities',version='1.3.0'))
root=ET.fromstring(xml)
def local(x): return x.tag.split('}')[-1]
def direct(x,name): return next((c for c in x if local(c)==name),None)
leaves=[x for x in root.iter() if local(x)=='Layer' and direct(x,'Name') is not None and not any(local(c)=='Layer' for c in x)]
matched=[x for x in leaves if re.search('ortos2025.*rgb',(direct(x,'Title').text if direct(x,'Title') is not None else '')+' '+direct(x,'Name').text,re.I)]
if not matched and len(leaves)==1: matched=leaves
assert matched,'RGB layer unavailable'
names=','.join(direct(x,'Name').text for x in matched)
print('Capabilities confirmed; layer:',names)
print('Capabilities CORS:',headers.get('Access-Control-Allow-Origin'))
assert headers.get('Access-Control-Allow-Origin') in ('*',ORIGIN),'Capabilities CORS unavailable'
lon,lat=-8.8927,38.5243
x=6378137*math.radians(lon); y=6378137*math.asinh(math.tan(math.radians(lat)))
body,h=get(dict(SERVICE='WMS',VERSION='1.3.0',REQUEST='GetMap',LAYERS=names,STYLES='',CRS='EPSG:3857',BBOX=','.join(str(v) for v in [x-160,y-90,x+160,y+90]),WIDTH=880,HEIGHT=496,FORMAT='image/png',TRANSPARENT='FALSE'))
assert body.startswith(b'\x89PNG\r\n\x1a\n'), 'WMS did not return a PNG'
assert struct.unpack('>II',body[16:24])==(880,496)
assert h.get('Access-Control-Allow-Origin') in ('*',ORIGIN),'Image CORS unavailable'
print('PASS: real DGT aerial image 880 x 496, PNG bytes:',len(body))
