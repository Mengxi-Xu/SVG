import { ROOT_LINE_KEY, TreeDecorator } from '../../application/TreeDecorator.js';
import { TreeOverview } from '../../application/TreeOverview.js';
import { Shape } from '../../model/Shape.js';

/**
 * Marks lines whose content changed since the last init/read/save. The baseline is instance
 * state (never a module global) and is only rebased on save boundaries, so undo/redo keep
 * showing the truth about what is on disk. Ancestors of a changed line are marked as well;
 * the document root aggregates canvas size changes and added/removed shapes.
 */
export class ModifiedStar implements TreeDecorator {
  readonly name = 'modified-star';
  readonly order = 10;
  private baseline = new Map<string, string>();
  private rebased = false;

  decorate(overview: TreeOverview): ReadonlyMap<string, string> {
    if (!this.rebased) this.reset(overview);
    const dirty = new Map<string, boolean>();
    const parents = new Map(overview.lines.map(line => [line.key, line.parentKey]));
    for (const line of overview.lines) {
      const before = this.baseline.get(line.key);
      dirty.set(line.key, before === undefined || before !== ModifiedStar.signature(line.shape));
    }
    let rootDirty = this.baseline.size !== overview.lines.length
      || !overview.lines.every(line => this.baseline.has(line.key));
    for (const [key, changed] of dirty) {
      if (!changed) continue;
      let parent = parents.get(key);
      while (parent !== undefined && parent !== ROOT_LINE_KEY) {
        dirty.set(parent, true);
        parent = parents.get(parent);
      }
      rootDirty = true;
    }
    const marks = new Map<string, string>();
    if (rootDirty) marks.set(ROOT_LINE_KEY, '*');
    for (const [key, changed] of dirty) if (changed) marks.set(key, '*');
    return marks;
  }

  reset(overview: TreeOverview): void {
    this.baseline = new Map(overview.lines.map(line => [line.key, ModifiedStar.signature(line.shape)]));
    this.rebased = true;
  }

  private static signature(shape: Shape | undefined): string {
    return shape ? JSON.stringify([shape.attributes(), shape.text]) : '';
  }
}
