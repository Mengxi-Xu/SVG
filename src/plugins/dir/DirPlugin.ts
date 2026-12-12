import { CommandPluginContext } from '../../cli/CommandPluginContext.js';
import { DirCommand } from './DirCommand.js';
import { NodeDirectory } from './NodeDirectory.js';

export class DirPlugin {
  activate(context: CommandPluginContext): void { context.registerCommand(new DirCommand(new NodeDirectory())); }
}
export default new DirPlugin();
