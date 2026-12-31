/** What a program can react to. The message of an error is for people and says more. There may be more of them later. */
export type ErrorKind = 
/** It opens nothing: neither the tenant on this device, nor the key of an administrator, nor a sheet for recovery. */
'wrongPassword'
/** No server is set, or none was named. */
 | 'noServer'
/** The server or the other device cannot be reached, or the connection broke. Trying again later may help. */
 | 'network'
/** The server was reached, but failed or gave an answer that was not expected. */
 | 'server'
/** The server wants to be left alone for a while, see `retryAfter`. */
 | 'rateLimited'
/** The rules of the tenant do not allow it. */
 | 'accessDenied'
/** The server does not let this device in: it does not know it, or not any more. Best treated like `revoked`. */
 | 'notMember'
/** An administrator took the access away, and this device knows it from the directory. */
 | 'revoked'
/** An administrator had the tenant deleted from this device, and that is done. */
 | 'wiped'
/** Deleting would lose changes that are only on this device. */
 | 'onlyHere'
/** There is no such document, or nothing in it counts. */
 | 'notFound'
/** The document was deleted. */
 | 'deleted'
/** Something it needs has not been synced to this device yet. */
 | 'notHereYet'
/** Too large for this device or for the server. */
 | 'tooLarge'
/** A newer version of the program wrote the data. */
 | 'updateNeeded'
/** A file is damaged, or encrypted with another key. */
 | 'damaged'
/** A file of this device cannot be read or written, for example because the disk is full. */
 | 'storage'
/** An invitation or a guest's link is not good any more, or the PIN is wrong, see `attemptsLeft`. */
 | 'linkRefused'
/** Coming back after the loss of all devices does not work like this. */
 | 'recoveryRefused'
/** The call is wrong, for example a query or a formula. It is for whoever writes the program. */
 | 'invalid'
/** A mistake in MindooDB. */
 | 'bug'
/** Anything else. */
 | 'other';
export interface ErrorDetails {
    /** One of `ErrorKind`. */
    kind: string;
    retryAfter?: number;
    attemptsLeft?: number;
    isLocked?: boolean;
}
/** What goes wrong in MindooDB. */
export declare class MindooError extends Error {
    constructor(message: string, about: ErrorDetails);
    readonly kind: ErrorKind;
    /** With `rateLimited`: how many seconds the server wants to be left alone, if it said so. */
    readonly retryAfter?: number;
    /** With `linkRefused` after a wrong PIN: how many more may be wrong, if the server said so. */
    readonly attemptsLeft?: number;
    /** With `linkRefused`: there were too many wrong PINs. */
    readonly isLocked?: boolean;
}
