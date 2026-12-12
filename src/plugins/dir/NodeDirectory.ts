import { readdirSync } from 'node:fs';
import { DirectoryAccess } from './DirectoryAccess.js';

export class NodeDirectory implements DirectoryAccess {
  currentPath(): string { return process.cwd(); }
  list(path: string): readonly {name: string; directory: boolean}[] {
    return readdirSync(path, {withFileTypes:true}).map(entry => ({name:entry.name, directory:entry.isDirectory()}));
  }
}
