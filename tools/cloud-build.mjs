import {execFileSync} from 'node:child_process';
import {mkdirSync,linkSync,copyFileSync,writeFileSync,existsSync,lstatSync} from 'node:fs';
import {dirname} from 'node:path';

const out = 'dist-connectlife';
if (existsSync(out)) throw Error('Build from a clean checkout with no dist-connectlife');
const files = execFileSync('git',['ls-files','-z','--','game','audio/en','audio/zh','data/en/course.json'],{encoding:'utf8', maxBuffer:16000000}).split('\0').filter(Boolean);
for (const required of ['game/index.html','game/sw.js','data/en/course.json','game/data/teacher-en.js']) {
  if (!files.includes(required)) throw Error('Missing ' + required);
}
function add(src,dst=src) {
  if (!lstatSync(src).isFile() || /(^|\/)\.|\.(pem|key|sql|env)$/i.test(dst)) throw Error('Check asset '+src);
  const target=out+'/'+dst;
  mkdirSync(dirname(target),{recursive:true});
  try { linkSync(src,target); } catch { copyFileSync(src,target,1); }
}
for(const file of files) add(file);
for(const name of ['create','lesson','placement','real3d','track','en_found','game']){
  const src=name==='game'?'css/game.css':(name==='en_found'?'data/':'js/')+name+'.js';
  add('game/'+src,'game/'+src.split('/')[1]);
}
writeFileSync(out+'/index.html','<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0; url=/game/?town&english"><title>Hello Worlds</title><a href="/game/?town&english">Mở Hello Worlds</a>');
console.log(files.length+8,'assets ready');
writeFileSync(out+'/release.json', JSON.stringify({commit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim()}));
