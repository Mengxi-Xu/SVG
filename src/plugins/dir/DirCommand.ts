import { Command } from '../../cli/Command.js';
import { Arguments } from '../../cli/Arguments.js';
import { DirectoryAccess } from './DirectoryAccess.js';

export class DirCommand implements Command {
  readonly name = 'dir';
  readonly syntax = 'dir';
  readonly requiresDocument = false;
  constructor(private readonly directory: DirectoryAccess) {}
  execute(args: Arguments): string {
    args.require(0);
    const path = this.directory.currentPath();
    let entries: readonly {name: string; directory: boolean}[];
    try { entries = this.directory.list(path); }
    catch { throw new Error(`cannot read directory: ${path}`); }
    return [...entries].sort((a,b) => Number(b.directory)-Number(a.directory)
      || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
      .map(entry => `[${entry.directory ? 'DIR' : 'FILE'}]  ${entry.name}`).join('\n') || '(empty directory)';
  }
}
