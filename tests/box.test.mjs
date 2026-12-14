import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {Box} from '../dist/plugins/shape-box/Box.js';
import {BoxProvider} from '../dist/plugins/shape-box/BoxProvider.js';
import plugin from '../dist/plugins/shape-box/BoxPlugin.js';
import {DefaultShapes} from '../dist/host/DefaultShapes.js';
import {DefaultCommands} from '../dist/host/DefaultCommands.js';
import {PluginLoader} from '../dist/host/PluginLoader.js';
import {Editor} from '../dist/application/Editor.js';
import {CliSession} from '../dist/cli/CliSession.js';
import {SvgCodec} from '../dist/infrastructure/SvgCodec.js';
import {Rect} from '../dist/model/Rect.js';
import {Text} from '../dist/model/Text.js';
import {EditCommand} from '../dist/application/EditCommand.js';
import {AttributeRuntime} from '../dist/application/AttributeRuntime.js';
const project=fileURLToPath(new URL('../',import.meta.url));
async function setup(){
 const shapes=DefaultShapes.create();const codec=new SvgCodec(shapes);let source='';
 const editor=new Editor({read:()=>codec.decode(source),write:()=>{}});
 const attributes=new AttributeRuntime();const commands=DefaultCommands.create(editor,[],shapes,attributes);const errors=[];
 const loader=new PluginLoader(editor,commands,shapes,m=>errors.push(m),attributes);
 await loader.activate(plugin,{name:'box',contributes:{shapes:['box'],attributes:['box-attributes'],decorators:['box-type-label']}});
 assert.deepEqual(errors,[]);const session=new CliSession(editor,commands);session.run('init');
 return {session,editor,codec,shapes,attributes,source:s=>{source=s;}};}

test('box provider is independently activatable and creates exact template',()=>{
 let provider;plugin.activate({registerShape:p=>{provider=p;},registerAttributeHandler(){},registerDecorator(){}});assert.ok(provider instanceof BoxProvider);
 const box=provider.create('n',['120','100','160','60','开始']);assert.ok(box instanceof Box);
 assert.equal(box.type,'g');assert.equal(box.label,'box#n');assert.equal(box.attributes()['data-kind'],'box');
 assert.deepEqual(box.children().map(s=>s.id),['n-rect','n-label']);
 assert.equal(box.children()[0].attributes().fill,'#4a90d9');assert.equal(box.children()[1].attributes().x,'140');assert.equal(box.children()[1].attributes().y,'135');
 assert.equal(box.children()[1].text,'开始');
 for(const args of [[],['0','0','-1','1','x'],['NaN','0','1','1','x'],['1e309','0','1','1','x']])assert.throws(()=>provider.create('bad',args));
});

test('box creates in groups, nests and moves/scales its complete subtree with undo redo',async()=>{
 const {session:s,editor}=await setup();s.run('create g flow');assert.equal(s.run('create box n 120 100 160 60 "开始" in flow'),'box#n created in g#flow');
 s.run('create box child 0 0 20 10 "child" in n');const before=s.run('tree');
 assert.doesNotMatch(s.run('move n 10 20'),/^error:/);assert.equal(editor.snapshot().find('n-rect').attributes().x,'130');assert.equal(editor.snapshot().find('child-label').attributes().y,'30');
 s.run('undo');assert.equal(s.run('tree'),before);s.run('redo');assert.equal(editor.snapshot().find('n').attributes()['data-kind'],'box');
 assert.doesNotMatch(s.run('scale n 2'),/^error:/);assert.equal(editor.snapshot().find('n-rect').attributes().width,'320');
 s.run('delete n');assert.equal(editor.snapshot().shapes().length,1);s.run('undo');assert.ok(editor.snapshot().find('child') instanceof Box);
});

test('all derived ids are checked globally and failed creation preserves redo',async()=>{
 for(const collision of ['n','n-rect','n-label']){const {session:s}=await setup();s.run('create rect '+collision+' 0 0 1 1');s.run('move '+collision+' 10 0');s.run('undo');const before=s.run('tree');assert.match(s.run('create box n 0 0 20 10 "x"'),/^error: id already exists:/);assert.equal(s.run('tree'),before);assert.match(s.run('redo'),/redone:/);}
});

test('required parts cannot be deleted, reparented, grouped away or reordered; ungroup always refuses',async()=>{
 const {session:s}=await setup();s.run('create g flow');s.run('create g target');s.run('create box n 0 0 20 10 "x" in flow');
 for(const command of ['delete n-rect','delete n-label','addto target n-rect','group stolen n-label','front n-rect','back n-label','ungroup n']){const before=s.run('tree');assert.match(s.run(command),/^error:/,command);assert.equal(s.run('tree'),before,command);}
 assert.equal(s.run('ungroup n'),'error: cannot ungroup composite shape: n');
 s.run('create circle extra 1 1 1 in n');assert.doesNotMatch(s.run('addto target extra'),/^error:/);
});

test('ordinary groups containing boxes can be grouped and ungrouped without losing box semantics',async()=>{
 const {session:s,editor}=await setup();s.run('create g flow');s.run('create box n 0 0 20 10 "x" in flow');
 s.run('group wrapper n');assert.doesNotMatch(s.run('ungroup wrapper'),/^error:/);assert.ok(editor.snapshot().find('n') instanceof Box);
});

test('SVG roundtrip restores box and uninstalled provider falls back to ordinary group',async()=>{
 const {session:s,editor,codec}=await setup();s.run('create box n 0 0 20 10 "a & b"');s.run('create box child 0 0 1 1 "" in n');
 const xml=codec.encode(editor.snapshot());assert.match(xml,/<g id="n" data-kind="box">/);assert.doesNotMatch(xml,/<box/);
 const restored=codec.decode(xml).document;assert.ok(restored.find('n') instanceof Box);assert.ok(restored.find('child') instanceof Box);
 const fallback=new SvgCodec(DefaultShapes.create()).decode(xml).document;assert.equal(fallback.find('n') instanceof Box,false);assert.equal(fallback.find('n-label').text,'a & b');
});

test('missing/wrong parts and duplicate ids reject entire read and preserve original history',async()=>{
 const {session:s,source}=await setup();s.run('create rect keep 0 0 1 1');s.run('move keep 10 0');s.run('undo');const before=s.run('tree');
 for(const body of ['', '<circle id="n-rect"/><text id="n-label"/>','<rect id="n-rect"/><text id="n-rect"/>','<g id="wrapper"><rect id="n-rect"/><text id="n-label"/></g>']){source('<svg><g id="n" data-kind="box">'+body+'</g></svg>');assert.match(s.run('read bad.svg'),/^error:/);assert.equal(s.run('tree'),before);}
 assert.match(s.run('redo'),/redone:/);
});

test('public box methods support transactional future attribute handlers without exposing fields',async()=>{
 const {session:s,editor}=await setup();s.run('create box n 0 0 20 10 "old"');
 class Update extends EditCommand {apply(doc){const box=doc.find('n');box.setFill('red');box.setLabel('new');return 'box updated';}}
 editor.execute(new Update());assert.equal(editor.snapshot().find('n-rect').attributes().fill,'red');assert.equal(editor.snapshot().find('n-label').text,'new');
 editor.undo();assert.equal(editor.snapshot().find('n-label').text,'old');editor.redo();assert.equal(editor.snapshot().find('n-label').text,'new');
 class Fail extends EditCommand {apply(doc){doc.find('n').setLabel('partial');throw Error('fail');}}
 editor.undo();assert.throws(()=>editor.execute(new Fail()),/fail/);assert.equal(editor.snapshot().find('n-label').text,'old');editor.redo();assert.equal(editor.snapshot().find('n-label').text,'new');
});

test('code and config entrypoints agree for actual nested box session and stats',t=>{
 const cwd=mkdtempSync(join(tmpdir(),'svg-box-'));t.after(()=>rmSync(cwd,{recursive:true,force:true}));
 const input='init\ncreate box n 120 100 160 60 "开始"\ncreate box inner 0 0 10 10 "nested" in n\nmove n 10 0\nundo\nredo\nstats\nhelp\ntree\nsave sample.svg\nread sample.svg\ntree\n';
 const run=args=>spawnSync(process.execPath,[join(project,'dist/cli/Main.js'),...args],{cwd,input});
 const a=run(['--box','--stats','--dir']),b=run(['--config',join(project,'plugins.box.config.json')]);assert.equal(a.status,0,String(a.stderr));assert.equal(b.status,0,String(b.stderr));assert.deepEqual(a.stdout,b.stdout);assert.match(String(a.stdout),/rect: 2  text: 2  \(total 4, containers 2\)/);
 const disabled=run([]);assert.match(String(disabled.stdout),/unknown shape type: box/);
});
