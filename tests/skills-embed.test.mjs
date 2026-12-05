import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { snapshot } from '../scripts/skills-embed.mjs';

function fixture(t) {
 const root=mkdtempSync(join(tmpdir(),'hcd095-')); t.after(()=>rmSync(root,{recursive:true,force:true}));
 const source=join(root,'source'),destination=join(root,'skills');
 mkdirSync(join(source,'infrastructure/templates/hcd/hcd'),{recursive:true});
 mkdirSync(join(destination,'hcd'),{recursive:true});
 const git=(...args)=>execFileSync('git',['-C',source,...args],{stdio:'pipe'});
 git('init');git('config','user.email','test@example.invalid');git('config','user.name','Test');
 writeFileSync(join(source,'infrastructure/templates/hcd/hcd/SKILL.md'),'tagged\r\n');
 git('add','.');git('commit','-m','fixture');git('tag','v2.64.0');
 writeFileSync(join(source,'infrastructure/templates/hcd/hcd/SKILL.md'),'dirty');
 writeFileSync(join(destination,'hcd/SKILL.md'),'local');
 return {source,destination,tag:'v2.64.0'};
}

test('single-tag byte-exact snapshot ignores working tree',t=>{
 const opts=fixture(t),m=snapshot(opts);
 assert.equal(m.mem_version,'2.64.0');
 assert.equal(readFileSync(join(opts.destination,'hcd/SKILL.md'),'utf8'),'tagged\r\n');
 assert.equal(m.skills.hcd.source,'infrastructure/templates/hcd/hcd/SKILL.md');
 assert.throws(()=>snapshot({...opts,tag:'HEAD'}),/tag publicado/);
});
test('record-only mismatches are unknown; export missing canonical fails before writes',t=>{
 const opts=fixture(t);mkdirSync(join(opts.destination,'own'));writeFileSync(join(opts.destination,'own/SKILL.md'),'own');
 const m=snapshot({...opts,recordOnly:true});
 assert.equal(m.mem_version,'');assert.equal(m.skills.own.source,'');
 assert.equal(readFileSync(join(opts.destination,'hcd/SKILL.md'),'utf8'),'local');
 assert.throws(()=>snapshot(opts),/sin SKILL.md canónico/);
 assert.equal(readFileSync(join(opts.destination,'hcd/SKILL.md'),'utf8'),'local');
});
