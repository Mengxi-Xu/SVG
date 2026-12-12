import { ShapePluginContext } from '../../model/ShapePluginContext.js';
import { Circle } from '../../model/Circle.js';
import { Ellipse } from '../../model/Ellipse.js';
import { Group } from '../../model/Group.js';
import { Line } from '../../model/Line.js';
import { Numbers } from '../../model/Numbers.js';
import { Rect } from '../../model/Rect.js';
import { Shape } from '../../model/Shape.js';
import { Text } from '../../model/Text.js';

import { ShapeProvider } from '../../model/ShapeProvider.js';
import { BuiltinShapeProvider } from './BuiltinShapeProvider.js';

export class BuiltinShapes {
  activate(context: ShapePluginContext): void {
    for (const provider of this.providers()) context.registerShape(provider);
  }

  private readonly constructors = new Map<string, (id: string, args?: readonly string[]) => Shape>([
    ['rect', (id, args = ['0', '0', '0', '0']) => {
      this.arity(args, 4, 5);
      return this.paint(new Rect(id, this.number(args, 0), this.number(args, 1),
        this.number(args, 2), this.number(args, 3)), 'fill', args[4]);
    }],
    ['circle', (id, args = ['0', '0', '0']) => {
      this.arity(args, 3, 4);
      return this.paint(new Circle(id, this.number(args, 0), this.number(args, 1),
        this.number(args, 2)), 'fill', args[3]);
    }],
    ['ellipse', (id, args = ['0', '0', '0', '0']) => {
      this.arity(args, 4, 5);
      return this.paint(new Ellipse(id, this.number(args, 0), this.number(args, 1),
        this.number(args, 2), this.number(args, 3)), 'fill', args[4]);
    }],
    ['line', (id, args = ['0', '0', '0', '0']) => {
      this.arity(args, 4, 5);
      return this.paint(new Line(id, this.number(args, 0), this.number(args, 1),
        this.number(args, 2), this.number(args, 3)), 'stroke', args[4]);
    }],
    ['text', (id, args = ['0', '0', '']) => {
      this.arity(args, 3, 3);
      return new Text(id, this.number(args, 0), this.number(args, 1), args[2]!);
    }],
    ['g', (id, args = []) => { this.arity(args, 0, 0); return new Group(id); }],
  ]);

  providers(): readonly ShapeProvider[] {
    const syntax = [
      'create rect <id> <x> <y> <w> <h> [fill]',
      'create circle <id> <cx> <cy> <r> [fill]',
      'create ellipse <id> <cx> <cy> <rx> <ry> [fill]',
      'create line <id> <x1> <y1> <x2> <y2> [stroke]',
      'create text <id> <x> <y> "content"',
      'create g <id>',
    ];
    return [...this.constructors].map(([type, construct], index) => new BuiltinShapeProvider(type, syntax[index]!, construct));
  }
  private arity(args: readonly string[], minimum: number, maximum: number): void {
    if (args.length < minimum || args.length > maximum) throw new Error('invalid shape parameters');
  }

  private number(args: readonly string[], index: number): number { return Numbers.parse(args[index]!); }

  private paint(shape: Shape, attribute: string, value: string | undefined): Shape {
    if (value !== undefined) shape.set(attribute, value);
    return shape;
  }
}

export default new BuiltinShapes();
