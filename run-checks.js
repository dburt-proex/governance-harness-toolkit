#!/usr/bin/env node
'use strict';
const {spawnSync}=require('child_process');
const fs=require('fs');
const path=require('path');
function run(args){return spawnSync(process.execPath,args,{cwd:__dirname,encoding:'utf8',maxBuffer:8*1024*1024});}
const legacy=run(['run-regression.js','--json']);
const tests=fs.readdirSync(path.join(__dirname,'tests')).filter(x=>x.endsWith('.test.js')).sort().map(x=>'tests/'+x);
const modern=run(['--test','--test-reporter=tap',...tests]);
let regression;
try {
  regression = JSON.parse(legacy.stdout);
} catch {
  regression = {status: 'FAIL', errors: ['Regression runner emitted invalid JSON']};
}

const summary = regression?.summary;
const regressionPassed = legacy.status === 0 && regression?.status === 'PASS' &&
  Number.isSafeInteger(summary?.total) && summary.total > 0 &&
  summary.passed === summary.total && summary.failed === 0;

function count(name) {
  const match = (modern.stdout ?? '').match(new RegExp('^# ' + name + ' (\\d+)$', 'm'));
  return match ? Number(match[1]) : null;
}

const operability = {
  total: count('tests'),
  passed: count('pass'),
  failed: count('fail'),
  exit_code: modern.status
};
const operabilityPassed = modern.status === 0 && operability.total > 0 &&
  operability.passed === operability.total && operability.failed === 0;

const errors = [];
if (!regressionPassed) {
  errors.push('Regression suite did not produce a successful result.');
  if (legacy.error) errors.push(legacy.error.message);
  if (legacy.stderr) errors.push(legacy.stderr);
}
if (!operabilityPassed) {
  errors.push('Operability suite did not produce a successful result.');
  if (modern.error) errors.push(modern.error.message);
  if (modern.stderr) errors.push(modern.stderr);
  if (modern.stdout) errors.push(modern.stdout);
}

const status = errors.length === 0 ? 'PASS' : 'FAIL';
const result = {suite: 'ght-complete', status, regression, operability, errors};
if (process.argv.includes('--json')) {
  console.log(JSON.stringify(result));
} else {
  console.log('GHT complete checks: ' + status);
  console.log('Regression: ' + JSON.stringify(summary));
  console.log('Operability: ' + JSON.stringify(operability));
  if (status !== 'PASS') console.error(errors.join('\n'));
}
process.exitCode = status === 'PASS' ? 0 : 1;
