# Guide

## A shared list in five minutes

Add the package as the README says, create a tenant, show a query.

> **Five words you need**
>
> - A **tenant** is what a group of people shares: a family, a team, a company. It has its own keys, and nobody outside can read it.
> - A **database** is a part of a tenant, such as `team["shopping"]`. It is there as soon as you write to it.
> - A **document** is a JSON object with an id, a history and files. Fields that two people change at the same time are merged.
> - The **administrator** founded the tenant and lets others in. The app that calls `Tenant.create` is the first one.
> - A **sync** exchanges what is new with a server. Until then everything stays on the device, and nothing waits for it.

### In a browser

The same calls and hooks as for React Native, with another import. Any framework works; `useQuery` is for React.

```tsx
import { keepData, Tenant, type Database } from 'mindoodb-web';
import { useQuery } from 'mindoodb-web/react';

const team = (await Tenant.exists('/team'))
  ? await Tenant.open('/team', { password })
  : await Tenant.create('/team', { label: 'Our shopping', name: 'Anna Smith/Acme', password });

// Without React
const stop = team.database<Item>('shopping').observe({ sortBy: [{ field: 'title' }] }, (rows) => show(rows));
```

The data is in the browser's private files, encrypted, and there without a connection. `/team` is a name in there, no path on the disk.
Everything runs in a worker, so the page stays smooth. Some things are different from an app:

- **One tab at a time.** In a second one `Tenant.open` fails after five seconds with a message you can show. It works as soon as the
  first one is closed.
- **The password.** A browser has no keychain. Ask for it, or let a passkey protect it.
- **Browsers clean up.** They may delete the data of pages that were not used for long. `keepData()` asks to keep it; what was synced
  comes back in any case.
- **Files** are `Blob`s: `addFile(id, input.files[0], …)` takes one of any size, `fileAsBlob()` gives you one for a picture or a video.
- **No direct connections** to other devices. The server has to allow the address of your page (`MINDOODB_CORS_ORIGIN`).

`useQuery` draws the list again after every change, by whomever. All work is done on other threads, so scrolling stays smooth.

The *label* is what people read; only members can. The *id* of the tenant, `team.id`, is made by the SDK and is unique, so two teams may
have the same label. The *name* is the person with their organization, short as here or as `cn=Anna Smith/o=Acme`. It cannot be left out,
because rules can apply to a whole organization, `*/o=Acme`. An app for families can put its own word there.

## Now with a second person

You need a [MindooDB server](https://github.com/klehmann/MindooDB). It passes on encrypted entries and cannot read them. Setting one up
makes an identity file for its administrator, with a password.

**1. Anna, who founded the tenant, puts it on the server and makes a link.** She sends it as she likes, or shows it as a QR code.

```ts
await team.publish('https://db.example.com', { file: identityFile, password: identityPassword });
const link = await team.invite();
```

**2. Ben asks to join.** His app makes his keys, which never leave his phone, and shows a short code.

```ts
const code = await Tenant.askToJoin(directory, { link, name: 'Ben Miller/Acme', password, device: "Ben's phone" });
```

**3. Anna compares the code with Ben, by phone or across the table, and lets him in.** Then she knows that it is really him, and not
somebody who found the link.

```ts
for (const request of await team.joinRequests()) {
  console.log(request.name, request.device, request.code);
  await team.decideRequest(request, true);
}
```

**4. Ben gets in.** `enter` returns nothing until Anna has decided, so ask again every five seconds while he waits, and when he opens the app.

```ts
const team = await Tenant.enter(directory, { password });
await team?.sync(['shopping']);
```

### A second device of your own

Anna's tablet joins with a link as well, under **the same name**. The administrator's yes is not enough here: her phone, which has her
keys, must approve the tablet. So nobody else, not even an administrator, can add a device in her name.

```ts
// On the tablet, after `enter`: what was encrypted for Anna cannot be read yet.
if (!(await tablet.isApproved())) show(tablet.deviceCode);

// On the phone:
await phone.sync();
for (const device of await phone.waitingDevices()) {
  if (await userConfirmed(device.label, device.code)) await phone.decideDevice(device, true);
}
await phone.sync(); // and then on the tablet
```

### Sync, and how far it is

Call `sync` when the app starts, when it comes to the front, and when the server says that there is something new. The first sync of
a new device can take a while, so show it. Documents come before files, and what has arrived is on the screen at once, because `observe`
sees it.

```ts
const result = await team.sync(['shopping'], (progress) => setBar(progress.fraction));
const stop = team.onServerChange(() => team.sync());
```

To stop it, call `team.cancelSync()`.
If the connection breaks or the app is closed, nothing is lost: the next sync goes on from there.

## What else is in it

|  |  |
| --- | --- |
| read one document | `document(id)` |
| delete one, and get it back | `delete(id)`, `undelete(id)` |
| count, add up, find the smallest | `aggregate(query)` |

And in the sections below: [find words](#words), [find what means the same](#near-in-meaning), [find places](#near-on-the-map),
[categories with totals](#categories-and-totals), [join documents](#documents-that-belong-together),
[the history of a document](#history), [try out changes](#drafts), [attach files](#files-that-travel-with-your-documents).

### Which documents

```ts
const films = await db.query({
  filter: and(gt(field('likes'), 10), contains(field('title'), 'sea')),
  sortBy: [{ field: 'likes', direction: 'descending' }],
  limit: 20,
});
```

`observe` takes the same and goes on after every change.

Fields inside of others, such as `address.city`, are named once at each start, and so are indexes, which make queries fast in databases with
very many documents:

```ts
await db.enableQueriesIn({ fields: ['address.city'], indexes: [['state', 'date']] });
```

Whatever else [the queries of MindooDB](https://github.com/klehmann/MindooDB/blob/main/docs/adhoc-queries.md) can do, `query` takes as JSON.

### Words

A search index stays on the device and follows every change. Name the fields at each start. Beginnings of words are found too.

```ts
await db.enableSearch('title', 'text');
const hits = await db.search('invoice'); // ids, the best first
const open = await db.query({ filter: eq(field('open'), true), text: 'invoice', sortBy: [{ special: 'textScore' }] });
```

### Categories and totals

A view sorts documents below categories and adds up. It shows a page at a time, also of a million documents. `toggled` has the categories
somebody opened.

```ts
const byCountry = {
  columns: [
    { name: 'country', isCategory: true, sorting: 'ascending' },
    { name: 'name', sorting: 'ascending' },
    { name: 'age', totalMode: 'sum' },
  ],
};
const closed = await people.view(byCountry); // France, Spain, with totals.age
const open = await people.view(byCountry, { toggled: [closed.rows[1].entry] });
```

### Lists that follow

`observe` tells about changes in every database that the query shows, also through `include` and `related`. `observeView` does the same
for a page of a view. The index of a view stays on the device, encrypted: MindooDB finds it by the design, only reads what changed
since, and removes those that no one uses any more. It does not matter whether the user, a sync or another device made the change.

```tsx
const { rows } = useView(people, byCountry, { toggled });
```

### Near in meaning

A model turns a text or a picture into a list of numbers, and similar ones into similar lists. Your app brings the model; MindooDB keeps
the numbers as a field of the document, encrypted and synced like the others, and finds the nearest. Filters and words count at the same
time.

```ts
await db.create({ title: 'Sea', year: 2024, meaning: numbers }); // a Float32Array
await db.enableSearchIn({ vectors: ['meaning'] });
const found = await db.query({ filter: gt(field('year'), 2020), near: { field: 'meaning', vector: question, limit: 10 } });
```

`nearness` of a result is 1 for the same direction and 0 for nothing in common. On a Mac, 60,000 sentences with 512 numbers each take
14 ms. All documents need vectors of the same model; after a change of the model, write them again.

### Near on the map

A place is two numbers in degrees, in the fields `lat` and `lng`. A query finds what is around a point or on a part of the map, tells the
`distance` in meters, and has the closest first. Filters, words and vectors count at the same time, and it works offline.

```ts
const near = await db.query({ filter: eq(field('open'), true), geo: { around: { lat: 52.52, lng: 13.405, radius: 5000 } }, limit: 20 });
const onMap = await db.query({ geo: { within: { south: 52.4, west: 13.2, north: 52.6, east: 13.6 } } });
```

For tens of thousands of places, name an index of `lat` and `lng` at each start, as [above](#which-documents). Then this stays fast.

### Documents that belong together

An invoice has the id of its customer, and its lines have the id of the invoice. One query brings all of it, also from other databases
of the tenant, and `observe` follows changes in all of them.

```ts
const found = await team.database('invoices').query({
  filter: eq(field('type'), 'invoice'),
  include: {
    customer: { db: 'customers', cardinality: 'one', localKey: 'customer' },
    lines: { cardinality: 'many', filter: "v.eq(v.field('invoice'), v.parentDocId())" },
  },
});
console.log(found[0].includes?.customer.fields.name);
```

`related` counts and adds up such documents without bringing them, and can ask for those that have none; see
[the queries of MindooDB](https://github.com/klehmann/MindooDB/blob/main/docs/adhoc-queries.md#questions-about-relations-the-related-clause).

### History

Every change is kept, with who made it and when. Going back is a new change, so nothing is lost by it.

```ts
const { changes } = await db.history(id); // the newest first
const before = await db.documentAfter(id, changes[1]);
await db.restore(id, changes[1]);
```

### What changed since

For a search index of the system, statistics, or a program that is a member of the tenant and passes the data on to a server of yours.
Each changed document comes once and as it is now, also deleted ones.

```ts
let place = settings.getItem('place') ?? undefined; // nothing the first time: all documents
for (let more = true; more; ) {
  const changed = await db.changedDocuments({ since: place });
  for (const film of changed.docs) film.deleted ? remove(film.id) : save(film.id, film.fields);
  settings.setItem('place', (place = changed.next));
  more = changed.more;
}
```

A place is only good for the database on this device. And there is a call that tells when it is
time to look again: `changes`, in TypeScript `onChange`.

### Drafts

Changes that stay on this device until somebody has looked at them: a form with several steps, what an assistant suggests, a large
clean-up. The databases of a draft show the live documents with these changes, also what arrives meanwhile, and take the same calls.

```ts
const draft = await team.createDraft('New prices');
await draft.database('products').update(id, { price: 12 });
await draft.commit();
```

`drafts()` has those that are still open, also after the app was closed.

## Values that merge

Anna and Ben change the same document without a connection. What happens afterwards depends on the kind of value.

| | What several people do to it | For |
|---|---|---|
| Text, which is every string | comes together, letter by letter | titles, notes |
| Formatted text | the same, with its formatting | articles, messages |
| Atomic string | one of them wins as a whole | a status, an id, a color |
| Counter | adds up | likes, stock |
| Date, bytes, number, yes/no | one of them wins | |
| List, object | each entry for itself | |

```ts
await films.create({ title: 'Sea', state: atomic('planned'), likes: counter(), released: new Date() });
```

`edit` changes several things at once, also inside of lists and texts. Either all of it is saved or nothing:

```ts
await films.edit(id, (film) => film.add('likes').append('tags', 'blue').set(['cast', 'lead'], 'Eva'));
```

An editor reads a text, and gives back what it read along with the new text. So what others wrote in the meantime stays:

```ts
const seen = await films.text(id, 'notes'); // .text, or .spans with formatting
await films.edit(id, (film) => film.write('notes', newText), seen);
```

## Files that travel with your documents

A photo, a recording or a PDF belongs to a document. It is encrypted like the document, works offline, and `sync()` brings it to the
other devices, too. There is no second storage to run, and no links that expire. A file can have any size: it is written and read in
pieces, and only a few MB of it are in memory.

|  |  |
| --- | --- |
| Add a file from disk | `addFileFrom(doc, path, …)`, `addFile(doc, blob, …)` |
| Add what comes piece by piece | `addFileStream(doc, pieces, …)` |
| Add more at the end | `appendToFile(doc, id, pieces)` |
| Read all of it | `readFile(doc, id)` |
| Read here and there | `(await openFile(doc, id)).read(start, count)` |
| Read piece by piece | `(await openFile(doc, id)).pieces()` |

Bytes in the middle of a file cannot be replaced. Add the new version and remove the old one; the history of the document still has both.

### A photo

```ts
const id = await trips.addFile(trip, input.files[0], { fileName: 'tram.jpg', mimeType: 'image/jpeg' });
const [photo] = await trips.files(trip);
img.src = URL.createObjectURL(await fileAsBlob(trips, trip, photo));
```

### A download, straight into the database

It never lies unencrypted on the disk. If the connection breaks, nothing of the file stays.

```ts
const { body } = await fetch(url);
await trips.addFileStream(trip, body!, { fileName: 'map.pdf', mimeType: 'application/pdf' });
```

### A video that can be wound forward

`fileAsBlob(trips, trip, file)` makes a `Blob`, and `URL.createObjectURL` an address for `<video>`, which can then go to any place in it.

### A recording that grows

```ts
const id = await trips.addFile(trip, new Uint8Array(), { fileName: 'track.gpx', mimeType: 'application/gpx+xml' });
await trips.appendToFile(trip, id, [new TextEncoder().encode(points)]);
```

Each `append` is a change of the document, so collect a few seconds of it and not every line.
