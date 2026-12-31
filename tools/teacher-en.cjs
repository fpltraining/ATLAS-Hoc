const fs=require('fs'),vm=require('vm'),G={},context=vm.createContext({G,window:{G}});
const read=f=>fs.readFileSync('game/'+f,'utf8');
for(const [,f] of read('index.html').matchAll(/src="(data\/en_\w+\.js)"/g))vm.runInContext(read(f),context);
vm.runInContext(read('js/util.js').match(/G.audioKey = function[^]*?\n  };/)[0],context);
vm.runInContext(read('data/cert_en.js'),context);
fs.mkdirSync('scratch',{recursive:true});
const all=new Set(),add=t=>t&&all.add(t);
for(const r of Object.values(G.ROOMS)){
  add(r.intro?.[1]);
  for(const g of r.grams||[r.gram])if(g){add(g.b);add(g.d);for(const e of g.ex||[])add(e[1])}
  for(const i of r.items||[]){add(i.vi);add(i.note);add(i.exVi)}
}
for(const s of G.FOUND_SOUNDS){add(s.why);add(s.how)}
const vn=new Set('ai anh ba ban bao bay boa bu ca cam cao cay chai chay chi chia chim cho chua chung con cong cung da danh di doanh du dung duy em ga ghi gia gian giao gu hai han hay ho hoa hue huy hy im kem khai khi khoai khoan khu khung khuya kia kim kinh la lai lan lao lau len leo linh lo lon ly ma mai mang mau meo mi minh mong mua nam nay ngang ngay nghe nghi ngoan ngon nguyen nha nhanh nhau nhu ninh ong pha phi phim phong pin qua quan quang quanh quay quen quy ra rau reo ro rung ruy sa sai sang sao sau sinh su sung suy ta tai tan tay tham thang thanh thao thay theo thi thu ti tim tin tra trai trang tranh trao tri trong trung tuy ty vai vali vay ve vi vn vo vui xa xanh xao xe xem xen xin xoay xong xu'.split(' '))
const mixed={},english=new Set(),vi=new Set();
function split(text){
  const chunks=[];
  function append(lang,s){
    if(chunks.length&&chunks.at(-1).lang===lang)chunks.at(-1).text+=s;
    else chunks.push({lang,text:s});
  }
  const clean=text.replace(/(\d+)\/(\d+)/g,'$1 trên $2').replace(/Bấm 1 · Học/g,'Bấm vào mục Học').replace(/[·→]/g,', ').replace(/\//g,', ').replace(/[+=]/g,', ');
  let last=0;
  for(const m of clean.matchAll(/[ABCN]\d(?:-\d)?|[\p{L}\p{M}]+(?:['’][a-z]+)*|\d+/gu)){
    const w=m[0],a=w.toLowerCase(),pre=clean.slice(0,m.index),post=clean.slice(m.index+w.length);
    const sep=clean.slice(last,m.index);
    let en=/^[a-z'’]+$/i.test(w)&&!vn.has(a);
    if(a==='haizz'||a==='y'&&/ý $/.test(pre))en=false;
    if(a==='an'&&(/Hội $/i.test(pre)||/^ (toàn|ninh|tâm|ủi)/i.test(post)))en=false;
    if(a==='do'&&(/(lý|lí|tự) $/i.test(pre)||/^ (băng|một|đâu|…|ai|bạn|tôi|bị|có)/i.test(post)))en=false;
    if(a==='so'&&/^ (sánh|với|ưu)/i.test(post)||a==='than'&&/^ phiền/.test(post))en=false;
    if(a==='to'&&(text==='to'||/(cần|đọc|nói|rất|thật|quá) $/i.test(pre)&&!/^ be/i.test(post)))en=false;
    if(a==='no'&&(/^ rồi/.test(post)||/tôi $/i.test(pre)))en=false;
    if(a==='may'&&(/^ (mắn|mà|quá)/i.test(post)||/không $/i.test(pre)))en=false;
    if(a==='long'&&/hạ $/i.test(pre)||a==='in'&&/^ (ấn|ra|đậm)/i.test(post))en=false;
    if(['han','mai','lan','kim','minh','leo'].includes(a)&&/^[A-Z]/.test(w)&&(/(is|am|this|meet|name|friend|Hi|I'm) $/i.test(pre)||/^ (is|has|was|and|likes)/.test(post)))en=true;
    append(chunks.at(-1)?.lang|| (en?'en':'vi'),sep);
    append(en?'en':'vi',w);last=m.index+w.length;
  }
  append(chunks.at(-1)?.lang||'vi',clean.slice(last));
  return chunks.map(x=>({...x,text:x.text.replace(/^[\s,.:;"“”()–—-]+|[\s,;:"“”()–—-]+$/g,'').replace(/,\s*\.$/,'').replace(/\s*[.,]\s*,\s*/g,', ').trim()})).filter(x=>/[\p{L}\d]/u.test(x.text))
}
for(const t of all){
  let key=G.audioKey('vi',t);
  if(['de34f732','514f5d92'].includes(key))continue;
  let parts=split(t);
  if(parts.some(p=>p.lang==='en')||t.includes('·')){
    mixed[key]=parts.map(p=>{(p.lang==='en'?english:vi).add(p.text);return p.lang==='en'?{text:p.text,lang:'en'}:{text:p.text}});
  }
}
console.log(all.size,Object.keys(mixed).length,english.size,vi.size);

fs.writeFileSync('scratch/english-parts.json',JSON.stringify([...english].sort()));
const ready=JSON.parse(read('sfx/english/index.json')).ready;
let rows=[...english].map(text=>({text,key:G.audioKey('en',text)})).filter(x=>!ready[x.key]);
fs.writeFileSync('scratch/teacher178.json',JSON.stringify({rows}));
fs.writeFileSync('scratch/vi178.json',JSON.stringify([...vi].map(t=>[G.audioKey('vi',t),t])));


// Compile direct URLs so that first playback never races the async voice index.
const folder='game/sfx/teacher-en';
fs.mkdirSync(folder,{recursive:true});
let missing=new Set();
for(const parts of Object.values(mixed))for(const part of parts){
  if(part.lang!=='en'){
    const viFile='sfx/co-giao/'+G.audioKey('vi',part.text)+'.mp3';
    if(fs.existsSync('game/'+viFile))part.file=viFile+'?v=178';
    continue;
  }
  const key=G.audioKey('en',part.text);
  const rel=(ready[key]?'sfx/english/':'sfx/teacher-en/')+key+'.mp3';
  const path='game/'+rel;
  if(!ready[key]&&process.argv.includes('--publish')){
    const src=['452b9090','a194db1a'].includes(key)?'scratch/to-be178.mp3':'scratch/en178/'+key+'.mp3';
    if(fs.existsSync(src))fs.copyFileSync(src,path);
  }
  if(fs.existsSync(path))part.file=rel+'?v=178';
  else missing.add(key);
}
console.log('Missing English clips:',missing.size,[...missing].slice(0,8));
if(process.argv.includes('--publish')&&missing.size)process.exit(1);
fs.writeFileSync('game/data/teacher-en.js','window.G.teacherEnglish='+JSON.stringify(mixed)+';\n');
