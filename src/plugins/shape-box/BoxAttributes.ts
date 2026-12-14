import { AttributeTarget } from '../../application/AttributeTarget.js';
import { AttributeHandler } from '../../application/AttributeHandler.js';

const NUMBERS = ['x', 'y', 'width', 'height'] as const;

/**
 * Domain meaning of a box as a target of `set`:
 *   fill  -> the frame rect
 *   label -> the text content of the title child (quotes are optional)
 * Coordinates stay structural, so `x`/`y`/`width`/`height` are rejected with a hint to `move`
 * or `scale`; a deeper parent-first ordering is guaranteed by `order`.
 */
export class BoxAttributes implements AttributeHandler {
  readonly name = 'box-attributes';
  readonly order = 30;
  /** Claimed names include the structural ones this handler rejects with guidance. */
  readonly scope = ['fill', 'label', ...NUMBERS];

  handles(target: AttributeTarget, attribute: string): boolean {
    return BoxAttributes.isBox(target) && (this.scope as readonly string[]).includes(attribute);
  }

  apply(target: AttributeTarget, attribute: string, value: string): void {
    if (attribute === 'fill') { target.apply('fill', value, target.id + '-rect'); return; }
    if (attribute === 'label') { target.apply('text', BoxAttributes.text(value), target.id + '-label'); return; }
    throw new Error(`box ${target.id}: '${attribute}' is structural, use move/scale or edit ${target.id}-rect`);
  }

  describe(target: AttributeTarget): Readonly<Record<string, string>> {
    const values: Record<string, string> = {};
    if (!BoxAttributes.isBox(target)) return values;
    const frame = target.attributesOf(target.id + '-rect');
    const title = target.children.find(child => child.id === target.id + '-label');
    if (frame?.fill !== undefined) values.fill = frame.fill;
    if (title) values.label = JSON.stringify(title.text);
    return values;
  }

  private static isBox(target: AttributeTarget): boolean {
    return target.attributes['data-kind'] === 'box'
      && target.children.some(child => child.id === target.id + '-rect')
      && target.children.some(child => child.id === target.id + '-label');
  }

  /** The kernel has already normalized a trailing block; quotes are an opt-in convention. */
  private static text(value: string): string {
    const trimmed = value.trim();
    return trimmed.length > 1 && trimmed.startsWith('"') && trimmed.endsWith('"') ? trimmed.slice(1, -1) : value;
  }
}
