import { Canvas } from '../model/Canvas.js';
import { EditCommand } from './EditCommand.js';
import { History } from './History.js';
import { DocumentStore } from './DocumentStore.js';
import { TreeDecorator } from './TreeDecorator.js';
import { DocumentView } from './DocumentView.js';

export class Editor {
  private current?: Canvas;
  private readonly history = new History();
  private sourcePath?: string;
  private saved = false;
  private readonly decorators: TreeDecorator[] = [];
  /** Single renderer; it observes the decorator list by reference. */
  readonly view = new DocumentView(this.decorators);

  constructor(private readonly store?: DocumentStore) {}

  /** Kernel-side registration point; decorators never reach the document or the history. */
  addDecorator(decorator: TreeDecorator): void { this.decorators.push(decorator); }
  /** Read-only view used by the loader to reject duplicate decorator names. */
  get treeDecorators(): readonly TreeDecorator[] { return [...this.decorators]; }
  /** True when the document has no unsaved structural change since init/read/save. */
  get isSaved(): boolean { return this.saved; }

  init(width = 800, height = 600): string {
    const canvas = new Canvas(width, height);
    this.current = canvas;
    this.sourcePath = undefined;
    this.history.documentBoundary();
    this.markSaved();
    return `canvas ${width}x${height} created`;
  }

  /** Return an isolated view: inspection cannot mutate the live document or history. */
  snapshot(): Canvas { return this.document().clone(); }

  read(file: string): string {
    const result = this.storage().read(file);
    const next = result.document.clone();
    this.current = next;
    this.sourcePath = file;
    this.history.documentBoundary();
    this.markSaved();
    return [...result.warnings, `read ${file} (${next.shapes().length} elements)`].join('\n');
  }

  save(file?: string): string {
    const document = this.document();
    const destination = file ?? this.sourcePath;
    if (!destination) throw new Error('no source path. specify a file to save');
    this.storage().write(destination, document.clone());
    this.history.documentBoundary();
    this.markSaved();
    return `saved to ${destination} (${document.shapes().length} elements)`;
  }

  resize(width: number, height: number): string {
    const next = this.document().clone();
    next.resize(width, height);
    this.current = next;
    this.history.documentBoundary();
    this.markSaved();
    return `canvas resized to ${width}x${height}`;
  }

  execute(command: EditCommand): string {
    this.current = this.history.execute(command, this.document());
    this.saved = false;
    return command.summary;
  }

  /** Undo/redo never rebase decorators: their memory is "what is on disk", not the edit cursor. */
  undo(): string {
    this.document();
    this.current = this.history.undo();
    this.saved = false;
    return this.history.feedback;
  }

  redo(): string {
    this.document();
    this.current = this.history.redo();
    this.saved = false;
    return this.history.feedback;
  }

  private markSaved(): void {
    this.saved = true;
    const overview = this.view.overview(this.document(), true);
    for (const decorator of this.decorators) decorator.reset(overview);
  }

  private storage(): DocumentStore {
    if (!this.store) throw new Error('document storage is not configured');
    return this.store;
  }

  private document(): Canvas {
    if (!this.current) throw new Error("no document. use 'init' or 'read' first");
    return this.current;
  }
}
