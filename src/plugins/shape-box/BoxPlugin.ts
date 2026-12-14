import { ShapePluginContext } from '../../model/ShapePluginContext.js';
import { BoxProvider } from './BoxProvider.js';

export class BoxPlugin {
  activate(context: ShapePluginContext): void { context.registerShape(new BoxProvider()); }
}
export default new BoxPlugin();
