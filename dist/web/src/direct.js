export class Direct {
    constructor(endpoint) {
        this.endpoint = endpoint;
    }
    endpoint;
    /** With `relay` instead of those of n0. */
    static async start(key, relay) {
        const iroh = await import('../wasm/iroh/mindoodb_iroh_web.js');
        await iroh.default();
        return new Direct(await iroh.bind(key, relay));
    }
    id = () => this.endpoint.id();
    ask = ([address, frame]) => this.endpoint.ask(address, frame);
    /** From now on others are answered. */
    serve = (answer) => this.endpoint.serve(answer);
    close = () => this.endpoint.close();
}
