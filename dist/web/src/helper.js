// Replays documents and checks signatures for the core, which itself can do only one thing at a time. It sees neither files nor keys.
import init, { check_packet, read_packet } from '../wasm/mindoodb_wasm.js';
self.onmessage = ({ ports }) => {
    const port = ports[0];
    let ready = Promise.resolve();
    port.onmessage = async ({ data }) => {
        if (!('id' in data))
            return void (ready = data.module ? init({ module_or_path: data.module }) : init());
        let answer;
        try {
            await ready;
            answer = data.isChecks ? check_packet(data.packet) : read_packet(data.packet);
        }
        catch {
            // The core reads them itself then.
        }
        port.postMessage({ id: data.id, answer }, answer ? [answer.buffer] : []);
    };
};
