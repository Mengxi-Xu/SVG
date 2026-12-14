import { DecoratorPluginContext } from '../../application/DecoratorPluginContext.js';
import { ModifiedStar } from './ModifiedStar.js';

/** Contributes only the `modified-star` tree label; knows nothing about any shape type. */
export class TreeStarPlugin {
  activate(context: DecoratorPluginContext): void { context.registerDecorator(new ModifiedStar()); }
}
export default new TreeStarPlugin();
