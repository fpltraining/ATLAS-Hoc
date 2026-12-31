"""Render salon conversations with the same local female voices as lessons."""
import json,subprocess
from pathlib import Path
import torch,numpy as np,lameenc,soundfile as sf
from kokoro import KModel,KPipeline
from misaki.zh import ZHG2P

torch.set_grad_enabled(False)
torch.set_num_threads(3)
torch.manual_seed(204)
device='cuda' if torch.cuda.is_available() else 'cpu'
out=Path('game/sfx/nails')
out.mkdir(exist_ok=True)
data=json.loads(subprocess.check_output(['node','tools/check-nail.cjs','--lines'],encoding='utf8'))
for lang in ['en','zh']:
    en=lang=='en'
    model=Path('scratch/en203' if en else 'scratch/zh202/model')
    repo='hexgrad/Kokoro-82M'+('' if en else '-v1.1-zh')
    net=KModel(repo_id=repo,config=str(model/'config.json'),model=str(model/('kokoro-v1_0.pth' if en else 'kokoro-v1_1-zh.pth'))).eval().to(device)
    voice=torch.load(model/('af_heart.pt' if en else 'zf_001.pt'),map_location=device,weights_only=True)
    frontend=KPipeline(lang_code='a',model=False,repo_id=repo).g2p if en else ZHG2P(version='1.1')
    for key,text in data[lang].items():
        dest=out/(key+'.mp3')
        if dest.is_file():continue
        spoken=text.replace('QR code','Q R code').replace('Squoval','Skwoh-vul')
        ps=frontend(spoken)[0]
        if text.startswith('Squoval'):ps='skwˈOvəl, wɪð sˈɔft kˈɔɹnəɹz.'
        assert ps and '❓' not in ps,(text,ps)
        prefix=frontend('请听，')[0] if not en and len(ps)<16 else ''
        seq=prefix+ps
        result=net(seq,voice[len(seq)-1],.93,return_output=True)
        y=result.audio.numpy()
        if prefix:
            d=result.pred_dur.numpy()
            edge=round(len(y)*d[:len(prefix)+1].sum()/d.sum())
            y=y[max(0,edge-1100):]
        idx=np.flatnonzero(abs(y)>.003)
        y=y[max(0,idx[0]-1200):idx[-1]+2000].astype(float)
        y*=min(.115/np.sqrt(np.mean(y*y)),.87/max(abs(y)))
        enc=lameenc.Encoder()
        enc.set_channels(1);enc.set_in_sample_rate(24000);enc.set_bit_rate(96);enc.set_quality(2)
        tmp=dest.with_suffix('.tmp')
        tmp.write_bytes(enc.encode((np.pad(y,(1600,2750))*32767).astype('<i2').tobytes())+enc.flush())
        z,s=sf.read(tmp)
        assert s==24000 and np.isfinite(z).all() and max(abs(z))>.05 and len(z)>6000
        tmp.replace(dest)
        print(key,text,ps,flush=True)
    del net,voice
