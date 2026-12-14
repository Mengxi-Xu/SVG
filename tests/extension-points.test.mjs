import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {Editor} from '../dist/application/Editor.js';
import {AttributeRuntime} from '../dist/application/AttributeRuntime.js';
import {ModifiedStar} from '../dist/plugins/tree-star/ModifiedStar.js';
import {BoxTypeLabel} from '../dist/plugins/shape-box/BoxTypeLabel.js';
import {BoxAttributes} from '../dist/plugins/shape-box/BoxAttributes.js';
import {DefaultShapes} from '../dist/host/DefaultShapes.js';
import {DefaultCommands} from '../dist/host/DefaultCommands.js';
import {PluginLoader} from '../dist/host/PluginLoader.js';
import {CliSession} from '../dist/cli/CliSession.js';
import {SvgCodec} from '../dist/infrastructure/SvgCodec.js';
import boxPlugin from '../dist/plugins/shape-box/BoxPlugin.js';
import starPlugin from '../dist/plugins/tree-star/TreeStarPlugin.js';
const project=fileURLToPath(new URL('../',import.meta.url));
const BOX_MANIFEST={name:'box',contributes:{shapes:['box'],attributes:['box-attributes'],decorators:['box-type-label']}};

function world({store}={}){
  const shapes=DefaultShapes.create();const codec=new SvgCodec(shapes);const errors=[];
  const editor=new Editor(store??{read:()=>codec.decode('<svg/>'),write:()=>{}});
  const attributes=new AttributeRuntime(m=>errors.push(m));
  const commands=DefaultCommands.create(editor,[],shapes,attributes);
  const loader=new PluginLoader(editor,commands,shapes,m=>errors.push(m),attributes);
  return {editor,shapes,commands,attributes,loader,errors,session:new CliSession(editor,commands),codec};
}
const fileStore=(path,initial)=>{let source=initial??'';return {store:{read:()=>{if(source===null)throw new Error('no file');return{decoded:null,document:null};},write:()=>{}},set:v=>{source=v;}};};

test('without decorators the tree output equals the phase 1 reference transcript',()=>{
  const s=world();
  assert.equal(s.session.run('help').split('\n')[0],'init [w] [h]');
  s.session.run('init 400 300');s.session.run('create g flow');s.session.run('create rect r 10 20 100 50 red in flow');
  assert.equal(s.session.run('tree'),['svg (400x300)','└── g#flow','    └── rect#r x=10 y=20 w=100 h=50 fill=red'].join('\n'));
  assert.doesNotMatch(s.session.run('tree'),/\*|\(box\)/);
});

test('modified-star: new, changed, saved, unchanged, undo to saved and redo again',()=>{
  const s=world();s.editor.addDecorator(new ModifiedStar());s.session.run('init 100 100');
  assert.equal(s.session.run('tree'),'svg (100x100)');
  s.session.run('create g flow');
  assert.equal(s.session.run('tree'),'svg (100x100) *\n└── g#flow *');
  s.session.run('create rect r 0 0 10 10 in flow');
  assert.equal(s.session.run('tree'),['svg (100x100) *','└── g#flow *','    └── rect#r x=0 y=0 w=10 h=10 *'].join('\n'));
  s.session.run('save /dev/null');
  assert.doesNotMatch(s.session.run('tree'),/\*/);
  s.session.run('move r 5 0');
  assert.match(s.session.run('tree'),/rect#r x=5 y=0 w=10 h=10 \*/);
  s.session.run('undo');
  assert.doesNotMatch(s.session.run('tree'),/\*/, 'undo returns to what the file contains');
  s.session.run('redo');
  assert.match(s.session.run('tree'),/└── g#flow \*\n    └── rect#r .*\*/);
});

test('modified-star marks ancestors only and keeps instance state out of module scope',()=>{
  const first=world();const second=world();
  for(const s of [first,second]){s.editor.addDecorator(new ModifiedStar());s.session.run('init 50 50');}
  first.session.run('create g outer');first.session.run('create g inner in outer');first.session.run('create rect r 0 0 1 1 in inner');
  first.session.run('save /dev/null');
  second.session.run('save /dev/null');
  assert.doesNotMatch(second.session.run('tree'),/\*/, 'a second editor must not inherit the first baseline');
  first.session.run('create rect other 0 0 1 1');
  const lines=first.session.run('tree').split('\n');
  assert.match(lines[0],/^svg \(50x50\) \*$/);
  assert.equal(lines[1],'├── g#outer');
  assert.equal(lines[2],'│   └── g#inner');
  assert.equal(lines[4],'└── rect#other x=0 y=0 w=1 h=1 *');
});

test('decorators are ordered, independent and default to no label at all',async()=>{
  const s=world();s.session.run('init 10 10');s.session.run('create rect r 0 0 1 1');
  assert.equal(s.session.run('tree'),'svg (10x10)\n└── rect#r x=0 y=0 w=1 h=1');
  assert.equal(s.session.run('tree'),'svg (10x10)\n└── rect#r x=0 y=0 w=1 h=1');
  // A group that merely looks like a box stays unlabelled: the label comes from the marker
  // attribute in the document, which only the provider writes.
  s.session.run('create g lookalike');s.session.run('create rect lookalike-rect 0 0 1 1 in lookalike');
  s.session.run('create text lookalike-label 0 0 t in lookalike');
  assert.doesNotMatch(s.session.run('tree'),/\(box\)/);
  await s.loader.activate(boxPlugin,BOX_MANIFEST);assert.deepEqual(s.errors,[]);
  assert.deepEqual(s.editor.treeDecorators.map(d=>d.name),['box-type-label']);
  assert.equal(s.session.run('create box n 0 0 4 2 "t"'),'box#n created');
  assert.equal(s.editor.snapshot().find('n').attributes()['data-kind'],'box');
  assert.match(s.session.run('tree'),/└── g#n \(box\)/);
  assert.equal(s.session.run('tree'),s.session.run('tree'),'decorators must be pure');
  // Concatenation order is declaration order: the type annotation (order 5) precedes the star (10).
  await s.loader.activate(starPlugin,{name:'tree-star',contributes:{decorators:['modified-star']}});
  s.session.run('save /dev/null');
  s.editor.markSaved();
  assert.deepEqual([...s.editor.treeDecorators].map(d=>d.name).sort(),['box-type-label','modified-star']);
  s.session.run('set n fill red');
  assert.match(s.session.run('tree'),/└── g#n \(box\) \*/);
  s.session.run('undo');
  assert.match(s.session.run('tree'),/└── g#n \(box\)$/m);
});

test('attribute handlers drive set for boxes and stay one undo unit per command',async()=>{
  const s=world();await s.loader.activate(boxPlugin,BOX_MANIFEST);assert.deepEqual(s.errors,[]);
  s.session.run('init 300 200');s.session.run('create box n 10 10 100 50 "start"');
  assert.equal(s.session.run('set n fill red'),'box#n updated: fill="red"');
  assert.equal(s.editor.snapshot().find('n-rect').attributes().fill,'red');
  assert.equal(s.session.run('show n'),['box#n  parent=svg','  data-kind=box','  fill=red','  label="start"'].join('\n'));
  assert.equal(s.session.run('set n label "done"'),'box#n updated: label="done"');
  assert.equal(s.editor.snapshot().find('n-rect').attributes().fill,'red','undo unit must not roll back the previous command');
  assert.equal(s.session.run('undo'),'undone: box#n updated: label="done"');
  assert.equal(s.editor.snapshot().find('n-label').text,'start');
  assert.equal(s.editor.snapshot().find('n-rect').attributes().fill,'red');
  s.session.run('redo');assert.equal(s.editor.snapshot().find('n-label').text,'done');
});

test('unknown and structural attributes keep their own diagnostics',async()=>{
  const s=world();await s.loader.activate(boxPlugin,BOX_MANIFEST);
  s.session.run('init 300 200');s.session.run('create box n 10 10 100 50 "start"');s.session.run('create rect r 0 0 1 1');
  assert.equal(s.session.run('set n x 5'),"error: box n: 'x' is structural, use move/scale or edit n-rect");
  assert.equal(s.session.run('set n opacity 0.5'),'error: unknown attribute: opacity');
  assert.equal(s.session.run('set r opacity 0.5'),'error: unknown attribute: opacity');
  assert.equal(s.session.run('set r fill red'),'rect#r updated: fill="red"','default behaviour is untouched');
});

test('a throwing handler rolls the document and the history back, no fallback',async()=>{
  const s=world();
  const broken={name:'broken',order:10,scope:['fill'],handles:(t,a)=>a==='fill',
    apply:t=>{t.apply('fill','#000000');throw new Error('handler exploded');},describe:()=>({})};
  s.attributes.register(broken);
  s.session.run('init 100 100');s.session.run('create rect r 0 0 1 1');s.session.run('move r 5 0');s.session.run('undo');
  const before=s.session.run('tree');const undoBlocked=s.session.run('redo');
  assert.match(undoBlocked,/^redone:/);
  s.session.run('undo');
  assert.equal(s.session.run('set r fill blue'),'error: handler exploded');
  assert.equal(s.session.run('tree'),before,'partial writes inside the draft must not leak');
  assert.match(s.session.run('redo'),/^redone:/,'failed command must not clear the redo branch');
});

test('handler resolution: order wins, disjoint scopes share an order, overlap is rejected',()=>{
  const runtime=new AttributeRuntime();
  const calls=[];
  const make=(name,order,scope)=>({name,order,scope,handles:(t,a)=>scope.includes(a),
    apply:(t,a)=>calls.push(name),describe:()=>({})});
  runtime.register(make('inner',10,['fill']));
  runtime.register(make('outer',20,['stroke']));
  assert.equal(runtime.resolve({id:'r',attributes:{},children:[],attributesOf:()=>undefined,apply(){}},'fill').name,'inner');
  assert.equal(runtime.resolve({id:'r',attributes:{},children:[],attributesOf:()=>undefined,apply(){}},'opacity'),undefined);
  runtime.set({id:'r',attributes:{},children:[],attributesOf:()=>undefined,apply(){}},'fill','red',()=>calls.push('default'));
  assert.deepEqual(calls,['inner']);
  assert.throws(()=>runtime.register(make('clash',10,['fill'])),/^Error: ambiguous attribute handlers: inner and clash both own fill$/);
  runtime.register(make('sibling',10,['label']));
  assert.throws(()=>runtime.register(make('inner',30,['fill'])),/duplicate registration: attributes\/inner/);
  for(const bad of [null,{name:'BAD',order:1,scope:[],handles(){},apply(){},describe(){}},{name:'x',order:1,scope:[''],handles(){},apply(){},describe(){}}])
    assert.throws(()=>new AttributeRuntime().register(bad),/invalid attribute handler registration/);
});

test('loader treats decorators and attributes as first class categories with rollback',async()=>{
  const s=world();
  await s.loader.activate({activate:ctx=>{ctx.registerDecorator(new ModifiedStar());ctx.registerAttributeHandler(new BoxAttributes());}},
    {name:'partial',contributes:{decorators:['modified-star']}});
  assert.match(s.errors[0],/^error: plugin manifest mismatch: partial/);
  assert.equal(s.editor.treeDecorators.length,0);assert.equal(s.attributes.entries().length,0);
  await s.loader.activate({activate:ctx=>{ctx.registerDecorator(new ModifiedStar());ctx.registerAttributeHandler(new BoxAttributes());throw Error('boom');}},
    {name:'boom',contributes:{decorators:['modified-star'],attributes:['box-attributes']}});
  assert.match(s.errors[1],/^error: plugin failed to activate: boom \(boom\)/);
  assert.equal(s.editor.treeDecorators.length,0);assert.equal(s.attributes.entries().length,0);
  await s.loader.activate({activate:ctx=>ctx.registerDecorator(new ModifiedStar())},{name:'ok',contributes:{decorators:['modified-star']}});
  await s.loader.activate({activate:ctx=>ctx.registerDecorator(new ModifiedStar())},{name:'dup',contributes:{decorators:['modified-star']}});
  assert.equal(s.errors[2],'error: duplicate registration: decorators/modified-star');
  assert.equal(s.editor.treeDecorators.length,1,'the first registration stays, the duplicate plugin is discarded');
  await s.loader.activate({activate:ctx=>ctx.registerDecorator({name:'bad name'})},{name:'invalid',contributes:{decorators:['bad name']}});
  assert.equal(s.errors[3],'error: invalid decorator registration');
});

test('disabled plugins keep the phase 1 behaviour byte identical',async()=>{
  const s=world();const input=['init 100 100','create rect r 0 0 1 1','tree','set r fill red','set r x 1','help'].join('\n');
  const plain=input.split('\n').map(line=>s.session.run(line)).join('\n');
  await s.loader.activate(boxPlugin,{...BOX_MANIFEST,contributes:{shapes:['box']},name:'box-disabled'}).catch(()=>{});
  assert.match(s.errors.at(-1),/^error: plugin manifest mismatch/);
  assert.equal(input.split('\n').map(line=>s.session.run(line)).join('\n'),plain);
});

test('code assembly and the all-plugins config produce byte identical sessions',t=>{
  const cwd=mkdtempSync(join(tmpdir(),'svg-ext-'));t.after(()=>rmSync(cwd,{recursive:true,force:true}));
  const input=[
    'init 400 300',
    'create box n1 40 40 160 60 "开始"',
    'create box n2 240 40 160 60 "处理"',
    'group flow n1 n2',
    'tree',
    'save stage1.svg',
    'tree',
    'set n2 fill #f5a623',
    'set n2 label "处理数据"',
    'move n2 0 60',
    'tree',
    'undo',
    'undo',
    'tree',
    'stats',
    'dir',
    'help',
    '',
  ].join('\n');
  const run=args=>spawnSync(process.execPath,[join(project,'dist/cli/Main.js'),...args],{cwd,input});
  const code=run(['--star','--box','--stats','--dir']);
  const configured=run(['--config',join(project,'plugins.all.config.json')]);
  assert.equal(code.status,0,String(code.stderr));
  assert.equal(configured.status,0,String(configured.stderr));
  assert.deepEqual(code.stdout,configured.stdout);
  const out=String(code.stdout);
  assert.match(out,/g#n2 \(box\) \*/);
  assert.match(out,/rect#n2-rect x=240 y=100 w=160 h=60 fill=#f5a623/);
  assert.match(out,/text#n2-label \(260,135\) "处理数据"/);
});
