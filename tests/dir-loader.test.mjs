import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {DirCommand} from '../dist/plugins/dir/DirCommand.js';
import {NodeDirectory} from '../dist/plugins/dir/NodeDirectory.js';
import {Editor} from '../dist/application/Editor.js';
import {CliSession} from '../dist/cli/CliSession.js';
import {DefaultCommands} from '../dist/host/DefaultCommands.js';
import {DefaultShapes} from '../dist/host/DefaultShapes.js';
import {PluginLoader} from '../dist/host/PluginLoader.js';
import {StatsCommand} from '../dist/plugins/stats/StatsCommand.js';
import {ModifiedStar} from '../dist/plugins/tree-star/ModifiedStar.js';
import {BoxAttributes} from '../dist/plugins/shape-box/BoxAttributes.js';
import {AttributeRuntime} from '../dist/application/AttributeRuntime.js';
const project=fileURLToPath(new URL('../',import.meta.url));
function setup(){const editor=new Editor();const shapes=DefaultShapes.create();const attributes=new AttributeRuntime();const commands=DefaultCommands.create(editor,[],shapes,attributes);const errors=[];return {editor,shapes,commands,attributes,errors,loader:new PluginLoader(editor,commands,shapes,s=>errors.push(s),attributes),session:new CliSession(editor,commands)};}
function temporary(t){const path=mkdtempSync(join(tmpdir(),'svg-dir-loader-'));t.after(()=>rmSync(path,{recursive:true,force:true}));return path;}
function fixture(root,name,source,contributes={}){const dir=join(root,name);mkdirSync(dir);writeFileSync(join(dir,'package.json'),JSON.stringify({name,type:'module',main:'index.js',contributes}));writeFileSync(join(dir,'index.js'),source);return './'+name;}
function config(root,plugins){const file=join(root,'plugins.json');writeFileSync(file,JSON.stringify({plugins}));return file;}

test('dir fake adapter: mixed entries, hidden files, stable sorting and empty directory',()=>{
  const s=setup();let entries=[{name:'z',directory:false},{name:'.hidden',directory:false},{name:'b',directory:true},{name:'a',directory:true}];
  s.commands.register(new DirCommand({currentPath:()=>'/fixed',list:()=>entries}));
  const expected='[DIR]  a\n[DIR]  b\n[FILE]  .hidden\n[FILE]  z';
  assert.equal(s.session.run('dir'),expected);assert.equal(s.session.run('dir'),expected);
  assert.equal(s.session.run('dir extra'),'error: usage: dir');entries=[];assert.equal(s.session.run('dir'),'(empty directory)');
});

test('dir success and failure preserve document, working directory and undo/redo',()=>{
  const s=setup();let fail=false;const cwd=process.cwd();s.commands.register(new DirCommand({currentPath:()=>'/fixed',list:()=>{if(fail)throw Error();return [];}}));
  s.session.run('init');s.session.run('create rect r 0 0 1 1');s.session.run('move r 10 0');s.session.run('undo');const before=s.session.run('tree');
  assert.equal(s.session.run('dir'),'(empty directory)');fail=true;assert.equal(s.session.run('dir'),'error: cannot read directory: /fixed');
  assert.equal(s.session.run('tree'),before);assert.equal(process.cwd(),cwd);assert.match(s.session.run('redo'),/redone:/);
  s.session.run('undo');assert.equal(s.session.run('tree'),before);
});

test('real adapter lists direct children and CLI code/config assembly are byte identical',t=>{
  const dir=temporary(t);mkdirSync(join(dir,'docs'));writeFileSync(join(dir,'a.txt'),'');writeFileSync(join(dir,'.hidden'),'');writeFileSync(join(dir,'docs','nested'),'');
  const command=new DirCommand({currentPath:()=>dir,list:path=>new NodeDirectory().list(path)});
  assert.equal(command.execute({require:()=>{}}),'[DIR]  docs\n[FILE]  .hidden\n[FILE]  a.txt');
  const input='dir\ninit\ncreate rect r 0 0 1 1\nstats\nhelp\n';
  const run=args=>spawnSync(process.execPath,[join(project,'dist/cli/Main.js'),...args],{cwd:dir,input});
  const code=run(['--stats','--dir']);const configured=run(['--config',join(project,'plugins.config.json')]);
  assert.equal(code.status,0,String(code.stderr));assert.equal(configured.status,0,String(configured.stderr));assert.deepEqual(code.stdout,configured.stdout);
  assert.equal(new DirCommand({currentPath:()=>join(dir,'absent'),list:path=>new NodeDirectory().list(path)}).requiresDocument,false);
});

test('activation and manifest failure discard pending registrations; subsequent plugin still works',async()=>{
  const s=setup();await s.loader.activate({activate:ctx=>{ctx.registerCommand(new StatsCommand());throw Error('boom');}},{name:'broken',contributes:{commands:['stats']}});
  assert.match(s.errors[0],/^error: plugin failed to activate: broken \(boom\)/);assert.equal(s.session.run('stats'),'error: unknown command: stats');
  await s.loader.activate({activate:ctx=>ctx.registerCommand(new StatsCommand())},{name:'mismatch',contributes:{commands:['other']}});
  assert.match(s.errors[1],/^error: plugin manifest mismatch:/);assert.equal(s.session.run('stats'),'error: unknown command: stats');
  await s.loader.activate({activate:ctx=>ctx.registerCommand(new StatsCommand())},{name:'good',contributes:{commands:['stats']}});assert.match(s.session.run('help'),/^stats$/m);
});

test('duplicate registration rolls back the entire current plugin and preserves earlier commands',async()=>{
  const s=setup();await s.loader.activate({activate:ctx=>{ctx.registerCommand(new StatsCommand());ctx.registerCommand({name:'help',syntax:'help',requiresDocument:false,execute:()=>''});}},{name:'dup'});
  assert.equal(s.errors[0],'error: duplicate registration: commands/help');assert.equal(s.session.run('stats'),'error: unknown command: stats');assert.match(s.session.run('help'),/^init /);
});

test('configuration handles not found, no default, evaluation failures and enabled false',async t=>{
  const dir=temporary(t);const noDefault=fixture(dir,'no-default','export const value=1;');const evaluation=fixture(dir,'evaluation',"import './missing-dependency.js'; export default {};");
  const s=setup();await s.loader.config(config(dir,[{module:'./absent'},{module:noDefault},{module:evaluation},{module:'./disabled',enabled:false}]));
  assert.equal(s.errors.length,3);assert.equal(s.errors[0],'error: plugin not found: ./absent');assert.equal(s.errors[1],'error: plugin has no default export: ./no-default');assert.match(s.errors[2],/^error: plugin failed to activate: evaluation/);
});

test('configuration passes options, resolves relative to config and continues after failures',async t=>{
  const dir=temporary(t);const plugin=fixture(dir,'options',`export default {activate(ctx,options){ctx.registerCommand({name:'echo',syntax:'echo',requiresDocument:false,execute:()=>options.text});}};`,{commands:['echo']});
  const s=setup();await s.loader.config(config(dir,[{module:'./missing'},{module:plugin,options:{text:'passed'}}]));assert.equal(s.session.run('echo'),'passed');assert.equal(s.errors.length,1);
});

test('invalid config preserves default capabilities and enables no plugin',async t=>{
  const dir=temporary(t);const s=setup();const file=join(dir,'bad.json');
  for(const value of ['{',JSON.stringify({plugins:[{module:123}]}),JSON.stringify({plugins:[{module:'x',enabled:'false'}]})]){writeFileSync(file,value);await s.loader.config(file);}
  assert.deepEqual(s.errors,['error: invalid plugin config','error: invalid plugin config','error: invalid plugin config']);assert.match(s.session.run('help'),/^init /);
});

test('cross-category shape registration is rolled back together with commands',async()=>{
  const s=setup();const provider={...s.shapes.entries()[0],type:'extra',syntax:'create extra',readPriority:1,matches:()=>false,create:()=>{},restore:()=>{}};
  await s.loader.activate({activate:ctx=>{ctx.registerShape(provider);ctx.registerCommand(new StatsCommand());throw Error('stop');}},{name:'both'});
  assert.equal(s.shapes.entries().some(p=>p.type==='extra'),false);assert.equal(s.session.run('stats'),'error: unknown command: stats');
});

test('decorator and attribute registrations roll back together with shapes and commands',async()=>{
  const s=setup();
  const provider={...s.shapes.entries()[0],type:'extra',syntax:'create extra',readPriority:1,matches:()=>false,create:()=>{},restore:()=>{}};
  await s.loader.activate({activate:ctx=>{ctx.registerShape(provider);ctx.registerCommand(new StatsCommand());
    ctx.registerDecorator(new ModifiedStar());ctx.registerAttributeHandler(new BoxAttributes());throw Error('stop');}},
  {name:'four',contributes:{shapes:['extra'],commands:['stats'],decorators:['modified-star'],attributes:['box-attributes']}});
  assert.match(s.errors.at(-1),/^error: plugin failed to activate: four \(stop\)/);
  assert.equal(s.shapes.entries().some(p=>p.type==='extra'),false);
  assert.equal(s.session.run('stats'),'error: unknown command: stats');
  assert.equal(s.editor.treeDecorators.length,0);
  assert.equal(s.attributes.entries().length,0);
  assert.equal(s.session.run('init 10 10'),'canvas 10x10 created');
  assert.equal(s.session.run('tree'),'svg (10x10)');
});
