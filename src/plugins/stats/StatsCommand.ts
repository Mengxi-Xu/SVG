import { Editor } from '../../application/Editor.js';
import { Arguments } from '../../cli/Arguments.js';
import { Command } from '../../cli/Command.js';
import { Group } from '../../model/Group.js';
import { Shape } from '../../model/Shape.js';

export class StatsCommand implements Command {
  readonly name = 'stats';
  readonly syntax = 'stats';
  readonly requiresDocument = true;

  execute(args: Arguments, editor: Editor): string {
    args.require(0);
    const counts = new Map<string, number>();
    let containers = 0;
    let total = 0;
    const visit = (shape: Shape): void => {
      if (shape instanceof Group) containers++;
      else { counts.set(shape.type, (counts.get(shape.type) ?? 0) + 1); total++; }
      for (const child of shape.children()) visit(child);
    };
    for (const child of editor.snapshot().children()) visit(child);
    const types = [...counts].map(([type, count]) => `${type}: ${count}`).join('  ');
    return (types ? types + '  ' : '') + `(total ${total}, containers ${containers})`;
  }
}
