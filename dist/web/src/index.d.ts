export { useRelay } from './core.ts';
import type { Attachment, Database } from '../../react-native/src/database.ts';
export * from '../../react-native/src/index.ts';
/** A file for `URL.createObjectURL`, to show a picture or play a video. */
export declare function fileAsBlob(db: Database<any>, id: string, file: Attachment): Promise<Blob>;
/**
 * Asks the browser not to delete anything when it runs out of space. Returns whether it agrees. Firefox
 * asks the person, so call it when they see why. What is on a server comes back in any case.
 */
export declare const keepData: () => Promise<boolean>;
