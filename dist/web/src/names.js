// What the pages and the workers of all tabs have to agree on.
/** Of the files in the browser's private storage, and of the lock for them. */
export const DIRECTORY = 'mindoodb';
/** Changes when tabs with a version before and after it cannot talk to each other. */
const TALK = 'mindoodb/1';
/** Here a worker tells all tabs that it runs the core now. */
export const EVERYBODY = TALK;
/** A worker has this lock while it runs the core, so that a new tab finds it even when it is busy. */
export const CORE = `${TALK}/core/`;
/** A page has this one as long as it is there. */
export const PAGE = `${TALK}/page/`;
const WRITES = [
    'guest createTenant enter recover requestToJoin askToJoin deleteAt createDoc updateDoc changeDoc changeDocs editDoc writeDoc createDocWith deleteDoc undeleteDoc undeleteDocs',
    'createDraft commitDraft discardDraft restoreDoc addFile appendFile removeFile changePassword publish invite decideJoinRequest decideDevice',
    'deleteDatabase deleteTenant addOwnDevice removeOwnDevice importDocs importArchive manage directory person database documents askStore',
];
/** What must not happen twice. Everything else is asked again if the tab with the core goes away. */
export const isWrite = (call) => writes.has(call);
const writes = new Set(WRITES.join(' ').split(' '));
