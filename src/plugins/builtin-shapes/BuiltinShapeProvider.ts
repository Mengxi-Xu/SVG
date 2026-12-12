import { ShapeProvider } from '../../model/ShapeProvider.js';
import { Shape } from '../../model/Shape.js';
import { Group } from '../../model/Group.js';

export class BuiltinShapeProvider implements ShapeProvider {
  readonly readPriority = 0;
  constructor(readonly type: string, readonly syntax: string,
    private readonly construct: (id: string, args?: readonly string[]) => Shape) {}
  matches(tag: string): boolean { return tag === this.type; }
  create(id: string, args: readonly string[]): Shape { return this.construct(id, args); }
  restore(id: string, attributes: Readonly<Record<string, string>>, text: string, children: readonly Shape[]): Shape {
    const shape = this.construct(id);
    for (const [key, value] of Object.entries(attributes)) {
      // Uninstalled composite providers degrade to ordinary g, without retaining domain metadata.
      if (key !== 'id' && !(this.type === 'g' && key === 'data-kind')) shape.readAttribute(key, value);
    }
    shape.readText(text);
    if (children.length && !(shape instanceof Group)) throw new Error(`invalid SVG: <${this.type}> cannot contain shapes`);
    if (shape instanceof Group) for (const child of children) shape.add(child);
    return shape;
  }
}
