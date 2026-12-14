import { Shape } from '../model/Shape.js';

/** One rendered tree line. The document root has no shape and uses the key '#'. */
export interface TreeLine {
  readonly key: string;
  readonly shape?: Shape;
  readonly parentKey?: string;
  readonly isRoot: boolean;
}
