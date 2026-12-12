import { DefaultShapes } from '../host/DefaultShapes.js';
import { SvgCodec } from '../infrastructure/SvgCodec.js';
import { DefaultCommands } from '../host/DefaultCommands.js';
import { StatsCommand } from '../plugins/stats/StatsCommand.js';
import { createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';
import { Editor } from '../application/Editor.js';
import { FileDocumentStore } from '../infrastructure/FileDocumentStore.js';
import { CliSession } from './CliSession.js';

export class Main {
  static async run(): Promise<void> {
    const args = process.argv.slice(2);
    const stats = args[0] === '--stats';
    if (stats) args.shift();
    if (args.length > 1) throw new Error('usage: npm run cli -- [--stats] [commands.txt]');
    const file = args[0];
    const input = file ? createReadStream(file, { encoding: 'utf8' }) : process.stdin;
    const interactive = !file && Boolean(process.stdin.isTTY && process.stdout.isTTY);
    const lines = createInterface({ input, output: process.stdout, terminal: interactive, crlfDelay: Infinity });
    const factory = DefaultShapes.create();
    const editor = new Editor(new FileDocumentStore(new SvgCodec(factory)));
    const registry = DefaultCommands.create(editor, stats ? [new StatsCommand()] : [], factory);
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
