import { TreeDecorator } from '../../application/TreeDecorator.js';
import { TreeOverview } from '../../application/TreeOverview.js';

/**
 * Adds `(box)` to every line whose shape declares data-kind="box". A box restored without the
 * plugin keeps the attribute in the SVG, so the label is derived from the document, not from
 * the class the kernel happened to instantiate.
 */
export class BoxTypeLabel implements TreeDecorator {
  readonly name = 'box-type-label';
  /** Type annotations read best directly after the name, so they precede the dirty star. */
  readonly order = 5;

  decorate(overview: TreeOverview): ReadonlyMap<string, string> {
    const marks = new Map<string, string>();
    for (const line of overview.lines) {
      if (line.shape?.attributes()['data-kind'] === 'box') marks.set(line.key, '(box)');
    }
    return marks;
  }

  reset(): void {}
}
