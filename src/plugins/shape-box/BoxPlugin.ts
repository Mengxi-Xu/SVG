import { ShapePluginContext } from '../../model/ShapePluginContext.js';
import { AttributePluginContext } from '../../application/AttributePluginContext.js';
import { DecoratorPluginContext } from '../../application/DecoratorPluginContext.js';
import { BoxProvider } from './BoxProvider.js';
import { BoxAttributes } from './BoxAttributes.js';
import { BoxTypeLabel } from './BoxTypeLabel.js';

/** One plugin, three extension points: the shape itself, its `set` semantics and its tree label. */
export class BoxPlugin {
  activate(context: ShapePluginContext & AttributePluginContext & DecoratorPluginContext): void {
    context.registerShape(new BoxProvider());
    context.registerAttributeHandler(new BoxAttributes());
    context.registerDecorator(new BoxTypeLabel());
  }
}
export default new BoxPlugin();
