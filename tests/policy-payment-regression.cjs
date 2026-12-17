const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const html=fs.readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
function extract(name,next){const a=html.indexOf('function '+name+'('),b=html.indexOf('function '+next+'(',a+1);assert.ok(a>=0&&b>a);return html.slice(a,b)}
const ctx=vm.createContext({});
vm.runInContext(extract('policyMeta','dayNum')+extract('actualPolicyPayments','leaseMeta')+extract('validLeaseDate','leaseMonths'),ctx);
const payment=(month,date,amount)=>({month,date,amount});
const policy=(payments)=>({total_eur:120,notes:JSON.stringify({type:'policy',payment:'monthly',from:'2026-12-01',to:'2027-02-28',monthlyAmount:40,payments})});
const sum=rows=>Math.round(rows.reduce((a,x)=>a+Number(x.total_eur),0)*100);
test('two distinct payments in the same scheduled month survive',()=>{const p=policy([payment('2026-12','2026-12-03',15),payment('2026-12','2026-12-20',25)]);assert.equal(ctx.actualPolicyPayments(JSON.parse(p.notes)).length,2)});
test('actual payments use cash date across year boundary',()=>{const p=policy([payment('2026-12','2026-12-30',15),payment('2026-12','2027-01-02',25)]);const rows=ctx.monthlyAllocations(p);assert.equal(sum(rows.filter(x=>x.notes==='payment'&&x.occurred_at.startsWith('2026'))),1500);assert.equal(sum(rows.filter(x=>x.notes==='payment'&&x.occurred_at.startsWith('2027'))),2500)});
test('unequal actual payments retain full total without duplicating planned amounts',()=>{const p=policy([payment('2026-12','2026-12-03',15),payment('2026-12','2026-12-20',25)]);const rows=ctx.monthlyAllocations(p);assert.equal(sum(rows.filter(x=>x.notes==='payment')),4000);assert.equal(sum(rows.filter(x=>x.notes==='planned')),8000);assert.equal(sum(rows),12000)});
test('invalid dates are excluded',()=>{assert.equal(ctx.actualPolicyPayments({payments:[payment('2027-02','2027-02-30',40)]}).length,0)});
