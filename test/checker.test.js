const test = require('node:test');
const assert = require('node:assert/strict');
const {analyze, parseRepo, scan, summary, reportText} = require('../docs/checker.js');

const check = (...paths) => analyze(paths.map(path => ({type:'blob',path})));
const response = (data, status = 200) => ({ok:status===200, status, json:async()=>data});

test('URLs, slugs and HTTPS clone paths', () => {
  for (const value of ['org/repo',' https://github.com/org/repo/ ', 'github.com/org/repo.git']) {
    assert.equal(parseRepo(value),'org/repo');
  }
});

test('rejects other hosts, traversal, credentials and non-root links', () => {
  for (const value of ['https://gitlab.com/a/b','../repo','a/..','a/b/tree/main','https://github.com@evil.io/a/b','org/a?b','org/a#1','owner/']) {
    assert.throws(()=>parseRepo(value));
  }
});

test('normal filenames, legitimate near matches and Unicode', () => {
  assert.equal(check('README.md','src/auxiliary.ts','company/COM10','作業/資料','con-man').issues.length,0);
});

test('reserved directory reported once and Windows names ignore case', () => {
  const r = check('src/aux/one','src/aux/two','Nul.txt','LPT².foo','COM9');
  assert.equal(r.issues.length,4);
  assert.equal(r.issues[0].paths[0],'src/aux');
  assert.equal(summary(r,'macOS')[0],'pass');
});

test('detects forbidden characters, control characters and trailing punctuation', () => {
  assert.equal(check('a:b','a*','b.','dir /test','a\tb','c\\d').issues.length,6);
});

test('case collision shared across two platforms', () => {
  const r = check('Docs/api','docs/other');
  assert.equal(r.issues.length,1);
  assert.equal(summary(r,'Windows')[0],'error');
  assert.equal(summary(r,'macOS')[0],'error');
  assert.equal(summary(r,'Linux')[0],'pass');
});

test('normalized Unicode names on macOS', () => {
  const r = check('café','cafe\u0301');
  assert.equal(r.issues.length,1);
  assert.equal(summary(r,'macOS')[0],'error');
  assert.equal(summary(r,'Windows')[0],'pass');
});

test('path and component lengths are distinct', () => {
  const r = check('x/'.repeat(120)+'a','é'.repeat(128));
  assert.equal(summary(r,'Linux')[0],'warning');
  assert.equal(summary(r,'Windows')[0],'warning');
  assert.equal(r.issues.length,2);
});

test('directories excluded from file count, submodules and links counted', () => {
  const r = analyze([{type:'tree',path:'src'},{type:'commit',path:'src/lib'},{type:'blob',path:'alias',mode:'120000'}]);
  assert.equal(r.files,2);
  assert.equal(summary(r,'Windows')[0],'warning');
});

test('uses metadata and encoded default branch, no blob requests', async () => {
  const calls = [];
  const r = await scan('abc/test', async (url,options) => {
    calls.push(url);
    assert.equal(options.credentials,'omit');
    return response(calls.length===1 ? {default_branch:'release/1'} : {truncated:false,tree:[{type:'blob',path:'con'}]});
  });
  assert.equal(calls.length,2);
  assert.equal(calls[1],'https://api.github.com/repos/abc/test/git/trees/release%2F1?recursive=1');
  assert.equal(r.issues.length,1);
});

test('a partial tree cannot get a clean verdict', async () => {
  const r = await scan('abc/test',async()=>response({default_branch:'main',tree:[],truncated:true}));
  assert.equal(summary(r,'Linux')[0],'unknown');
  assert.match(reportText(r),/INCOMPLETE/);
});

test('fails clearly on HTTP errors', async () => {
  for (const code of [404,409,403,429,500]) {
    await assert.rejects(scan('abc/test', async()=>response({},code)), /repository|GitHub/i);
  }
});

test('invalid response shapes do not produce a clean scan', async () => {
  await assert.rejects(scan('abc/test',async()=>response({default_branch:'a',tree:[]})),/incomplete/);
  assert.throws(()=>analyze([{type:'tree'}]));
});

test('report escapes misleading newlines and directional controls', () => {
  const r = check('odd\n\u202e.txt');
  const text = reportText({...r, slug:'abc/test', branch:'main'});
  assert.match(text,/odd\\n\\u202e/);
});
