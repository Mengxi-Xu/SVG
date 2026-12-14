import { Canvas } from '../model/Canvas.js';
import { Shape } from '../model/Shape.js';
import { ROOT_LINE_KEY, TreeDecorator, treeKey } from './TreeDecorator.js';
import { TreeLine } from './TreeLine.js';
import { TreeOverview } from './TreeOverview.js';

/** Renders the structure tree; labels come from decorators, never from a shape-type branch. */
export class DocumentView {
  constructor(private readonly decorators: readonly TreeDecorator[] = []) {}

  tree(document: Canvas, id?: string, saved = false): string {
    const overview = this.overview(document, saved);
    const merged = mergeLabels(this.decorators, overview);
    if (id !== undefined) {
      const shape = document.find(id);
      return [this.line(shape.describe(), merged.get(treeKey(shape))),
        ...this.branches(shape.children(), '', merged)].join('\n');
    }
    return [`svg (${document.width}x${document.height})${this.suffix(merged.get(ROOT_LINE_KEY))}`,
      ...this.branches(document.children(), '', merged)].join('\n');
  }

  overview(document: Canvas, saved = false): TreeOverview { return render(document, this.decorators, saved); }

  show(document: Canvas, id: string, extra: Readonly<Record<string, string>> = {}): string {
    const shape = document.find(id);
    return [`${shape.label}  parent=${document.parentLabel(id)}`,
      ...shape.details().map(line => `  ${line}`),
      ...Object.entries(extra).map(([key, value]) => `  ${key}=${value}`)].join('\n');
  }

  private branches(shapes: readonly Shape[], prefix: string, merged: ReadonlyMap<string, string>): string[] {
    return shapes.flatMap((shape, index) => {
      const last = index === shapes.length - 1;
      return [`${prefix}${last ? '└── ' : '├── '}${this.line(shape.describe(), merged.get(treeKey(shape)))}`,
        ...this.branches(shape.children(), `${prefix}${last ? '    ' : '│   '}`, merged)];
    });
  }

  private line(text: string, label: string | undefined): string { return text + this.suffix(label); }

  private suffix(label: string | undefined): string { return label ? ` ${label}` : ''; }
}

export function render(document: Canvas, decorators: readonly TreeDecorator[], saved: boolean): TreeOverview {
  const lines: TreeLine[] = [];
  const visit = (shape: Shape, parentKey?: string): void => {
    lines.push(Object.freeze({ key: treeKey(shape), shape, parentKey, isRoot: false }));
    for (const child of shape.children()) visit(child, treeKey(shape));
  };
  for (const child of document.children()) visit(child, ROOT_LINE_KEY);
  return Object.freeze({ width: document.width, height: document.height, lines: Object.freeze(lines), saved });
}

/** Same merge rule everywhere: ascending order, then name; one space between labels. */
export function mergeLabels(decorators: readonly TreeDecorator[], overview: TreeOverview): Map<string, string> {
  const merged = new Map<string, string>();
  for (const decorator of [...decorators].sort((a, b) => a.order - b.order || (a.name < b.name ? -1 : 1))) {
    for (const [key, label] of decorator.decorate(overview)) {
      if (!label) continue;
      merged.set(key, merged.has(key) ? `${merged.get(key)} ${label}` : label);
    }
  }
  return merged;
}
