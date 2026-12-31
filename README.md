# MindooDB for browsers

MindooDB is a database that people share: documents and files that are on the device, work without a connection, and sync with others
through a server that cannot read them. This package has all of it for browsers, with its own small library inside. No other
program has to run on the device, and no account with anybody is needed.

> **Early version.** Version 0.0.9 is for trying it out. Names may still change.

MindooDB has the [Apache License 2.0](LICENSE): apps with it can be sold, and need not be open. `THIRD-PARTY.txt` has the licences of what is
built in, such as SQLCipher. Apps have to show these to people, usually on a page "Licences".

## Add it to an app

```sh
npm install "git+https://github.com/klehmann/mindoodb-sdk-web.git#0.0.9"
```

Any browser that has private files with quick access in workers: Chrome and Edge, Safari and
Firefox in their current versions. Bundlers have to understand `new Worker(new URL(…, import.meta.url))` and
`new URL('….wasm', import.meta.url)`; Vite does, with one line of configuration:

```js
// vite.config.js: its preparation of packages would leave the worker behind
export default { optimizeDeps: { exclude: ['mindoodb-web'] }, worker: { format: 'es' } };
```

## First steps

```tsx
import { Tenant } from 'mindoodb-web';

const team = (await Tenant.exists('/team'))
  ? await Tenant.open('/team', { password })
  : await Tenant.create('/team', { label: 'Our shopping', name: 'Anna Smith/Acme', password });

const list = team.database<{ title: string; done: boolean }>('shopping');
await list.create({ title: 'Milk', done: false });
const stop = list.observe({ sortBy: [{ field: 'title' }] }, (items) => console.log(items.length)); // now and after every change
```

With React, `useQuery` of `mindoodb-web/react` does the same in a component.

**[The guide](GUIDE.md)** goes on from here: what is different in a browser, a second person, sync, search, views, files, drafts, history, agents.

## The example

`example` is a shopping list with React and Vite.

```sh
cd example && npm install && npm run dev
```

## Good to know

- The data is in the browser's private files, as SQLite with SQLCipher. The password protects the private keys, from which the keys
  of the databases come. [Where it is, the format, another password](GUIDE.md#your-data-on-the-device).
- 5.2 MB to download once, compressed. The server has to compress the `.wasm` file, or the page loads three times as much.
- The page must come from `https` or from `localhost`.
- Several tabs can have the same data open. It is in one of them, and the others use it there without noticing, also after that one was
  closed. A change that was under way at that moment fails: it is not known whether it was stored.
- `startDirect` works here, too, over the internet: a browser reaches other devices only through a relay, which sees who talks to whom, but
  not what. It loads another module once.
- This is not the package `mindoodb`, which also works in Node.js.
