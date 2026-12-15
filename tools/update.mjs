// Use a separate JSON delta. Only docs/data.json is ever sent to GitHub.
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
const target='repos/HahnGyuTak/stacklens/contents/docs/data.json';
const file=new URL('../docs/data.json',import.meta.url);
const [path,mode]=process.argv.slice(2);
const publish=mode==='--publish';
assert(!mode || publish || mode==='--check-remote');
assert(!publish||path,'A delta file is required.');
const api=(...args)=>JSON.parse(execFileSync('gh',['api',target,...args],{encoding:'utf8',maxBuffer:16000000}));
const remote=mode?api():null;
const base=remote?JSON.parse(Buffer.from(remote.content,'base64').toString()):JSON.parse(readFileSync(file,'utf8'));
const delta=path&&path!=='-'?JSON.parse(readFileSync(path,'utf8')):{updated:base.updated,jobs:[]};
const fields='id company title group type category first posted checked status deadline url terms required preferred work evidence skills'.split(' ');
const date=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&new Date(d).toISOString().slice(0,10)===d;
const valid=s=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<1500&&!/[\x00-\x1f]|\/Users\/|[\w.-]+@[\w.-]+\.\w+|gh[pousr]_|github_pat_|010[- ]?\d{4}[- ]?\d{4}/i.test(s);
function validate(j,updated) {
 assert.deepEqual(Object.keys(j).sort(),[...fields].sort(),j.id);
 for(const k of fields.filter(x=>!['skills','posted','deadline'].includes(x))) assert(valid(j[k]),j.id+' '+k);
 assert(/^[a-z0-9_-]+$/.test(j.id)&&date(j.first)&&date(j.checked)&&j.first<=j.checked&&j.checked<=updated,j.id);
 assert(['인턴','산학장학생'].includes(j.category));
 assert(['마감','미확인','채용 시 마감','접수 확인'].includes(j.status));
 assert(j.posted===null||date(j.posted)&&j.posted<=j.first);
 assert(j.deadline===null||date(j.deadline.slice(0,10))&&/^\d{4}-\d\d-\d\d(T([01]\d|2[0-3]):[0-5]\d)?$/.test(j.deadline));
 const u=new URL(j.url);
 assert(u.protocol==='https:'&&!u.username&&!u.password&&!/token|credential|signature|password|api_key/i.test(u.search));
 assert.deepEqual(Object.keys(j.skills).sort(),['preferred','required','work']);
 for(const tags of Object.values(j.skills)) assert(Array.isArray(tags)&&tags.every(s=>valid(s)&&s.length<=50)&&new Set(tags).size===tags.length);
}
assert.deepEqual(Object.keys(delta).sort(),['jobs','updated']);
assert(date(delta.updated)&&delta.updated>=base.updated&&Array.isArray(delta.jobs));
const byId=new Map(base.jobs.map(j=>[j.id,j]));
assert(byId.size===base.jobs.length);
const changed=new Set();
for(const partial of delta.jobs){
 assert(!changed.has(partial.id),'Duplicate id in delta');
 changed.add(partial.id);
 const old=byId.get(partial.id);
 if(old) {
   assert(!Object.hasOwn(partial,'first')||partial.first===old.first,'Preserve first observation');
   assert(partial.checked>=old.checked,'Update requires checked date');
 }
 byId.set(partial.id,{...old,...partial});
}
const jobs=[...byId.values()];
for(const j of jobs)validate(j,delta.updated);
assert(new Set(jobs.map(j=>j.url)).size===jobs.length,'Duplicate URL');
const output={updated:delta.updated,jobs};
const same=JSON.stringify(output)===JSON.stringify(base);
console.log(output.updated,jobs.length+' postings',same?'unchanged':'validated');
if(publish&&!same){
 const body={message:'Update public job observations '+delta.updated,branch:'main',sha:remote.sha,content:Buffer.from(JSON.stringify(output,null,2)+'\n').toString('base64')};
 const result=JSON.parse(execFileSync('gh',['api',target,'--method','PUT','--input','-'],{input:JSON.stringify(body),encoding:'utf8',maxBuffer:16000000}));
 console.log(result.commit.html_url);
 assert.equal(api().sha,result.content.sha);
}
