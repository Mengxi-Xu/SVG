import { Shape } from './Shape.js';

/** Public extension contract. restore receives an already decoded child subtree.
 * Providers must return a fresh object, preserve its id and own child validation.
 * Higher readPriority wins; an equal highest match is rejected before restore.
 */
export interface ShapeProvider {
  readonly type: string;
  readonly syntax: string;
  readonly readPriority: number;
  matches(tag: string, attributes: Readonly<Record<string, string>>): boolean;
  create(id: string, args: readonly string[]): Shape;
  restore(id: string, attributes: Readonly<Record<string, string>>, text: string, children: readonly Shape[]): Shape;
}
