import { AttributeTarget } from './AttributeTarget.js';
import { AttributeHandler } from './AttributeHandler.js';

const NAME = /^[a-z][a-z0-9-]*$/;

/** Kernel-side extension point: handlers are an ordered list, shapes stay unchanged. */
export class AttributeRuntime {
  private readonly handlers = new Map<string, AttributeHandler>();

  private sorted(): AttributeHandler[] {
    return [...this.handlers.values()].sort((a, b) => a.order - b.order || (a.name < b.name ? -1 : 1));
  }

  constructor(private readonly report: (message: string) => void = () => {}) {}

  entries(): readonly AttributeHandler[] { return [...this.handlers.values()]; }

  register(handler: AttributeHandler): void {
    if (!handler || typeof handler.name !== 'string' || !NAME.test(handler.name)
      || !Number.isFinite(handler.order) || typeof handler.handles !== 'function'
      || typeof handler.apply !== 'function' || typeof handler.describe !== 'function' || !Array.isArray(handler.scope)
      || handler.scope.some(name => typeof name !== 'string' || !name.trim())) {
      throw new Error('invalid attribute handler registration');
    }
    if (this.handlers.has(handler.name)) throw new Error(`duplicate registration: attributes/${handler.name}`);
    for (const other of this.handlers.values()) {
      const shared = other.scope.filter(name => handler.scope.includes(name));
      if (other.order === handler.order && shared.length) {
        throw new Error(`ambiguous attribute handlers: ${other.name} and ${handler.name} both own ${shared[0]}`);
      }
    }
    this.handlers.set(handler.name, handler);
  }

  /** First matching handler wins; no handler means "keep the Phase 1 meaning". */
  set(target: AttributeTarget, attribute: string, value: string, fallback: () => void): void {
    const handler = this.resolve(target, attribute);
    if (handler) handler.apply(target, attribute, value);
    else fallback();
  }

  resolve(target: AttributeTarget, attribute: string): AttributeHandler | undefined {
    return this.sorted().find(handler => handler.scope.includes(attribute) && handler.handles(target, attribute));
  }

  describe(target: AttributeTarget): Record<string, string> {
    const merged: Record<string, string> = {};
    for (const handler of this.sorted()) {
      const produced = handler.describe(target);
      for (const [name, text] of Object.entries(produced ?? {})) {
        if (merged[name] !== undefined && merged[name] !== text) this.report(`warning: attribute overridden: ${target.id} ${name}`);
        merged[name] = text;
      }
    }
    return merged;
  }
}
