const assert = require('node:assert/strict');
const test = require('node:test');
const { spawnSync } = require('node:child_process');
const { detect, convertCyrillic } = require('../layout_fixer_detection.497971c867ee0c37.js');
test('AUTO refuses exact CLI Latin aliases and preserves other prior cases', () => {
  const cases = [
    ...['привет', 'ҷон'].flatMap(s =>
      ['\u0130', '\u212A', 'I', 'i', 'K', 'k'].map(c => [s+c, null, 'mixed'])),
    ['\u0130', null, 'latin'], ['\u212A', null, 'latin'],
    ...['\u0131', '\u017F', 'é', 'Ω', '漢', '\u200b'].flatMap(c =>
      [['привет'+c, 'ruEn', 'russian'], ['ҷон'+c, 'tgEn', 'tajik']]),
    ['и\u0304', 'tgEn', 'tajik'],
    ['привет', 'ruEn', 'russian'], ['ҷон', 'tgEn', 'tajik'],
    ['123🙂', null, 'unsupported']
  ];
  const py = spawnSync(process.env.PYTHON || 'python', ['-B','-c',
    "import json,sys;from layout_fixer import detect_direction;print(json.dumps([detect_direction(s) for s in json.loads(sys.stdin.buffer.read().decode('utf-8'))]))"],
    { input: JSON.stringify(cases.map(c=>c[0])), encoding: 'utf8', timeout: 10000 });
  assert.equal(py.status, 0, py.stderr);
  const rawDirs = JSON.parse(py.stdout);
  assert.equal(rawDirs.length, cases.length);
  assert.ok(rawDirs.every(d=>d===null||d==='1'||d==='3'));
  const dirs = rawDirs.map(d=>d==='1'?'ruEn':d==='3'?'tgEn':null);
  for (const [i,[input,direction,kind]] of cases.entries()) {
    assert.deepEqual(detect(input), {direction,kind}, JSON.stringify(input));
    assert.equal(dirs[i],direction,JSON.stringify(input));
  }
  for(const c of ['\u0130','\u212A','I','i','K','k','\u0131','\u017F','é','Ω','漢','\u200b']) {
    assert.equal(convertCyrillic('а'+c,{'а':'f'}),'f'+c);
  }
});
