import boxPlugin from '../plugins/shape-box/BoxPlugin.js';
import { DefaultShapes } from '../host/DefaultShapes.js';
import { SvgCodec } from '../infrastructure/SvgCodec.js';
import { DefaultCommands } from '../host/DefaultCommands.js';
import statsPlugin from '../plugins/stats/StatsPlugin.js';
import dirPlugin from '../plugins/dir/DirPlugin.js';
import treeStarPlugin from '../plugins/tree-star/TreeStarPlugin.js';
import { PluginLoader } from '../host/PluginLoader.js';
import { AttributeRuntime } from '../application/AttributeRuntime.js';
import { createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';
import { Editor } from '../application/Editor.js';
import { FileDocumentStore } from '../infrastructure/FileDocumentStore.js';
import { CliSession } from './CliSession.js';

export class Main {
  static async run(): Promise<void> {
    const args = process.argv.slice(2);
    let box=false, stats=false, dir=false, star=false, config:string|undefined;
    while(args[0]?.startsWith('--')) {
      const option=args.shift();
      if(option==='--box')box=true;
      else if(option==='--stats')stats=true;
      else if(option==='--dir')dir=true;
      else if(option==='--star')star=true;
      else if(option==='--config' && args[0])config=args.shift();
      else throw new Error('invalid CLI option');
    }
    if(args.length>1 || (config && (box||stats||dir||star))) throw new Error('usage: [--box] [--stats] [--dir] [--star] | --config <file> [commands.txt]');
    const file=args[0];
    const input = file ? createReadStream(file, { encoding: 'utf8' }) : process.stdin;
    const interactive = !file && Boolean(process.stdin.isTTY && process.stdout.isTTY);
    const lines = createInterface({ input, output: process.stdout, terminal: interactive, crlfDelay: Infinity });
    const factory = DefaultShapes.create();
    const editor = new Editor(new FileDocumentStore(new SvgCodec(factory)));
    // One shared runtime: `set` and the loader must see the same handler list.
    const attributes = new AttributeRuntime(message=>console.log(message));
    const registry = DefaultCommands.create(editor, [], factory, attributes);
    const loader=new PluginLoader(editor,registry,factory,message=>console.log(message),attributes);
    if(config) await loader.config(config);
    else {
      // Order is irrelevant for behaviour: decorators sort by order, handlers by order+name.
      if(star) await loader.activate(treeStarPlugin,{name:'@svgframe/plugin-tree-star',contributes:{decorators:['modified-star']}});
      if(box) await loader.activate(boxPlugin,{name:'@svgframe/plugin-shape-box',
        contributes:{shapes:['box'],attributes:['box-attributes'],decorators:['box-type-label']}});
      if(stats) await loader.activate(statsPlugin,{name:'@svgframe/plugin-stats',contributes:{commands:['stats']}});
      if(dir) await loader.activate(dirPlugin,{name:'@svgframe/plugin-dir',contributes:{commands:['dir']}});
    }
    const session = new CliSession(editor, registry);
    console.log("svg-editor 0.1 — type 'help' for commands");
    if (interactive) { lines.setPrompt('svg> '); lines.prompt(); }
    try {
      for await (const line of lines) {
        const output = session.run(line);
        if (output) console.log(output);
        if (interactive) lines.prompt();
      }
    } finally { lines.close(); }
    if (!interactive && session.hadErrors) process.exitCode = 1;
  }
}

Main.run().catch(error => {
  console.error(`error: ${String(error instanceof Error ? error.message : error).replace(/[\r\n]+/g, ' ')}`);
  process.exitCode = 1;
});
