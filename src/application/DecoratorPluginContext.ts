import { TreeDecorator } from './TreeDecorator.js';

/** Narrow write-side view handed to a plugin; it cannot read or replace registrations. */
export interface DecoratorPluginContext {
  registerDecorator(decorator: TreeDecorator): void;
}
