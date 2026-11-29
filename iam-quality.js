// Scores every generated sample/option for every job & question.
const { chromium } = require('playwright'); const fs=require('fs'),path=require('path');
const ROOT=process.argv[2];
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const p=await (await b.newContext()).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
await p.route('**/*',r=>{const u=r.request().url();if(!u.startsWith('http://app.local'))return r.abort();const rel=new URL(u).pathname;let fp=path.join(ROOT,rel);if(rel==='/'||!fs.existsSync(fp)||!fs.statSync(fp).isFile()){if(path.extname(rel))return r.fulfill({status:404,body:''});fp=path.join(ROOT,'index.html');}
return r.fulfill({path:fp,contentType:{'.js':'application/javascript','.css':'text/css','.html':'text/html'}[path.extname(fp)]||'text/plain'});});
await p.goto('http://app.local/');await p.waitForFunction(()=>typeof iamSamples==='function'&&typeof JOB_LISTINGS!=='undefined');
const r=await p.evaluate(()=>{const out={strong:[],weak:[],samples:0,opts:0,issues:[],capped:[],byKind:{}};
 JOB_LISTINGS.forEach(job=>{const plan=ipBuildPlan(job); if(!plan) return;
  const act={jobId:job.id,jobTitle:plan.title,company:plan.company,level:plan.level};
  plan.questions.forEach(q0=>{const q=ipSnapshot(q0);
   const S=iamSamples(q,act); const O=iamOptions(q,act); out.opts+=O.length;
   if(O.filter(o=>o.best).length!==1||O.length!==4) out.issues.push('opts '+q.id);
   if(new Set(O.map(o=>o.text)).size!==4) out.issues.push('dup opts '+job.id+' '+q.id);
   S.forEach(s=>{out.samples++; const ev=ipEvaluate(q,s.text,{ignorePlaceholders:true});
     (s.weak?out.weak:out.strong).push(ev.total);
     const k=q.kind+(s.weak?'-weak':''); (out.byKind[k]=out.byKind[k]||[]).push(ev.total);
     if(!s.weak && ev.total<60) out.issues.push(`low ${ev.total} ${job.id} ${q.id} "${s.label}"`);
     if(s.weak && ev.total>=60) out.issues.push(`weak-high ${ev.total} ${job.id} ${q.id}`);
     if(/undefined|null|\$\{/.test(s.text)) out.issues.push('bad text '+q.id); if(/\[[^\]]*\[/.test(s.text)) out.issues.push('nested '+job.id+' '+q.id+' '+s.label);
     if(!s.weak){ const capped=ipEvaluate(q,s.text).total; out.capped.push(capped); }
   });
   const steps=iamBuilderSteps(q,act); if(!steps.length) out.issues.push('no steps '+q.id);
  });});
 const st=a=>a.length?{min:Math.min(...a),avg:Math.round(a.reduce((x,y)=>x+y,0)/a.length),max:Math.max(...a)}:null;
 const bk={};Object.entries(out.byKind).forEach(([k,v])=>bk[k]=st(v));
 return {samples:out.samples,opts:out.opts,strong:st(out.strong),weak:st(out.weak),cappedWhenUnfilled:st(out.capped),byKind:bk,issues:out.issues.slice(0,40),nIssues:out.issues.length};});
console.log(JSON.stringify(r,null,1)); console.log('errors',errs); await b.close();})();i68
