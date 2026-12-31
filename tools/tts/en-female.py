"""Run en-catalog.cjs first. Local Kokoro 1.0 files and af_heart.pt in scratch/en203.
Same dependencies as zh-female plus en_core_web_sm. Resume by rerunning.
"""
import json,re,traceback
from pathlib import Path
import numpy as np,torch,soundfile as sf,lameenc
from kokoro import KModel,KPipeline
torch.set_num_threads(3)
torch.set_grad_enabled(False)
torch.manual_seed(203)
base=Path('scratch/en203')
out=Path('scratch/en-pack')
queue=out/'next'
queue.mkdir(parents=True,exist_ok=True)
device='cuda' if torch.cuda.is_available() else 'cpu'
print(device,flush=True)
net=KModel(repo_id='hexgrad/Kokoro-82M',config=str(base/'config.json'),model=str(base/'kokoro-v1_0.pth')).eval().to(device)
voice=torch.load(base/'af_heart.pt',weights_only=True,map_location=device)
g2p=KPipeline(lang_code='a',model=False,repo_id='hexgrad/Kokoro-82M').g2p
rows=json.loads(Path('scratch/en203.json').read_text(encoding='utf8'))['rows']
lookup={r['key']:r for r in rows}
# Isolated verbs use the reading taught on the card.
override={'live':'lˈɪv','read':'ɹˈid','close':'klˈOz','use':'jˈuz','wind':'wˈɪnd','lived':'lˈɪvd','leave':'lˈiv','break':'bɹˈAk','brake':'bɹˈAk'}
# Keep full vowels on isolated teaching cards. Do not pronounce POS labels.
override.update({
    'begin':'bɪɡˈɪn','believe':'bɪlˈiv','prefer':'pɹɪfˈɜɹ','an':'ˈæn','a':'ə',
    'every':'ˈɛvɹi','minute':'mˈɪnɪt','between':'bɪtwˈin','behind':'bɪhˈInd',
    'because':'bɪkˈɔz','before':'bɪfˈɔɹ','than':'ðˈæn','market':'mˈɑɹkɪt',
    'office':'ˈɔfɪs','finish':'fˈɪnɪʃ','return':'ɹɪtˈɜɹn','visit':'vˈɪzɪt',
    'catch':'kˈæʧ','decide':'dɪsˈId','prepare':'pɹɪpˈɛɹ','remember':'ɹɪmˈɛmbəɹ',
    'relax':'ɹɪlˈæks','practice':'pɹˈæktɪs','receive':'ɹɪsˈiv','difficult':'dˈɪfɪkəlt',
    'mountain':'mˈWntɪn','animal':'ˈænɪməl','medicine':'mˈɛdɪsɪn',
    'several':'sˈɛvɹəl','everything':'ˈɛvɹiθˌɪŋ','everyone':'ˈɛvɹiwʌn'
})
spoken_forms={
    'VN247':'V N two four seven','room 305':'room three oh five',
    '8:15':'eight fifteen','9:20':'nine twenty','4471':'four four seven one',
    '1995':'nineteen ninety five','1998':'nineteen ninety eight',
    '2025':'twenty twenty five','1980s':'nineteen eighties',
    'A1':'A one','A2':'A two','B1':'B one','10%':'ten percent','15%':'fifteen percent'
}
def phones(r):
    text=re.sub(r' [(](?:v|n|adj)[)]$','',r['text'])
    for pattern,value in spoken_forms.items():
        text=text.replace(pattern,value)
    ps=override.get(text.lower()) or g2p(text)[0]
    # Habitual present, unlike "While I was waiting, I read a book."
    if text.startswith(('I read one article','I read the news','I read news','I read before bed')):
        ps=ps.replace('ɹˈɛd','ɹˈid',1)
    if re.search(r"(?i)(didn't|did you) use to",text):
        ps=ps.replace('jˈuz','jˈus',1)
    if not ps.strip() or len(ps)>500:raise ValueError(ps)
    if ps[-1] not in '.?!':ps+='.'
    return text,ps

def render(r):
    text,ps=phones(r)
    prefix='sˈA, ' if ' ' not in text else ''
    seq=prefix+ps
    result=net(seq,voice[len(seq)-1],.89 if prefix else .95,return_output=True)
    y=result.audio.numpy()
    if prefix:
        d=result.pred_dur.numpy()
        edge=round(len(y)*d[:len(prefix)+1].sum()/d.sum())
        y=y[max(0,edge-1200):]
    idx=np.flatnonzero(abs(y)>.003)
    y=y[max(0,idx[0]-1400):idx[-1]+2400].astype(float)
    y*=min(.11/np.sqrt(np.mean(y*y)),.87/np.max(abs(y)))
    enc=lameenc.Encoder()
    enc.set_channels(1);enc.set_in_sample_rate(24000);enc.set_bit_rate(96);enc.set_quality(2)
    data=enc.encode((np.pad(y,(1500,2700))*32767).astype('<i2').tobytes())+enc.flush()
    tmp=out/(r['key']+'.tmp')
    tmp.write_bytes(data)
    z,s=sf.read(tmp)
    if s!=24000 or len(z)<6500 or not np.isfinite(z).all() or abs(z).max()<.04:raise ValueError('invalid clip')
    tmp.replace(tmp.with_suffix('.mp3'))
    tmp.with_suffix('.err').unlink(missing_ok=True)
    print(r['key'],text,ps,flush=True)
def jobs():
    for r in rows:
        while True:
            path=next(queue.glob('*.key'),None)
            if not path:break
            path.unlink(missing_ok=True)
            if path.stem in lookup:yield lookup[path.stem]
        yield r
for r in jobs():
    if (out/(r['key']+'.mp3')).exists():continue
    try:render(r)
    except Exception as e:
        (out/(r['key']+'.err')).write_text(str(e),encoding='utf8')
        traceback.print_exc()
