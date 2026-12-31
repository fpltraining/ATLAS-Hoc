import sys, json, numpy as np,soundfile as sf,parselmouth as pm,os,hashlib,re,unicodedata
from pathlib import Path
from collections import Counter,defaultdict
data=json.load(open('scratch/zh202.json',encoding='utf8'))
def tone(py):
 for i,c in enumerate('\u0304\u0301\u030c\u0300'):
  if c in unicodedata.normalize('NFD',py):return i+1
 return 5
counts=Counter()
seen={}
groups=defaultdict(list)
for x in data:
 f=Path('scratch/zh-pack' if '--pack' in sys.argv else 'audio/zh')/(x['key']+'.mp3')
 if x['text'] in ('妈','麻','马','骂'):f=Path('game/sfx/mandarin/ma%d.mp3'%('妈麻马骂'.index(x['text'])+1))
 if not f.exists():counts['missing']+=1;x['issue']='missing';continue
 try:y,s=sf.read(f,dtype='float32')
 except Exception:counts['broken']+=1;x['issue']='broken';continue
 counts['files']+=1
 fingerprint=hashlib.sha256(y).digest()
 if fingerprint in seen:counts['identical']+=1
 seen[fingerprint]=x['key']
 if np.max(np.abs(y))<.005:counts['mute']+=1;x['issue']='mute'
 if len(x['text'])!=1:continue
 py='zǐ' if x['text']=='子' else x['py'][0];t=tone(py);base=''.join(c for c in unicodedata.normalize('NFD',py) if c not in '\u0304\u0301\u030c\u0300')
 p=pm.Sound(y,s).to_pitch(.01,75,pitch_ceiling=490).selected_array['frequency'];p=p[p>0]
 if len(p)<5:counts['short']+=1;x['issue']='short';continue
 q=np.interp(np.linspace(.1,.9,9),np.linspace(0,1,len(p)),p)
 z=12*np.log2(q/np.median(q))
 ok={1:np.ptp(z)<3,2:z[-1]-min(z[:5])>2,3:min(z[0],z[-1])-min(z[2:7])>1,4:z[0]-z[-1]>3,5:True}[t]
 x['f0']=q.round().tolist();x['check']=not bool(ok)
 if not ok:counts['flagged']+=1
 groups[base].append((x['text'],t,z))
pairs=[]
for group in groups.values():
 for i,(a,t,z) in enumerate(group):
  for b,u,w in group[:i]:
   if t!=u and max(t,u)<5 and np.mean(abs(z-w))<1.3:pairs.append(a+b)
rooms=defaultdict(Counter)
for x in data:
 for room in x['rooms']:
  rooms[room][x.get('issue','check' if x.get('check') else 'ok')]+=1
if '--pack' in sys.argv:
 try:
  y,s=sf.read('scratch/zh-pack/zi5.mp3')
  if not np.isfinite(y).all() or abs(y).max()<.005:raise ValueError('mute')
 except Exception:counts['suffix_error']+=1
print(counts,len(pairs),pairs[:20])
json.dump(dict(items=data,pairs=pairs,rooms=rooms,counts=counts),open('scratch/post202.json' if '--pack' in sys.argv else 'scratch/audit202.json','w',encoding='utf8'),ensure_ascii=False)
