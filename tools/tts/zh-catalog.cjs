// Run from the repository root. The renderer never modifies lesson data.
const fs=require('fs'),vm=require('vm'),G={},ctx=vm.createContext({G,window:{G}});
for(const file of fs.readdirSync('game/data').filter(f=>/^zh_(c\d+|found|hsk1|exam)\.js$/.test(f))){
  vm.runInContext(fs.readFileSync('game/data/'+file,'utf8'),ctx,{filename:file});
}
vm.runInContext(fs.readFileSync('game/js/util.js','utf8').match(/G.audioKey = function[^]*?\n  };/)[0],ctx);
const source=new Map(require('../../data-src/audio-list.json').filter(x=>x.lang==='zh').map(x=>[x.key,x]));
const records=new Map(),rooms=Object.values(G.ROOMS).filter(r=>r.lang==='zh'&&r.items&&!r.group);
function add(r,t,py,kind){
  if(!t||typeof t!=='string')return;
  t=t.trim().replace(/\s+/g,' ');
  const key=G.audioKey('zh',t),item=source.get(key);
  let row=records.get(key);
  if(!row)records.set(key,row={key,text:t,voice:item?.voice||'',py:[],rooms:[],kinds:[]});
  if(row.text!==t)throw Error('Duplicate key '+key);
  if(py&&!row.py.includes(py))row.py.push(py);
  if(!row.rooms.includes(r.id))row.rooms.push(r.id);
  if(!row.kinds.includes(kind))row.kinds.push(kind);
}
rooms.sort((a,b)=>Number(b.id==='zh-py')-Number(a.id==='zh-py'));
for(const r of rooms){
  add(r,r.intro?.[0],r.introPy,'intro');
  for(const i of r.items){add(r,i.zh,i.py,'word');add(r,i.ex,i.exPy,'example')}
  for(const g of r.grams||[r.gram])for(const e of g?.ex||[])add(r,e[0],e[2],'grammar');
  add(r,r.outro?.replace(/[A-Za-zÀ-ỹĐđ].*$/,'').trim(),null,'end');
}
const rows=[...records.values()];
fs.mkdirSync('scratch',{recursive:true});
fs.writeFileSync('scratch/zh202.json',JSON.stringify(rows));
console.log({rooms:rooms.length,total:rows.length,male:rows.filter(r=>r.voice==='zm_010').length,female:rows.filter(r=>r.voice==='zf_001').length,absent:rows.filter(r=>!r.voice).length,singles:rows.filter(r=>r.text.length===1).length,variants:rows.filter(r=>r.py.length>1).length});
console.log(rows.filter(r=>!r.voice).slice(0,8).map(x=>x.text),rows.filter(r=>r.text.length===1&&r.py.length>1).map(x=>[x.text,x.py]));

// Run with --pack to publish a snapshot of completed clips for static hosting.
if(process.argv.includes('--pack')){
  const dir='game/sfx/mandarin',ready={};
  fs.mkdirSync(dir,{recursive:true});
  for(const key of rows.map(r=>r.key).concat('zi5')){
    const src='scratch/zh-pack/'+key+'.mp3',dst=dir+'/'+key+'.mp3';
    if(fs.existsSync(src)&&fs.statSync(src).size>0){
      fs.copyFileSync(src,dst+'.tmp');
      fs.renameSync(dst+'.tmp',dst);
    }
    if(fs.existsSync(dst))ready[key]=1;
  }
  fs.writeFileSync(dir+'/index.json.tmp',JSON.stringify({ready})+'\n');
  fs.renameSync(dir+'/index.json.tmp',dir+'/index.json');
  console.log('Pack',Object.keys(ready).length);
}
