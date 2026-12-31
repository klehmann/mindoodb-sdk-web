import { MindooError, type ErrorKind } from './mindooError.ts';
export { MindooError, type ErrorKind };
/**
 * What kind of failure this is, whatever was thrown: `other` for what does not come from MindooDB.
 *
 * ```ts
 * try {
 *   await team.sync();
 * } catch (e) {
 *   if (errorKind(e) === 'network') return; // Later.
 *   throw e;
 * }
 * ```
 */
export declare function errorKind(e: unknown): ErrorKind;
