import { AttributeHandler } from './AttributeHandler.js';

/** Narrow write-side view handed to a plugin; it cannot read or replace registrations. */
export interface AttributePluginContext {
  registerAttributeHandler(handler: AttributeHandler): void;
}
