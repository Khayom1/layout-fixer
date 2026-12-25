const test = require('node:test');
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const path = require('node:path');
const data = require('../keyboard_profiles.json');
const {createProfileConverter} = require('../layout_fixer_profiles.js');
const convert = createProfileConverter(data);

test('physical Tajik keys and unknown Caps Lock preserve ambiguity', () => {
  assert.deepEqual(convert('wso-=m', 'us', 'tg', 'off'), {text: 'қҷҳғӯӣ', ambiguous: 0});
  assert.deepEqual(convert('wso-=m', 'us', 'tg'), {text: 'қҷҳ-=ӣ', ambiguous: 2});
  assert.deepEqual(convert('ғҒӯӮ', 'tg', 'us'), {text: 'ғҒӯӮ', ambiguous: 4});
  assert.deepEqual(convert('ц ы щ - = ь', 'ru', 'tg', 'off'), {text: 'қ ҷ ҳ ғ ӯ ӣ', ambiguous: 0});
  assert.throws(() => convert('x', 'tg', 'us', '__proto__'), TypeError);
  assert.throws(() => createProfileConverter({version: 1}), TypeError);
});
test('complete profile rows and raw mixed text agree with Python', () => {
  const inputs = [];
  for (const source of Object.keys(data.profiles)) {
    const text = Object.values(data.profiles[source].states).join('\r\n') + '\t🌍Ω\u0304\u00a0';
    for (const target of Object.keys(data.profiles)) {
      for (const caps of ['off', 'on', 'unknown']) inputs.push([text, source, target, caps]);
    }
  }
  const py = 'import json,sys; from layout_profiles import convert_profile; print(json.dumps([convert_profile(*x) for x in json.load(sys.stdin)], ensure_ascii=False))';
  const expected = JSON.parse(execFileSync(process.env.PYTHON || 'python3', ['-c', py], {
    cwd: path.join(__dirname, '..'), input: JSON.stringify(inputs), encoding: 'utf8'
  }));
  assert.deepEqual(inputs.map(args => convert(...args)), expected);
});
