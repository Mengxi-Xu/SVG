import { ShapeFactory } from '../model/ShapeFactory.js';
import { BuiltinShapes } from '../plugins/builtin-shapes/BuiltinShapes.js';

/** Default capabilities are assembled outside the model kernel. */
export class DefaultShapes {
  static create(): ShapeFactory {
    const factory = new ShapeFactory();
    new BuiltinShapes().activate({ registerShape: provider => factory.register(provider) });
    return factory;
  }
}
