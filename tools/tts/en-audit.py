"""Decode each clip and report suspect pairs and coverage by lesson."""
import json,hashlib,sys
from pathlib import Path
from collections import defaultdict,Counter
import soundfile as sf
import numpy as np
data=json.loads(Path('scratch/en203.json').read_text(encoding='utf8'))
original='--original' in sys.argv
root=Path('audio/en' if original else 'scratch/en-pack')
rooms=defaultdict(Counter)
counts=Counter()
issues={}
hashes={}
words={}
for row in data['rows']:
    k=row['key']
    words[k]=row['text']
    path=root/(k+'.mp3')
    status='ok'
    if not path.exists():status='pending'
    else:
        try:
            y,s=sf.read(path,dtype='float32')
            if not np.isfinite(y).all() or np.max(abs(y))<.01:status='silent'
            elif np.sum(abs(y)>.005)<s*.04:status='short'
            elif np.mean(abs(y)>.998)>.002:status='clipped'
            hashes[k]=hashlib.sha256(y.tobytes()).hexdigest()
        except Exception:status='broken'
    counts[status]+=1
    if status not in ('ok','pending'):issues[k]=status
    for room in row['rooms']:rooms[room][status]+=1
checked=0
for a,b in data['pairs']:
    if a not in hashes or b not in hashes:continue
    checked+=1
    if hashes[a]==hashes[b] and {words[a],words[b]}!={'break','brake'}:issues[a]='identical to '+b
report=dict(counts=counts,issues=issues,rooms=rooms,pairs=checked)
print(counts,len(issues),checked)
Path('scratch/en203-'+('original' if original else 'audit')+'.json').write_text(json.dumps(report,indent=2),encoding='utf8')
sys.exit(1 if issues or counts['pending'] else 0)
