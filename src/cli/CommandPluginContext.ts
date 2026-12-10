import { Command } from './Command.js';

/** Public registration capability; plugins do not depend on the dispatcher or assembly. */
export interface CommandPluginContext {
  registerCommand(command: Command): void;
}
