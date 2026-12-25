const test = require('node:test');
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const path = require('node:path');
const data = require('../keyboard_profiles.json');
const {createProfileConverter, parseCustomProfiles} = require('../layout_fixer_profiles.js');

function customData() {
  const states = structuredClone(data.profiles.us.states);
  states.base = '★' + states.base.slice(1);
  return {version: 1, keys: [...data.keys], profiles: [{id: 'my-layout', states}]};
}
test('validated custom profile, immutable snapshot, and Python parity', () => {
  const custom = customData();
  const convert = createProfileConverter(data, parseCustomProfiles(JSON.stringify(custom)));
  const inputs = [
    ['`q 🌍\r\n', 'us', 'my-layout', 'off'], ['★q', 'my-layout', 'us', 'off'],
    ['`', 'us', 'my-layout', 'unknown'], ['wso-=m', 'us', 'tg', 'off']
  ];
  const py = 'import json,sys; from layout_profiles import create_profile_converter; d=json.load(sys.stdin); c=create_profile_converter(custom=d["custom"]); print(json.dumps([c(*x) for x in d["inputs"]], ensure_ascii=False))';
  const expected = JSON.parse(execFileSync(process.env.PYTHON || 'python3', ['-c', py], {
    cwd: path.join(__dirname, '..'), input: JSON.stringify({custom, inputs}), encoding: 'utf8'
  }));
  assert.deepEqual(inputs.map(args => convert(...args)), expected);
  assert.equal(expected[0].text, '★q 🌍\r\n');
  assert.equal(expected[1].text, '`q');
  assert.equal(expected[2].ambiguous, 1);
  const snapshot = createProfileConverter(data, custom);
  custom.profiles[0].states.base = 'a'.repeat(47);
  assert.equal(snapshot('`', 'us', 'my-layout', 'off').text, '★');
});
test('malformed or unsafe profile data and excessive input fail closed', () => {
  const mutations = [
    d => d.version = true, d => d.keys.reverse(), d => d.profiles[0].id = 'us',
    d => d.profiles[0].id = '__proto__', d => d.profiles[0].id = 'custom\u2028', d => d.profiles.push(structuredClone(d.profiles[0])),
    d => delete d.profiles[0].states.caps, d => d.profiles[0].states.base = 'a'.repeat(46),
    ...['\u202e', '\ud800', '\u0304', '\n'].map(ch => d => d.profiles[0].states.base = ch + 'a'.repeat(46)),
    d => d.profiles[0].extra = true,
    d => d.profiles = Array.from({length:17},(_,i)=>({id:'custom-'+i,states:d.profiles[0].states}))
  ];
  for (const change of mutations) {
    const custom = customData(); change(custom);
    assert.throws(() => createProfileConverter(data, custom), TypeError);
    assert.throws(() => parseCustomProfiles(JSON.stringify(custom)), TypeError);
  }
  for (const raw of ['{', '{}', ' '.repeat(65537)]) assert.throws(() => parseCustomProfiles(raw), TypeError);
  const reordered = structuredClone(data); reordered.keys.reverse();
  assert.throws(() => createProfileConverter(reordered), TypeError);
});
