/** Of the files in the browser's private storage, and of the lock for them. */
export declare const DIRECTORY = "mindoodb";
/** Here a worker tells all tabs that it runs the core now. */
export declare const EVERYBODY = "mindoodb/1";
/** A worker has this lock while it runs the core, so that a new tab finds it even when it is busy. */
export declare const CORE = "mindoodb/1/core/";
/** A page has this one as long as it is there. */
export declare const PAGE = "mindoodb/1/page/";
/** What must not happen twice. Everything else is asked again if the tab with the core goes away. */
export declare const isWrite: (call: string) => boolean;
