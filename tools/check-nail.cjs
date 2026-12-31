const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),G={},ctx=vm.createContext({G,window:{G}});
vm.runInContext(fs.readFileSync('game/data/nail.js','utf8'),ctx);
vm.runInContext(fs.readFileSync('game/js/util.js','utf8').match(/G.audioKey = function[^]*?\n  };/)[0],ctx);
const data={en:{},zh:{}};
for(const row of G.nailTalk){assert.ok(row.length>=5);assert.equal(new Set(row.slice(2).map(x=>x[0])).size,row.length-2)}
for(const line of G.nailTalk.flatMap(row=>row.slice(1)).concat(G.nailFollow)){
  assert.equal(line.length,3);
  assert.ok(line.every(x=>x.trim()));
  for(const [i,lang] of ['en','zh'].entries()){
    const text=line[i+1],key=G.audioKey(lang,text);
    if(data[lang][key])assert.equal(data[lang][key],text);
    data[lang][key]=text;
  }
}
if(process.argv.includes('--lines'))process.stdout.write(JSON.stringify(data));
else for(const lang in data){
 const keys=Object.keys(data[lang]);
 for(const key of keys)assert.ok(fs.statSync('game/sfx/nails/'+key+'.mp3').size>1200);
 console.log(lang,G.nailTalk.length,'topics',keys.length,'clips');
}
