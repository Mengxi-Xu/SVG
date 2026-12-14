import { Shape } from '../model/Shape.js';

/** Per-shape state handed to a handler. `attributes` is a frozen copy; the shape is never exposed. */
export interface AttributeTarget {
  readonly id: string;
  readonly attributes: Readonly<Record<string, string>>;
  readonly children: readonly Shape[];
  /** Frozen attributes of a descendant, or undefined when the id is not in this document. */
  attributesOf(id: string): Readonly<Record<string, string>> | undefined;
  /** Write into the document draft; `id` defaults to this shape. EditCommand rolls back on throw. */
  apply(attribute: string, value: string, id?: string): void;
}
