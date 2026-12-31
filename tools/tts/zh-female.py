"""Render local Mandarin packs after node tools/tts/zh-catalog.cjs.
Kokoro 0.9.4, misaki[zh,en] 0.9.4, torch, soundfile, numpy, praat-parselmouth, lameenc.
Store hexgrad/Kokoro-82M-v1.1-zh config.json, kokoro-v1_1-zh.pth and voices/zf_001.pt
under scratch/zh202/model (flat). No network or player data is required to render.
"""
import os, sys, json, re, time, traceback
from pathlib import Path
from zh_context import split,opts

# Misaki loads a reduced pinyin dictionary. Save the full set of readings first.
rows=json.loads(Path('scratch/zh202.json').read_text(encoding='utf8'))
for char in set(''.join(r['text'] for r in rows)):
    if '一'<=char<='鿿':opts(char)

import numpy as np
import torch, lameenc, soundfile as sf
import parselmouth as pm
from parselmouth.praat import call
from kokoro import KModel
from misaki.zh import ZHG2P
from misaki.zh_frontend import ZH_MAP
from pypinyin.contrib.tone_convert import to_tone3
from pypinyin.style._utils import get_initials, get_finals

torch.set_num_threads(3)
torch.set_grad_enabled(False)
torch.manual_seed(202)
SR=24000
model=Path('scratch/zh202/model')
out=Path('scratch/zh-pack')
out.mkdir(exist_ok=True)
requests=out/'next'
requests.mkdir(exist_ok=True)
net=KModel(repo_id='hexgrad/Kokoro-82M-v1.1-zh',config=str(model/'config.json'),
           model=str(model/'kokoro-v1_1-zh.pth')).eval().to('cuda' if torch.cuda.is_available() else 'cpu')
voice=torch.load(model/'zf_001.pt',map_location='cpu',weights_only=True)
letters={'HSK':'eɪtʃ ɛs keɪ','APL':'eɪ piː ɛl','Han':'hæn','A':'eɪ','B':'biː'}
frontend=ZHG2P(version='1.1',en_callable=lambda token:letters[token.strip()])
catalog={x['key']:x for x in rows}
# The suffix and the full reading of 子 have separate lesson entries.
catalog['194b60ab']['py']=['zǐ']
catalog['zi5']=dict(catalog['194b60ab'],key='zi5',py=['zi'])
targets={1:[285,292,293,292,290],2:[213,199,213,253,310],
         3:[211,174,146,161,235],4:[321,309,275,216,162]}
def single(py):
    if py=='ǹg':return ZH_MAP['n']+'4',4
    code=to_tone3(py.lower(),neutral_tone_with_five=True)
    syll=code[:-1].replace('v','ü')
    c=get_initials(syll,True)
    v=get_finals(syll,True).replace('ü','v')
    # The contracted ia token loses its glide after the short-prompt carrier.
    if not c and v=='ia':return 'ㄧㄚ'+code[-1],int(code[-1])
    if v=='i' and c in ['z','c','s']:v='ii'
    if v=='i' and c in ['zh','ch','sh','r']:v='iii'
    return (ZH_MAP[c] if c else '')+ZH_MAP[v]+code[-1],int(code[-1])

# Match pinyin only when there is a one-to-one syllable alignment.
# Keep the frontend's connected third tones and 一/不 sandhi.
def contextual(row, original):
    text=row['text']
    if not row['py'] or re.search('[〇A-Za-z0-9=+]',text):return original
    han=re.findall('[一-鿿]',text)
    slots=list(re.finditer('[ㄅ-ㄭ一-鿿]+[1-5]',original))
    if len(slots)!=len(han):return original
    readings=split(text,row['py'][0])
    if not readings or 'r' in readings:return original
    try:
        expected=[single(t)[0] for t in readings]
    except (KeyError,ValueError,IndexError):
        return original
    chunks=[]
    start=0
    for i,m in enumerate(slots):
        desired=expected[i]
        got=m.group()
        if han[i] in '一不' or (got[-1]=='2' and desired[-1]=='3' and
                              i+1<len(slots) and expected[i+1][-1]=='3'):
            desired=got
        chunks.extend([original[start:m.start()],desired])
        start=m.end()
    return ''.join(chunks)+original[start:]

def track(y):
    p=pm.Sound(y,SR).to_pitch(.005,90,pitch_ceiling=490)
    f=p.selected_array['frequency']
    return p.xs()[f>0],f[f>0]

def shape(y,tone):
    times,f=track(y)
    if tone==5:return y
    if len(times)<12:raise ValueError('insufficient voicing')
    # Keep the initial consonant, aspiration and pauses outside the pitch interval.
    groups=np.split(times,np.where(np.diff(times)>.042)[0]+1)
    voiced=max(groups,key=len)
    a,b=voiced[0],voiced[-1]
    if b-a<.06:raise ValueError('vowel too brief')
    m=call(pm.Sound(y,SR),'To Manipulation',.005,90,490)
    p=call(m,'Extract pitch tier')
    call(p,'Remove points between',a-.01,b+.01)
    for x,hz in zip(np.linspace(a,b,5),targets[tone]):call(p,'Add point',float(x),hz)
    call([p,m],'Replace pitch tier')
    d=call(m,'Extract duration tier')
    scale=np.clip({1:.38,2:.42,3:.46,4:.32}[tone]/(b-a),.88,1.9)
    for x,v in [(max(0,a-.018),1),(a+.015,scale),(b-.015,scale),(b+.018,1)]:
        if x<len(y)/SR:call(d,'Add point',float(x),float(v))
    call([d,m],'Replace duration tier')
    return call(m,'Get resynthesis (overlap-add)').values[0]

def synth(ps,rate):
    if not ps.strip() or '❓' in ps:raise ValueError('unrecognized phones '+ps)
    # Conditioning short prompts on a carrier avoids a stray vowel before
    # the target. Remove the carrier by the model's predicted phone lengths.
    if len(ps)<16:
        prefix=frontend('请听，')[0]
        seq=prefix+ps
        r=net(seq,voice[len(seq)-1],rate,return_output=True)
        d=r.pred_dur.numpy()
        edge=round(len(r.audio)*d[:len(prefix)+1].sum()/d.sum())
        y=r.audio.numpy()[max(0,edge-1100):]
    else:
        y=net(ps,voice[len(ps)-1],rate).numpy()
    idx=np.flatnonzero(abs(y)>.004)
    if not len(idx):raise ValueError('silence')
    return y[max(0,idx[0]-1200):idx[-1]+1440]

def render(row):
    text=row['text']
    if 'intro' in row['kinds'] and re.fullmatch(r'[一-鿿](?: [一-鿿])+',text):
        pieces=[]
        for word in text.split():
            if word in '妈麻马骂':
                part,_=sf.read('game/sfx/mandarin/ma%d.mp3'%('妈麻马骂'.index(word)+1))
                pieces.append(part)
            else:
                ps,t=single(by_char[word])
                pieces.append(shape(synth(ps+'.',.87),t))
            pieces.append(np.zeros(4600))
        y=np.concatenate(pieces)
    elif len(text)==1:
        ps,t=single(row['py'][0])
        y=shape(synth(ps+'.',.87),t)
    else:
        spoken=re.sub(r'[·→—]+','，',text).replace(' = ','，等于').replace(' + ','，加').replace('二〇一八年','二零一八年')
        spoken=spoken.replace('快打一一九','快打幺幺九')
        ps=contextual(row,frontend(spoken)[0])
        if '二〇一八年' in text:ps=ps.replace('ㄧ4ㄅㄚ1','ㄧ1ㄅㄚ1')
        if not ps.endswith(('.',',','?','!')):ps+='.'
        y=synth(ps,.94)
    y=np.asarray(y,dtype=float)
    y*=min(.119/max(.0001,np.sqrt(np.mean(y*y))),.88/max(.0001,np.max(abs(y))))
    y=np.pad(y,(1800,3000))
    enc=lameenc.Encoder()
    enc.set_channels(1);enc.set_in_sample_rate(SR);enc.set_bit_rate(96);enc.set_quality(2)
    content=enc.encode((y*32767).astype('<i2').tobytes())+enc.flush()
    tmp=out/'pending.mp3'
    tmp.write_bytes(content)
    sig,sr=sf.read(tmp)
    if sr!=SR or not np.isfinite(sig).all() or abs(sig).max()<.025:raise ValueError('bad output')
    tmp.replace(out/(row['key']+'.mp3'))
    (out/(row['key']+'.err')).unlink(missing_ok=True)

by_char={r['text']:r['py'][0] for r in rows if len(r['text'])==1}
def rank(r):
    ids=r['rooms']
    if r['key']=='zi5' or r['text'] in ['太棒了！','真棒！','恭喜你！','好吃！','子','妈 麻 马 骂']:return 0
    if 'zh-py' in ids and len(r['text'])==1:return 1
    if any(i in ids for i in ['zh-n01','zh-n02','zh-n03','zh-n04','zh-n05','zh-n10']) and len(r['text'])==1:return 2
    if 'zh-py' in ids or 'zh-n01' in ids:return 3
    if 'intro' in r['kinds'] and ' ' in r['text']:return 3
    if len(r['text'])==1:return 4
    if any(i.startswith(('zh-n','zh-t','zh-r')) for i in ids):return 5
    return 6

def pending():
    for row in sorted(catalog.values(),key=rank):
        while True:
            path=next(requests.glob('*.key'),None)
            if not path:break
            path.unlink(missing_ok=True)
            if path.stem in catalog:yield catalog[path.stem]
        yield row

for row in pending():
    key=row['key']
    if row['text'] in ('妈','麻','马','骂') or (out/(key+'.mp3')).is_file():continue
    try:
        start=time.monotonic()
        render(row)
        print(key,row['text'],round(time.monotonic()-start,2),flush=True)
    except Exception as e:
        (out/(key+'.err')).write_text(str(e),encoding='utf8')
        print('ERROR',key,row['text'],e,flush=True)
        if os.environ.get('ZH_DEBUG'):traceback.print_exc()
