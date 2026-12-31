const fs=require('fs'),vm=require('vm'),G={},ctx=vm.createContext({G,window:{G}}),files=fs.readdirSync('game/data').filter(x=>/^(en_|zh_(c\d|found|hsk))/.test(x));
for(let f of files)vm.runInContext(fs.readFileSync('game/data/'+f,'utf8'),ctx,{filename:f});
vm.runInContext(fs.readFileSync('game/js/util.js','utf8').match(/G.audioKey = function[^]*?\n  };/)[0],ctx);
const entries={},order=[],rs=Object.values(G.ROOMS).filter(r=>r.items&&!r.group),first=rs.filter(r=>['en-n-01','zh-py','zh-l001'].includes(r.id));
function add(t){if(!t)return;let k=G.audioKey('vi',t);if(entries[k]&&entries[k]!==t&&entries[k].trim()!==t.trim())throw Error('collision '+k);if(!entries[k])order.push(k);entries[k]=t}
function grammar(r){(r.grams||[r.gram]).filter(Boolean).forEach(g=>{add(g.b);add(g.d);for(let e of g.ex||[])add(e[1])})}
function item(i){add(i.vi);add(i.note);add(i.exVi)}
const tones=G.ROOMS["zh-py"];add(tones.intro[1]);tones.toneLines.forEach(add);
first.forEach(r=>{add(r.intro[1]);item(r.items[0])});first.forEach(grammar);
first.forEach(r=>r.items.slice(1,4).forEach(item));Object.values(G.ROOMS).forEach(r=>add(r.intro?.[1]));for(let s of G.FOUND_SOUNDS||[]){add(s.why);add(s.how)}
rs.forEach(grammar);rs.forEach(r=>r.items.forEach(item));
console.log(rs.length,'lessons,',order.length,'unique Vietnamese lines');
fs.mkdirSync('scratch',{recursive:true});
fs.writeFileSync('scratch/teacher-lines-v2.json',JSON.stringify(order.map(k=>[k,entries[k]]),null,2));
