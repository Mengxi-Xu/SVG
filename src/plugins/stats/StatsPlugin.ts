import { CommandPluginContext } from '../../cli/CommandPluginContext.js';
import { StatsCommand } from './StatsCommand.js';

export class StatsPlugin {
  activate(context: CommandPluginContext): void { context.registerCommand(new StatsCommand()); }
}

export default new StatsPlugin();
