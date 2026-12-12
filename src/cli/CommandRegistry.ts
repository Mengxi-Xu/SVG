import { Editor } from '../application/Editor.js';
import { Arguments } from './Arguments.js';
import { Command } from './Command.js';
import { Token } from './Token.js';

export class CommandRegistry {
  private readonly commands = new Map<string, Command>();
  constructor(private readonly editor: Editor) {}

  entries(): readonly Command[] { return [...this.commands.values()]; }

  register(command: Command): void {
    if (!command || typeof command.name !== 'string' || !/^[a-z][a-z0-9-]*$/.test(command.name)
      || typeof command.syntax !== 'string' || !command.syntax.trim()
      || typeof command.requiresDocument !== 'boolean' || typeof command.execute !== 'function') {
      throw new Error('invalid command registration');
    }
    if (this.commands.has(command.name)) throw new Error(`duplicate registration: commands/${command.name}`);
    this.commands.set(command.name, command);
  }

  execute(tokens: readonly Token[]): string {
    if (!tokens.length) return '';
    const name = tokens[0]!.value;
    const command = this.commands.get(name);
    if (!command) throw new Error(`unknown command: ${name}`);
    if (command.requiresDocument) this.editor.snapshot();
    return command.execute(new Arguments(tokens.slice(1), command.syntax), this.editor);
  }

  help(): string { return [...this.commands.values()].map(command => command.syntax).join('\n'); }
}
