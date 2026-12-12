import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ShapeFactory } from '../dist/model/ShapeFactory.js';
import { DefaultShapes } from '../dist/host/DefaultShapes.js';
import { Rect } from '../dist/model/Rect.js';
import { Editor } from '../dist/application/Editor.js';
import { SvgCodec } from '../dist/infrastructure/SvgCodec.js';
import { DefaultCommands } from '../dist/host/DefaultCommands.js';
import { CliSession } from '../dist/cli/CliSession.js';
import builtin from '../dist/plugins/builtin-shapes/BuiltinShapes.js';

class Tile extends Rect {
  type = 'tile';
  clone() { const copy = super.clone(); Object.setPrototypeOf(copy, Tile.prototype); copy.type = 'tile'; return copy; }
}
class TileProvider {
  type = 'tile'; syntax = 'create tile <id>'; readPriority = 1;
  matches(tag) { return tag === 'tile'; }
  create(id, args) { if(args.length) throw new Error('tile takes no parameters'); return new Tile(id,1,2,3,4); }
  restore(id, attrs, text, children) {
    if(children.length || text.trim()) throw new Error('invalid tile');
    const tile = new Tile(id,0,0,0,0);
    for(const [key,value] of Object.entries(attrs)) if(key !== 'id') tile.readAttribute(key,value);
    return tile;
  }
}

test('kernel starts empty and builtin plugin independently registers six providers', () => {
  const empty = new ShapeFactory();
  assert.equal(empty.help(), '');
  assert.throws(()=>empty.create('rect','r',[]), /unknown shape type: rect/);
  const registrations=[]; builtin.activate({registerShape:p=>registrations.push(p)});
  assert.deepEqual(registrations.map(p=>p.type),['rect','circle','ellipse','line','text','g']);
  for(const p of registrations) empty.register(p);
  assert.equal(empty.create('rect','r',['0','0','1','1']).type,'rect');
});

test('new provider enables CLI creation, dynamic help, undo/redo and SVG roundtrip without kernel changes', () => {
  const factory = DefaultShapes.create(); factory.register(new TileProvider());
  const editor = new Editor();
  const cli = new CliSession(editor,DefaultCommands.create(editor,[],factory));
  assert.match(cli.run('help'),/^create tile <id>$/m);
  cli.run('init'); assert.equal(cli.run('create tile t'),'tile#t created');
  assert.match(cli.run('undo'),/undone:/); assert.equal(editor.snapshot().shapes().length,0);
  assert.match(cli.run('redo'),/redone:/);
  const codec = new SvgCodec(factory); const encoded=codec.encode(editor.snapshot());
  assert.match(encoded,/<tile /);
  assert.equal(codec.decode(encoded).document.find('t').type,'tile');
  assert.throws(()=>new SvgCodec(DefaultShapes.create()).decode(encoded),/unknown shape type: tile/);
});

test('duplicate and invalid providers are rejected and do not replace prior registration', () => {
  const factory=new ShapeFactory(); factory.register(new TileProvider());
  assert.throws(()=>factory.register(new TileProvider()),/duplicate registration: shapes\/tile/);
  assert.throws(()=>factory.register({type:'bad'}),/invalid shape provider registration/);
  assert.equal(factory.create('tile','t',[]).type,'tile');
});

test('read selection uses explicit priority and rejects equal highest matches', () => {
  const factory=DefaultShapes.create();
  class TaggedGroupProvider extends TileProvider {
    matches(tag,attrs){return tag==='g' && attrs['data-kind']==='tile';}
    restore(id){return new Tile(id,1,2,3,4);}
  }
  factory.register(new TaggedGroupProvider());
  const codec=new SvgCodec(factory);
  assert.equal(codec.decode('<svg><g id="t" data-kind="tile"/></svg>').document.find('t').type,'tile');
  const conflicting=new TaggedGroupProvider(); conflicting.type='other'; factory.register(conflicting);
  assert.throws(()=>codec.decode('<svg><g id="t" data-kind="tile"/></svg>'),/ambiguous shape providers: g/);
});

test('missing composite plugin degrades tagged g and preserves all children; duplicate ids still fail', () => {
  const codec=new SvgCodec(DefaultShapes.create());
  const source='<svg><g id="b" data-kind="box"><rect id="b-rect" width="10" height="20"/><text id="b-label">hi</text></g></svg>';
  const doc=codec.decode(source).document;
  assert.equal(doc.find('b').type,'g'); assert.equal(doc.find('b').children().length,2);
  assert.equal(doc.find('b-label').text,'hi');
  assert.throws(()=>codec.decode(source.replace('b-label','b-rect')),/id already exists/);
});

test('provider failures and invalid results preserve editor document and redo history', () => {
  const factory=DefaultShapes.create();
  class Broken extends TileProvider { create(){throw new Error('provider failed');} }
  factory.register(new Broken());
  const editor=new Editor(); const cli=new CliSession(editor,DefaultCommands.create(editor,[],factory));
  cli.run('init'); cli.run('create rect r 0 0 1 1'); cli.run('move r 10 0'); cli.run('undo');
  const before=cli.run('tree'); assert.equal(cli.run('create tile bad'),'error: provider failed');
  assert.equal(cli.run('tree'),before); assert.match(cli.run('redo'),/redone:/);
  const invalid=new TileProvider(); invalid.type='invalid'; invalid.create=()=>new Rect('wrong',0,0,1,1);
  factory.register(invalid); assert.throws(()=>factory.create('invalid','wanted',[]),/invalid shape provider result/);
});

test('read failures preserve document and redo; codec and create use the same factory', () => {
  const factory=DefaultShapes.create();factory.register(new TileProvider());const codec=new SvgCodec(factory);
  const editor=new Editor({read:()=>codec.decode('<svg><tile id="t"><g id="child"/></tile></svg>')});
  const cli=new CliSession(editor,DefaultCommands.create(editor,[],factory));
  cli.run('init');cli.run('create rect r 0 0 1 1');cli.run('move r 10 0');cli.run('undo');
  const before=cli.run('tree');assert.equal(cli.run('read bad.svg'),'error: invalid tile');
  assert.equal(cli.run('tree'),before);assert.match(cli.run('redo'),/redone:/);
});

test('shape kernel has no builtin or host dependency', () => {
  const source=readFileSync(new URL('../src/model/ShapeFactory.ts',import.meta.url),'utf8');
  assert.doesNotMatch(source,/from ['"].*(?:plugins|host|Rect|Circle|Group)/);
});
