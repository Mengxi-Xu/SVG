import { DefaultShapes } from './DefaultShapes.js';
import { Editor } from '../application/Editor.js';
import { Command } from '../cli/Command.js';
import { CommandRegistry } from '../cli/CommandRegistry.js';
import { BuiltinCommands } from '../plugins/builtin-commands/BuiltinCommands.js';
import { AttributeRuntime } from '../application/AttributeRuntime.js';

/** Composition root: optional commands are instantiated by the caller, in registration order. */
export class DefaultCommands {
  static create(editor: Editor, optional: readonly Command[] = [], factory = DefaultShapes.create(),
    attributes = new AttributeRuntime()): CommandRegistry {
    const registry = new CommandRegistry(editor);
    BuiltinCommands.register(registry, editor, factory, attributes);
    for (const command of optional) registry.register(command);
    return registry;
  }
}
