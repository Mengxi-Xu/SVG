import { AttributeTarget } from './AttributeTarget.js';

/**
 * Attribute semantics for one shape. Handlers are consulted in ascending `order`; the first
 * one returning true from handles() applies the change, and if none does the kernel falls back
 * to Shape.set (the Phase 1 behaviour). A handler may throw to reject the change entirely.
 */
export interface AttributeHandler {
  readonly name: string;
  /** Same order is only allowed for handlers with disjoint scopes; see AttributeRuntime.register. */
  readonly order: number;
  /** Attribute names this handler implements; used to reject ambiguous registrations. */
  readonly scope: readonly string[];
  /** Pure predicate: no side effects, no document writes. */
  handles(target: AttributeTarget, attribute: string): boolean;
  /** Apply `attribute` to `target`; may throw. Must not touch the live document. */
  apply(target: AttributeTarget, attribute: string, value: string): void;
  /** Fully qualified values for `show`; keys are display names, not SVG attribute names. */
  describe(target: AttributeTarget): Readonly<Record<string, string>>;
}
