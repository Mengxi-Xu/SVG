import { ShapeProvider } from './ShapeProvider.js';

/** Shape registration stays available to a plugin that only knows this narrow view. */
export interface ShapePluginContext {
  registerShape(provider: ShapeProvider): void;
}
