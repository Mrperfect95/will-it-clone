const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {runInNewContext} = require('node:vm');

function setup(request) {
  class Element {
    constructor(){this.children=[];}
    replaceChildren(...nodes){this.children=nodes;}
    append(...nodes){this.children.push(...nodes);}
    setAttribute(k,v){this[k]=v;}
    focus(){}
    get firstChild(){return this.children[0];}
  }
  const files = name => fs.readFileSync(require('node:path').join(__dirname,'../docs',name),'utf8');
  const ids = Array.from(files('index.html').matchAll(/ id="([^"]+)"/g), m => m[1]);
  const els = Object.fromEntries(ids.map(id=>[id,new Element()]));
  const document = {getElementById:id=>els[id],createElement:()=>new Element()};
  runInNewContext(files('checker.js')+'\n'+files('app.js'), {
    document,location:{hostname:'example.github.io',pathname:'/will-it-clone/'},
    AbortController,fetch:request,setTimeout,clearTimeout
  });
  return els;
}

test('sample, platform filters, reset and source link', () => {
  const ui = setup();
  assert.equal(ui.issues.children.length,3);
  ui.platforms.children[1].onclick();
  assert.equal(ui.issues.children.length,1);
  ui.platforms.children[2].onclick();
  assert.equal(ui.count.textContent,'Linux findings (0)');
  ui.reset.onclick();
  assert.equal(ui.issues.children.length,3);
  assert.equal(ui.repo.href,'https://github.com/example/will-it-clone');
});

test('submit, pagination and incomplete status', async () => {
  const tree = Array.from({length:42},(_,n)=>({type:'blob',path:'con.'+n}));
  const ui = setup(async()=>({ok:true,json:async()=>({default_branch:'main',truncated:true,tree})}));
  ui.input.value='abc/test';
  await ui.form.onsubmit({preventDefault(){}});
  assert.equal(ui.name.textContent,'abc/test');
  assert.equal(ui.partial.hidden,false);
  assert.equal(ui.issues.children.length,30);
  ui.more.onclick();
  assert.equal(ui.issues.children.length,42);
  assert.equal(ui.more.hidden,true);
  assert.equal(ui.submit.disabled,false);
});

test('an invalid URL clears the earlier report', async () => {
  const ui = setup();
  ui.input.value='bad';
  await ui.form.onsubmit({preventDefault(){}});
  assert.equal(ui.report.hidden,true);
  assert.match(ui.status.textContent,/owner/);
});

test('sample cancels an in-flight request', async () => {
  const ui = setup(async()=>({ok:true,json:async()=>({default_branch:'main',truncated:false,tree:[]})}));
  ui.input.value='abc/test';
  const pending = ui.form.onsubmit({preventDefault(){}});
  ui.sample.onclick();
  await pending;
  assert.equal(ui.tag.hidden,false);
  assert.equal(ui.submit.disabled,false);
});
