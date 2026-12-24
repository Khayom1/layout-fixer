const test=require('node:test');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const path=require('node:path');
const {createRanker}=require('../layout_fixer_ranker.js');
const {createProfileConverter}=require('../layout_fixer_profiles.js');
const lexicon=require('../layout_ranker_lexicon.json');
const profiles=require('../keyboard_profiles.json');
const cases=require('./layout-ranking-corpus.json');
const rank=createRanker(createProfileConverter(profiles),lexicon);
test('exact cross-runtime ranking, ambiguity and conservative corpus coverage',()=>{
  const py='import json,sys; from layout_ranker import rank_layout; print(json.dumps([rank_layout(x["input"],x["caps"]) for x in json.load(sys.stdin)],ensure_ascii=False))';
  const expected=JSON.parse(execFileSync(process.env.PYTHON||'python3',['-c',py],{cwd:path.join(__dirname,'..'),input:JSON.stringify(cases),encoding:'utf8'}));
  const actual=cases.map(x=>rank(x.input,x.caps));
  assert.deepEqual(actual,expected);
  assert.equal(actual.filter(x=>x.status==='suggestion').length,20);
  for(let i=0;i<cases.length;i++){
    if(actual[i].status==='suggestion'){
      assert.equal(actual[i].candidates[0].target,cases[i].target);
      assert.equal(actual[i].candidates[0].text,cases[i].expected);
    }
  }
});
test('protected inputs do not invoke conversion and lexicon is a private snapshot',()=>{
  const safe=createRanker(()=>{throw Error('must not convert');},lexicon);
  for(const value of ['foo.bar hello','https://example.com hello','a@b.com hello','hello 42','hello руддщ','abcd_ef','x\u202ey']){
    assert.equal(safe(value).reason,'protected_or_unsupported');
  }
  const editable=structuredClone(lexicon),snapshot=createRanker(createProfileConverter(profiles),editable);
  editable.words.us.length=0;
  assert.equal(snapshot('руддщ цщкдв','off').candidates[0].text,'hello world');
});
