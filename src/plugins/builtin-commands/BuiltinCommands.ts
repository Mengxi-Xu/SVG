import { Editor } from '../../application/Editor.js';
import { DocumentView } from '../../application/DocumentView.js';
import { CreateCommand } from '../../commands/CreateCommand.js';
import { DeleteCommand } from '../../commands/DeleteCommand.js';
import { MoveCommand } from '../../commands/MoveCommand.js';
import { ScaleCommand } from '../../commands/ScaleCommand.js';
import { SetCommand } from '../../commands/SetCommand.js';
import { GroupCommand } from '../../commands/GroupCommand.js';
import { UngroupCommand } from '../../commands/UngroupCommand.js';
import { AddToCommand } from '../../commands/AddToCommand.js';
import { FrontCommand } from '../../commands/FrontCommand.js';
import { BackCommand } from '../../commands/BackCommand.js';
import { Arguments } from '../../cli/Arguments.js';
import { BuiltinCommand } from './BuiltinCommand.js';
import { CommandRegistry } from '../../cli/CommandRegistry.js';


/** Default assembly of Phase 1 commands; the dispatcher never imports these implementations. */
export class BuiltinCommands {
  static register(registry: CommandRegistry, editor: Editor): void {
    const view = new DocumentView();
    const helpSuffix = '\n\n' + [
      'create rect <id> <x> <y> <w> <h> [fill]',
      'create circle <id> <cx> <cy> <r> [fill]',
      'create ellipse <id> <cx> <cy> <rx> <ry> [fill]',
      'create line <id> <x1> <y1> <x2> <y2> [stroke]',
      'create text <id> <x> <y> "content"',
      'create g <id>',
      'All create commands accept an optional trailing in <containerId>.',
      'Lines beginning with # are comments. Use double quotes for spaces.',
      'save without a path uses the file last read. End input to exit.',
    ].join('\n');
    const register = (name: string, syntax: string, run: (args: Arguments) => string): void => {
      registry.register(new BuiltinCommand(name, syntax, !['init', 'read', 'help'].includes(name), run));
    };
    register('init', 'init [w] [h]', args => {
      args.require(0, 2);
      return editor.init(args.length ? args.number(0) : 800, args.length > 1 ? args.number(1) : 600);
    });
    register('read', 'read <file.svg>', args => editor.read(args.require(1).value(0)));
    register('save', 'save [file.svg]', args => {
      args.require(0, 1); return editor.save(args.length ? args.value(0) : undefined);
    });
    register('canvas', 'canvas [w] [h]', args => {
      args.require(0, 2);
      if (!args.length) {
        const canvas = editor.snapshot(); return `canvas ${canvas.width}x${canvas.height}`;
      }
      args.require(2); return editor.resize(args.number(0), args.number(1));
    });
    register('create', 'create <type> <id> [params...] [in <containerId>]', args => {
      args.require(2, Number.MAX_SAFE_INTEGER);
      const parentClause = args.length >= 4 && args.keyword(args.length - 2, 'in');
      const end = parentClause ? args.length - 2 : args.length;
      return editor.execute(new CreateCommand(args.value(0), args.value(1), args.values(2, end),
        parentClause ? args.value(args.length - 1) : undefined));
    });
    register('delete', 'delete <id>', args => editor.execute(new DeleteCommand(args.require(1).value(0))));
    register('move', 'move <id> <dx> <dy>', args => {
      args.require(3); return editor.execute(new MoveCommand(args.value(0), args.number(1), args.number(2)));
    });
    register('scale', 'scale <id> <factor>', args => {
      args.require(2); return editor.execute(new ScaleCommand(args.value(0), args.number(1)));
    });
    register('set', 'set <id> <attr> <value>', args => {
      args.require(3); return editor.execute(new SetCommand(args.value(0), args.value(1), args.value(2)));
    });
    register('group', 'group <newGid> <id1> <id2>...', args => {
      args.require(2, Number.MAX_SAFE_INTEGER); return editor.execute(new GroupCommand(args.value(0), args.values(1)));
    });
    register('ungroup', 'ungroup <gid>', args => editor.execute(new UngroupCommand(args.require(1).value(0))));
    register('addto', 'addto <gid> <id>', args => {
      args.require(2); return editor.execute(new AddToCommand(args.value(0), args.value(1)));
    });
    register('front', 'front <id>', args => editor.execute(new FrontCommand(args.require(1).value(0))));
    register('back', 'back <id>', args => editor.execute(new BackCommand(args.require(1).value(0))));
    register('tree', 'tree [id]', args => {
      args.require(0, 1); return view.tree(editor.snapshot(), args.length ? args.value(0) : undefined);
    });
    register('show', 'show <id>', args => {
      args.require(1); return view.show(editor.snapshot(), args.value(0));
    });
    register('undo', 'undo', args => { args.require(0); return editor.undo(); });
    register('redo', 'redo', args => { args.require(0); return editor.redo(); });
    register('help', 'help', args => { args.require(0); return registry.help() + helpSuffix; });
  }
}
