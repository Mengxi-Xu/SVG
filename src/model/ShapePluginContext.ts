import { ShapeProvider } from './ShapeProvider.js';

export interface ShapePluginContext {
  registerShape(provider: ShapeProvider): void;
}
