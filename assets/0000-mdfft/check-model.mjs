// Dependency-free structural and abstract model checks, NOT a TVM test.
// Run from any directory: node assets/0000-mdfft/check-model.mjs
import { readFileSync } from 'node:fs';
const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');
function runChecks(manifest,tlb,spec){
  let passed=0; const labels=[];
  function check(name,condition){if(!condition)throw Error(name);passed++;labels.push(name);}
  function crc(s){let c=0xffffffff;for(let i=0;i<s.length;i++){c^=s.charCodeAt(i);for(let j=0;j<8;j++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;}
  check("CRC32 known vector",crc("123456789")===0xcbf43926);
  const items=manifest.messages.concat(manifest.data_tags);
  const reserved=new Set(["0x0f8a7ea5","0x7362d09c","0xd53276db","0x595f07bc","0x178d4519","0x7bdd97de","0x2c76b973","0xd1735400","0x00000000","0xffffffff"]);
  check("20 message constructors",manifest.messages.length===20);
  check("unique tags including data",new Set(items.map(x=>x.tag)).size===items.length);
  for(const x of items){check("tag "+x.name,x.tag==="0x"+(crc("MDFFT_V1:"+x.name)&0x7fffffff).toString(16).padStart(8,"0")&&!reserved.has(x.tag)&&tlb.includes(x.name+"#"+x.tag.slice(2)+" "));}
  const sizes={schema:[32+256+8+8+256+256,0],node:[256+256+1,1],configuration:[32+8,1],verification:[267,1],feedback:[256*3+64*2+1,1],assessment:[267+64+256,1],terms:[267*2+64*2+256+8+1,0],action:[8+120+64+1,1],stakeState:[8+8+267+256+64*2,0],stakeRecord:[267+64*3,2],burn:[267+64+64+120+64,0],verifyRequest:[32+64+267+256,1],verifyReply:[32+64+267+256+256,0],commit:[32+64+267,1],payout:[32+64+267+120,0]};
  for(const [k,[b,r]] of Object.entries(sizes))check("cell size "+k,b<=1023&&r<=4);
  const heads=[...spec.matchAll(/^# (.+)$/gm)].map(x=>x[1]);
  check("TEP required section order",heads.join("|")==="Summary|Motivation|Guide|Specification|Drawbacks|Rationale and alternatives|Prior art|Unresolved questions|Future possibilities");
  check("TEP unassigned template",spec.startsWith("- **TEP**: [0](https://github.com/ton-blockchain/TEPs/pull/0)"));
  check("native and standard links",spec.includes("./0074-jettons-standard.md")&&spec.includes("./0064-token-data-standard.md")&&spec.includes("mdfft.tlb"));
  // Small abstract ledger; no TVM claims. Each successful debit, credit and
  // acknowledgement can be replayed. A master decision is terminal.
  class Model{
    constructor(){this.b={alice:1000,bob:0,carol:0,vault:0};this.supply=1000;this.debits=new Map;this.stakes=new Map;this.burns=new Map;this.escrow=0;this.burned=0;}
    debit(key,owner,kind,amount,assessmentAuthor="alice"){const old=this.debits.get(key);if(old){if(old.owner!==owner||old.kind!==kind||old.amount!==amount||old.author!==assessmentAuthor)throw Error("conflict");return;}if(amount<=0||this.b[owner]<amount||owner==="vault")throw Error("bad debit");this.b[owner]-=amount;this.debits.set(key,{owner,kind,amount,author:assessmentAuthor,decision:0,source:1});}
    commit(key,valid=true){const d=this.debits.get(key);if(d.decision)return d.decision; if(!valid||(d.kind==="burn"&&d.author!==d.owner)){d.decision=3;return 3;} d.decision=2;if(d.kind==="burn"){this.supply-=d.amount;this.burned+=d.amount;this.burns.set(key,d.amount);}else this.stakes.set(key,{owner:d.owner,amount:d.amount,state:1,credited:false,released:false,paid:false});return 2;}
    result(key){const d=this.debits.get(key);if(d.source!==1||!d.decision)return;if(d.decision===3){this.b[d.owner]+=d.amount;d.source=3;}else d.source=2;}
    vaultCredit(key){const s=this.stakes.get(key);if(!s.credited){this.b.vault+=s.amount;this.escrow+=s.amount;s.credited=true;}}
    vaultAck(key){const s=this.stakes.get(key);if(!s.credited)throw Error("no credit");if(s.state===1)s.state=2;}
    resolve(key,outcome,against=false,guarantee=false,now=10,after=10,by=20,authorized=true){const s=this.stakes.get(key);if(s.state!==2||!authorized||now<after||now>by||![1,2,3].includes(outcome)||guarantee&&against)throw Error("resolution");s.recipient=outcome===3||((!against&&outcome===1)||(against&&outcome===2))?s.owner:"bob";s.outcome=outcome;s.state=3;}
    expire(key,now,by=20){const s=this.stakes.get(key);if(s.state!==2||now<=by)throw Error("expiry");s.recipient=s.owner;s.outcome=0;s.state=4;}
    withdraw(key){const s=this.stakes.get(key);if(s.state===3||s.state===4)s.state=5;else if(s.state!==5)throw Error("withdraw");}
    release(key){const s=this.stakes.get(key);if(s.state!==5&&s.state!==6)throw Error("release");if(!s.released){if(!s.credited)throw Error("unfunded");this.b.vault-=s.amount;this.escrow-=s.amount;s.released=true;}}
    credit(key){const s=this.stakes.get(key);if(!s.released)throw Error("unreleased");if(!s.paid){this.b[s.recipient]+=s.amount;s.paid=true;}}
    ack(key){const s=this.stakes.get(key);if(!s.paid)throw Error("no payout");if(s.state===5)s.state=6;}
    conserved(){let inFlight=0;for(const [k,d] of this.debits){if(d.decision===0||d.decision===3&&d.source!==3||d.decision===2&&d.kind==="stake"&&!this.stakes.get(k).credited)inFlight+=d.amount;}for(const s of this.stakes.values())if(s.released&&!s.paid)inFlight+=s.amount;return this.supply===Object.values(this.b).reduce((a,b)=>a+b,0)+inFlight&&this.escrow>=0&&this.escrow<=this.b.vault;}
  }
  function fails(f){try{f();return false;}catch{return true;}}
  const m=new Model();
  m.debit("s","alice","stake",100);m.debit("s","alice","stake",100);
  check("source replay debits once",m.b.alice===900&&m.conserved());
  check("conflicting source key rejected",fails(()=>m.debit("s","alice","stake",99)));
  m.commit("s");m.commit("s");check("one funding record after commit replay",m.stakes.size===1&&m.conserved());
  check("funding cannot be resolved",fails(()=>m.resolve("s",2)));
  m.result("s");m.result("s");m.vaultCredit("s");m.vaultCredit("s");
  check("vault funding replay credits once",m.b.vault===100&&m.escrow===100&&m.conserved());
  check("credit not yet acknowledged is funding",m.stakes.get("s").state===1);
  m.vaultAck("s");m.vaultAck("s");check("ack activates once",m.stakes.get("s").state===2);
  check("unauthorized resolution rejected",fails(()=>m.resolve("s",2,false,false,10,10,20,false)));
  check("early resolution rejected",fails(()=>m.resolve("s",2,false,false,9)));
  check("expiry boundary rejected",fails(()=>m.expire("s",20)));
  m.resolve("s",2,false,true,20);check("guarantee refuted at inclusive deadline pays beneficiary",m.stakes.get("s").recipient==="bob");
  m.withdraw("s");m.withdraw("s");m.release("s");m.release("s");
  check("release replay debits reserve once",m.b.vault===0&&m.escrow===0&&m.conserved());
  check("cannot acknowledge before payout",fails(()=>m.ack("s")));
  m.credit("s");m.credit("s");check("lost payout ack does not duplicate credit",m.b.bob===100&&m.stakes.get("s").state===5&&m.conserved());
  m.withdraw("s");m.release("s");m.credit("s");m.ack("s");m.ack("s");
  check("payout terminal, conserved, no duplicate",m.b.bob===100&&m.stakes.get("s").state===6&&m.supply===1000&&m.conserved());
  check("withdraw after terminal rejected",fails(()=>m.withdraw("s")));
  m.debit("b","alice","burn",7);check("pending burn not supply reduction",m.supply===1000&&m.conserved());
  m.commit("b");m.commit("b");m.result("b");m.result("b");
  check("burn master replay destroys once",m.supply===993&&m.burned===7&&m.burns.size===1&&m.conserved());
  m.debit("wrong","bob","burn",5);m.commit("wrong");m.commit("wrong");m.result("wrong");m.result("wrong");
  check("non-author burn refunded once",m.b.bob===100&&m.supply===993&&m.conserved());
  m.debit("bad","alice","stake",10);m.commit("bad",false);m.commit("bad",true);
  check("rejected decision immutable",m.debits.get("bad").decision===3&&m.conserved());
  m.result("bad");m.result("bad");check("rejected deposit restored exactly once",m.b.alice===893&&m.conserved());
  for(const [i,outcome,against,guarantee,expected] of [[1,1,false,false,"alice"],[2,2,false,false,"bob"],[3,1,true,false,"bob"],[4,2,true,false,"alice"],[5,3,true,false,"alice"],[6,1,false,true,"alice"],[7,3,false,true,"alice"]]){
    const a=new Model();a.debit("x","alice","stake",10);a.commit("x");a.vaultCredit("x");a.vaultAck("x");a.resolve("x",outcome,against,guarantee);check("payout matrix "+i,a.stakes.get("x").recipient===expected&&a.conserved());}
  const e=new Model();e.debit("e","alice","stake",20);e.commit("e");e.vaultCredit("e");e.vaultAck("e");e.expire("e",21);e.withdraw("e");e.release("e");e.credit("e");e.ack("e");check("timeout refund conserves supply",e.b.alice===1000&&e.supply===1000&&e.conserved());
  return {passed,labels};
}
const result = runChecks(JSON.parse(read('./opcodes.json')), read('./mdfft.tlb'), read('../../text/0000-mdfft.md'));
console.log(JSON.stringify(result, null, 2));
