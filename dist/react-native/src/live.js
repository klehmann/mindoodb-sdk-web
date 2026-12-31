import { report } from './follow.js';
/** Messages to whoever uses a database right now, such as "is typing": see `Database.live`. */
export class LiveChannel {
    /** Use `Database.live`. */
    constructor(core, database, key) {
        this.core = core;
        this.database = database;
        this.key = key;
    }
    core;
    database;
    key;
    /**
     * Sends it to everyone who listens right now, also on other devices of the same person, but not to this app. `data`
     * can have about 8000 bytes as JSON, and a device can send 40 messages in ten seconds. Fails without a connection.
     */
    async send(kind, data = null) {
        await this.core.documents(this.database, JSON.stringify({ do: 'sendLive', kind, data, key: this.key }));
    }
    /**
     * Calls `heard` with every message, one call after the other, until somebody calls what it returns. It connects again
     * by itself, but what was sent in between does not come any more.
     */
    onMessage(heard, failed = report) {
        let isStopped = false;
        let messages;
        const run = async () => {
            messages = await this.core.liveMessages(this.database, this.key);
            try {
                while (!isStopped) {
                    const next = await messages.next();
                    if (isStopped || next === undefined)
                        break;
                    const { at, ...message } = JSON.parse(next);
                    try {
                        await heard({ ...message, date: new Date(at) });
                    }
                    catch (e) {
                        if (!isStopped)
                            failed(e);
                    }
                }
            }
            finally {
                await messages.stop();
                messages.uniffiDestroy();
                messages = undefined;
            }
        };
        run().catch((e) => isStopped || failed(e));
        return () => {
            isStopped = true;
            messages?.stop().catch(report);
        };
    }
}
