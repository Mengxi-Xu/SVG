import { Shape } from '../model/Shape.js';
import { TreeOverview } from './TreeOverview.js';

export const ROOT_LINE_KEY = '#';
export function treeKey(shape: Shape): string { return shape.id; }

/**
 * Public decoration contract for the structure tree.
 * decorate() must not mutate the document: it receives an overview built from a snapshot.
 * Labels are returned without separators; the renderer joins them with one space in
 * ascending `order` (ties broken by `name`). An empty string means "no label".
 * reset() is called after init/read/save so an implementation can rebase its own state.
 */
export interface TreeDecorator {
  readonly name: string;
  readonly order: number;
  decorate(overview: TreeOverview): ReadonlyMap<string, string>;
  /** Kernel call after init/read/save, with the document state that is now on disk. */
  reset(overview: TreeOverview): void;
}
