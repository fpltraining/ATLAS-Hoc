// Coverage report for both course catalogs. Run from the repository root.
const fs=require('fs'),vm=require('vm'),G={},ctx=vm.createContext({G,window:{G}});
for(const file of fs.readdirSync('game/data').filter(f=>/^(en_.*|zh_(c\d+|found|hsk1|exam))\.js$/.test(f)))
  vm.runInContext(fs.readFileSync('game/data/'+file,'utf8'),ctx);
const source=fs.readFileSync('game/js/lesson.js','utf8');
vm.runInContext(fs.readFileSync('game/js/lesson-art.js','utf8'),ctx);
vm.runInContext(source.slice(source.indexOf('var lessonPictures'),source.indexOf('function picture(i)')),ctx);
for(const sheet of G.lessonSheets)if(!fs.existsSync('game/img/lesson204/'+sheet+'.webp'))throw Error(sheet);
for(const lang of ['en','zh']){
 const rooms=Object.values(G.ROOMS).filter(r=>r.lang===lang&&r.items&&!r.group);
 const used=new Set(),missing=[],clips=new Set();
 function hit(w,v){
   if(!w)return false;
   const art=G.lessonScene(w,v),n=ctx.pictureId(w);
   if(n<0&&!art)return false;
   if(n<0&&!G.lessonSheets[Math.floor(art.id/16)])throw Error(w);
   used.add(n<0?48+art.id:n);clips.add(w);return true;
 }
 for(const r of rooms){
   let count=0;
   for(const it of r.items){count+=hit(it[lang],it.vi);count+=hit(it.ex,it.exVi)}
   for(const g of r.grams||[r.gram])for(const ex of g?.ex||[])count+=hit(ex[0],ex[1]);
   if(!count)missing.push(r.id);
 }
 console.log(lang,rooms.length,clips.size,used.size,missing.length,missing.join(' '));
}
