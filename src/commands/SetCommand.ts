import { AttributeRuntime } from '../application/AttributeRuntime.js';
import { AttributeTarget } from '../application/AttributeTarget.js';
import { EditCommand } from '../application/EditCommand.js';
import { Canvas } from '../model/Canvas.js';
import { Shape } from '../model/Shape.js';

/** Template Method step; the attribute meaning itself is delegated to the handler chain. */
export class SetCommand extends EditCommand {
  constructor(private readonly id: string, private readonly attribute: string, private readonly value: string,
    private readonly attributes = new AttributeRuntime()) { super(); }

  protected override apply(document: Canvas): string {
    const shape = document.find(this.id);
    this.attributes.set(SetCommand.target(document, shape), this.attribute, this.value,
      () => shape.set(this.attribute, this.value));
    return `${shape.label} updated: ${this.attribute}=${JSON.stringify(this.value)}`;
  }

  /** Lookup view: handlers see where a shape lives but can only write through `apply`. */
  static target(document: Canvas, shape: Shape): AttributeTarget {
    const attributesOf = (id: string): Readonly<Record<string, string>> | undefined => {
      try { return Object.freeze(document.find(id).attributes()); } catch { return undefined; }
    };
    const target: AttributeTarget = {
      id: shape.id,
      attributes: Object.freeze({ ...shape.attributes() }),
      children: Object.freeze([...shape.children()]),
      attributesOf,
      apply(attribute: string, value: string, id = shape.id): void { document.find(id).set(attribute, value); },
    };
    return Object.freeze(target);
  }
}
