import test from 'node:test';
import assert from 'node:assert/strict';
import { Editor } from '../dist/application/Editor.js';
import { CliSession } from '../dist/cli/CliSession.js';
import { CommandRegistry } from '../dist/cli/CommandRegistry.js';
import { DefaultCommands } from '../dist/host/DefaultCommands.js';
import { StatsCommand } from '../dist/plugins/stats/StatsCommand.js';
import statsPlugin from '../dist/plugins/stats/StatsPlugin.js';
import { Canvas } from '../dist/model/Canvas.js';
import { Group } from '../dist/model/Group.js';
import { Rect } from '../dist/model/Rect.js';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

function setup(enabled = true) {
  const editor = new Editor();
  const registry = DefaultCommands.create(editor);
  if (enabled) statsPlugin.activate({ registerCommand: command => registry.register(command) });
  return { editor, registry, session: new CliSession(editor, registry) };
}

test('stats can be independently activated and disabled; help follows registration', () => {
  const disabled = setup(false).session;
  assert.equal(disabled.run('stats'), 'error: unknown command: stats');
  assert.doesNotMatch(disabled.run('help'), /^stats$/m);
  const {session} = setup();
  assert.match(session.run('help'), /^stats$/m);
  assert.equal(session.run('stats'), "error: no document. use 'init' or 'read' first");
  session.run('init');
  assert.equal(session.run('stats'), '(total 0, containers 0)');
  assert.equal(session.run('stats extra'), 'error: usage: stats');
});

test('stats traverses in depth first order, counts empty groups and excludes root', () => {
  const {session} = setup();
  for (const line of ['init', 'create g outer', 'create text t 0 0 "hello" in outer',
    'create g inner in outer', 'create circle c 1 1 1 in inner',
    'create text t2 0 0 "world"', 'create rect r 0 0 1 1', 'create g empty']) {
    assert.doesNotMatch(session.run(line), /^error:/);
  }
  assert.equal(session.run('stats'), 'text: 2  circle: 1  rect: 1  (total 4, containers 3)');
});

test('stats success and argument failure preserve document and redo history', () => {
  const {session} = setup();
  session.run('init'); session.run('create rect r 0 0 1 1');
  session.run('move r 10 0'); session.run('undo');
  const before = session.run('tree');
  session.run('stats'); session.run('stats extra');
  assert.equal(session.run('tree'), before);
  assert.match(session.run('redo'), /redone:/);
  assert.match(session.run('show r'), /x=10/);
  session.run('stats'); session.run('undo');
  assert.equal(session.run('tree'), before);
});

test('stats plugin runs with a snapshot-only test double and treats composite groups as containers', () => {
  class Composite extends Group { type = 'box'; }
  const canvas = new Canvas();
  const box = new Composite('n'); box.add(new Rect('n-rect', 0, 0, 1, 1)); canvas.add(box);
  let command;
  statsPlugin.activate({registerCommand: value => { command = value; }});
  assert.equal(command.execute({require: count => assert.equal(count, 0)}, {snapshot: () => canvas}),
    'rect: 1  (total 1, containers 1)');
});

test('dispatcher supports document-independent commands and rejects duplicates without replacing originals', () => {
  const editor = new Editor();
  const registry = new CommandRegistry(editor);
  const command = {name:'ping', syntax:'ping', requiresDocument:false, execute: args => {args.require(0); return 'pong';}};
  registry.register(command);
  assert.throws(() => registry.register({...command, execute: () => 'wrong'}), /duplicate registration: commands\/ping/);
  assert.throws(() => registry.register({name:'broken'}), /invalid command registration/);
  const session = new CliSession(editor, registry);
  assert.equal(session.run('ping'), 'pong');
  assert.equal(session.run('ping extra'), 'error: usage: ping');
  assert.equal(session.run('help'), 'error: unknown command: help');
});

test('CLI code assembly enables stats only with --stats', () => {
  const root = new URL('../', import.meta.url);
  const input = 'init\nstats\n';
  const enabled = spawnSync(process.execPath, ['dist/cli/Main.js', '--stats'], {cwd:root,input,encoding:'utf8'});
  assert.equal(enabled.status, 0, enabled.stderr);
  assert.match(enabled.stdout, /\(total 0, containers 0\)/);
  const disabled = spawnSync(process.execPath, ['dist/cli/Main.js'], {cwd:root,input,encoding:'utf8'});
  assert.equal(disabled.status, 1);
  assert.match(disabled.stdout, /error: unknown command: stats/);
});

test('dispatcher has no concrete command or plugin imports; stats depends only on public contracts', () => {
  const registry = readFileSync(new URL('../src/cli/CommandRegistry.ts',import.meta.url),'utf8');
  assert.doesNotMatch(registry, /from ['"].*(?:plugins|commands|host)\//);
  const plugin = readFileSync(new URL('../src/plugins/stats/StatsCommand.ts',import.meta.url),'utf8');
  assert.doesNotMatch(plugin, /CommandRegistry|DefaultCommands|BuiltinCommands/);
});

test('default CLI matches the captured final-tag baseline byte for byte', () => {
  const input = readFileSync(new URL('../doc/transcript/command-step1-baseline.txt', import.meta.url));
  const expected = readFileSync(new URL('../doc/transcript/command-step1-baseline.expected.txt', import.meta.url));
  const result = spawnSync(process.execPath, ['dist/cli/Main.js'], {cwd:new URL('../',import.meta.url),input});
  assert.equal(result.status, 1); // tree before init and unloaded stats deliberately exercise errors.
  assert.equal(result.stderr.length, 0);
  assert.deepEqual(result.stdout, expected);
});
