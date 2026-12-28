export { useRelay } from './core.js';
export * from '../../react-native/src/index.js';
/** A file for `URL.createObjectURL`, to show a picture or play a video. */
export async function fileAsBlob(db, id, file) {
    const open = await db.openFile(id, file.id);
    try {
        const parts = [];
        // The browser may keep blobs on the disk.
        for await (const piece of open.pieces())
            parts.push(new Blob([piece]));
        return new Blob(parts, { type: file.mimeType });
    }
    finally {
        open.close();
    }
}
/**
 * Asks the browser not to delete anything when it runs out of space. Returns whether it agrees. Firefox
 * asks the person, so call it when they see why. What is on a server comes back in any case.
 */
export const keepData = async () => (await navigator.storage?.persist?.()) ?? false;
