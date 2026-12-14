import { ShapeProvider } from '../../model/ShapeProvider.js';
import { Shape } from '../../model/Shape.js';
import { Numbers } from '../../model/Numbers.js';
import { Rect } from '../../model/Rect.js';
import { Text } from '../../model/Text.js';
import { Box } from './Box.js';

export class BoxProvider implements ShapeProvider {
  readonly type = 'box';
  readonly syntax = 'create box <id> <x> <y> <w> <h> "<title>"';
  readonly readPriority = 10;
  matches(tag: string, attributes: Readonly<Record<string,string>>): boolean {
    return tag === 'g' && attributes['data-kind'] === 'box';
  }
  create(id: string, args: readonly string[]): Box {
    if (args.length !== 5) throw new Error('invalid shape parameters');
    const [x,y,w,h] = args.slice(0,4).map(value => Numbers.parse(value));
    const frame = new Rect(id + '-rect', x!, y!, w!, h!);
    frame.set('fill', '#4a90d9');
    const title = new Text(id + '-label', Numbers.finite(x! + 20), Numbers.finite(y! + h!/2 + 5), args[4]!);
    return new Box(id, [frame, title]);
  }
  restore(id: string, attributes: Readonly<Record<string,string>>, text: string, children: readonly Shape[]): Box {
    const box = new Box(id, children);
    for (const [key,value] of Object.entries(attributes)) if (key !== 'id') box.readAttribute(key,value);
    box.readText(text);
    return box;
  }
}
