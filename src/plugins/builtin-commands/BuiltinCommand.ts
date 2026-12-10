import { Command } from '../../cli/Command.js';
import { Arguments } from '../../cli/Arguments.js';

export class BuiltinCommand implements Command {
  constructor(readonly name: string, readonly syntax: string, readonly requiresDocument: boolean,
    private readonly run: (args: Arguments) => string) {}
  execute(args: Arguments): string { return this.run(args); }
}
