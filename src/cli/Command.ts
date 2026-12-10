import { Editor } from '../application/Editor.js';
import { Arguments } from './Arguments.js';

/** Public CLI extension contract. Implementations own argument validation and help syntax.
 * Read-only commands use snapshot(); edits must use Editor.execute() for transactional history.
 * Throw an Error for failure; CliSession formats it and continues accepting input.
 */
export interface Command {
  readonly name: string;
  readonly syntax: string;
  readonly requiresDocument: boolean;
  execute(args: Arguments, editor: Editor): string;
}
