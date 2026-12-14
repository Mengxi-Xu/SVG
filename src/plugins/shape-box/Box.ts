import { Group } from '../../model/Group.js';
import { Shape } from '../../model/Shape.js';
import { Rect } from '../../model/Rect.js';
import { Text } from '../../model/Text.js';

/** A semantic box serializes as an ordinary SVG g. Required parts remain direct children. */
export class Box extends Group {
  private readonly frame: Rect;
  private readonly title: Text;

  constructor(id: string, children: readonly Shape[]) {
    super(id);
    const frame = children.find(child => child.id === id + '-rect');
    const title = children.find(child => child.id === id + '-label');
    if (!(frame instanceof Rect) || !(title instanceof Text)) throw new Error(`invalid box: ${id} requires rect#${id}-rect and text#${id}-label`);
    this.frame = frame;
    this.title = title;
    for (const child of children) super.add(child);
  }

  override get label(): string { return 'box#' + this.id; }
  override attributes(): Readonly<Record<string,string>> { return Object.freeze({...super.attributes(), 'data-kind':'box'}); }
  override readAttribute(attribute: string, value: string): void {
    if (attribute === 'data-kind' && value === 'box') return;
    super.readAttribute(attribute, value);
  }

  /** AttributeHandler implementations can call these without exposing mutable fields. */
  setFill(value: string): void { this.frame.set('fill', value); }
  setLabel(value: string): void { this.title.set('text', value); }

  override assertCanUngroup(): void { throw new Error('cannot ungroup composite shape: ' + this.id); }
  override remove(shape: Shape): void {
    if (shape === this.frame || shape === this.title) throw new Error('cannot remove required box part: ' + shape.id);
    super.remove(shape);
  }
  override clone(): Box {
    const copy = new Box(this.id, this.children().map(child => child.clone()));
    this.copyStylesTo(copy);
    return copy;
  }
}
