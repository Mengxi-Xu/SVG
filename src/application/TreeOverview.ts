import { TreeLine } from './TreeLine.js';

/** Immutable view of the whole document, independent of how much of it is printed. */
export interface TreeOverview {
  readonly width: number;
  readonly height: number;
  readonly lines: readonly TreeLine[];
  readonly saved: boolean;
}
