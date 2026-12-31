/* Run after generating game/data/teacher-en.js. No voice, network or browser required. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const G={},ctx=vm.createContext({G,window:{G}}),read=f=>fs.readFileSync('game/'+f,'utf8');
vm.runInContext(read('data/teacher-en.js'),ctx);
vm.runInContext(read('js/util.js').match(/G.audioKey = function[^]*?\n  };/)[0],ctx);
vm.runInContext(read('js/audio.js').match(/G.teacherParts=function[^]*?\n  };/)[0],ctx);
vm.runInContext(read('data/en_found.js'),ctx);
const cue={},sample={text:G.FOUND_SOUNDS[0].why,cue};
G.lang=()=>'en';
const parts=G.teacherParts([sample]);
assert.equal(parts.filter(p=>p.lang==='en').map(p=>p.text).join(' '),'cat book');
assert.ok(parts.every(p=>p.cue===cue));
assert.ok(parts.every(p=>p.file));
for(const row of Object.values(G.teacherEnglish)){
  assert.ok(row.length);
  for(const p of row){
    if(p.lang==='en')assert.ok(p.file,p.text);
    if(p.file)assert.ok(fs.statSync('game/'+p.file.split('?')[0]).size>500);
    if(!p.lang)assert.doesNotMatch(p.text,/(?<!\p{L})(?:to be|book|cat|not|have|is|they|would|you|will)(?!\p{L})/iu);
  }
}
const native={lang:'en',text:sample.text};
assert.equal(G.teacherParts([native])[0],native);
G.lang=()=>'zh';
assert.equal(G.teacherParts([sample])[0],sample);
console.log('Checked',Object.keys(G.teacherEnglish).length,'teacher lines');
