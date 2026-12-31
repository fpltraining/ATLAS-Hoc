// Run from repo root before en-female.py. Keep lesson data unchanged.
const fs=require('fs'),vm=require('vm'),G={},ctx=vm.createContext({G,window:{G}});
for(const file of fs.readdirSync('game/data').filter(f=>/^en_.*\.js$/.test(f)))
  vm.runInContext(fs.readFileSync('game/data/'+file,'utf8'),ctx);
vm.runInContext(fs.readFileSync('game/js/util.js','utf8').match(/G.audioKey = function[^]*?\n  };/)[0],ctx);
const source=new Map(require('../../data-src/audio-list.json').filter(x=>x.lang==='en').map(x=>[x.key,x.voice]));
const found=new Map();
function add(text,id,ipa){
  if(typeof text!=='string'||!text.trim())return;
  text=text.trim().replace(/\s+/g,' ');
  const key=G.audioKey('en',text);
  if(!found.has(key))found.set(key,{key,text,rooms:[],ipa:[],voice:source.get(key)||null});
  const r=found.get(key);
  if(text.toLowerCase()!==r.text.toLowerCase())throw Error(text);
  if(!r.rooms.includes(id))r.rooms.push(id);
  if(ipa&&!r.ipa.includes(ipa))r.ipa.push(ipa);
  return key;
}
const pairs=G.FOUND_SOUNDS.flatMap((s,n)=>s.pairs.map(p=>p.map(t=>add(t,'sound-'+n))));
const lessons=Object.values(G.ROOMS).filter(r=>!r.group&&r.items).sort((a,b)=>a.id.replace('en-n-','0').localeCompare(b.id.replace('en-n-','0')));
for(const r of lessons){
  add(r.intro?.[0],r.id);
  for(const g of r.grams||[r.gram])for(const e of g?.ex||[])add(e[0],r.id);
  for(const i of r.items){add(i.en,r.id,i.ipa);add(i.ex,r.id)}
  add(r.outro,r.id);
}
const rows=[...found.values()];
fs.mkdirSync('scratch',{recursive:true});
fs.writeFileSync('scratch/en203.json',JSON.stringify({rows,pairs}));
console.log(lessons.length,rows.length,rows.filter(r=>r.voice==='am_michael').length,rows.filter(r=>!r.voice).length);
console.log(rows.filter(r=>r.ipa.length>1).slice(0,8).map(r=>[r.text,r.ipa]));
if(process.argv.includes('--pack')){
  const dir='game/sfx/english',ready={};
  fs.mkdirSync(dir,{recursive:true});
  for(const {key} of rows){
    const src='scratch/en-pack/'+key+'.mp3',dst=dir+'/'+key+'.mp3';
    if(fs.existsSync(src)){fs.copyFileSync(src,dst+'.tmp');fs.renameSync(dst+'.tmp',dst)}
    if(fs.existsSync(dst))ready[key]=1;
  }
  fs.writeFileSync(dir+'/index.json.tmp',JSON.stringify({ready})+'\n');
  fs.renameSync(dir+'/index.json.tmp',dir+'/index.json');
  console.log(Object.keys(ready).length);
}
