import { Shape } from './Shape.js';
import { ShapeProvider } from './ShapeProvider.js';

export class ShapeFactory {
  private readonly providers = new Map<string, ShapeProvider>();

  entries(): readonly ShapeProvider[] { return [...this.providers.values()]; }

  register(provider: ShapeProvider): void {
    if (!provider || typeof provider.type !== 'string' || !/^[a-z][a-z0-9-]*$/.test(provider.type)
      || typeof provider.syntax !== 'string' || !provider.syntax.trim()
      || !Number.isFinite(provider.readPriority) || typeof provider.matches !== 'function'
      || typeof provider.create !== 'function' || typeof provider.restore !== 'function') {
      throw new Error('invalid shape provider registration');
    }
    if (this.providers.has(provider.type)) throw new Error(`duplicate registration: shapes/${provider.type}`);
    this.providers.set(provider.type, provider);
  }

  help(): string { return [...this.providers.values()].map(provider => provider.syntax).join('\n'); }

  create(type: string, id: string, args: readonly string[]): Shape {
    const provider = this.providers.get(type);
    if (!provider) throw new Error(`unknown shape type: ${type} (is the plugin loaded?)`);
    return this.validate(provider.create(id, [...args]), id);
  }

  restore(tag: string, id: string, attributes: Readonly<Record<string, string>>, text: string,
    children: readonly Shape[] = []): Shape {
    const input = Object.freeze({...attributes});
    const matches = [...this.providers.values()].filter(provider => provider.matches(tag, input))
      .sort((a, b) => b.readPriority - a.readPriority);
    if (!matches.length) throw new Error(`unknown shape type: ${tag} (is the plugin loaded?)`);
    if (matches[1]?.readPriority === matches[0]!.readPriority) throw new Error(`ambiguous shape providers: ${tag}`);
    return this.validate(matches[0]!.restore(id, input, text, Object.freeze([...children])), id);
  }

  private validate(shape: Shape, id: string): Shape {
    if (!(shape instanceof Shape) || shape.id !== id) throw new Error('invalid shape provider result');
    const ids = new Set<string>();
    for (const node of shape.descendants()) {
      if (ids.has(node.id)) throw new Error(`id already exists: ${node.id}`);
      ids.add(node.id);
    }
    return shape;
  }
}
