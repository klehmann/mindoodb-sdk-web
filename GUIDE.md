# Guide

## A shared list in five minutes

Add the package as the README says, create a tenant, show a query.

> **Five words you need**
>
> - A **tenant** is what a group of people shares: a family, a team, a company. It has its own keys, and nobody outside can read it.
> - A **database** is a part of a tenant, such as `team.database('shopping')`. It is there as soon as you write to it.
> - A **document** is a JSON object with an id, a history and files. Fields that two people change at the same time are merged.
> - The **administrator** founded the tenant and lets others in. The app that calls `Tenant.create` is the first one.
> - A **sync** exchanges what is new with a server. Until then everything stays on the device, and nothing waits for it.

### In a browser

Any framework works; `useQuery` is a hook for React.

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

- **Several tabs** can have the same data open. It is in one of them, and the others use it there, also after that one was closed. You need
  not do anything for it. Only a change that is under way when that tab is closed fails: nobody knows then whether it was stored.
- **The password.** A browser has no keychain. Ask for it, or let a passkey protect it. [What it does](#the-password).
- **Browsers clean up.** They may delete the data of pages that were not used for long. `keepData()` asks to keep it; what was synced
  comes back in any case.
- **Files** are `Blob`s: `addFile(id, input.files[0], …)` takes one of any size, `fileAsBlob()` gives you one for a picture or a video.
- **The server** has to allow the address of your page (`MINDOODB_CORS_ORIGIN`).

`useQuery` draws the list again after every change, by whomever. All work is done on other threads, so scrolling stays smooth.

The *label* is what people read; only members can. The *id* of the tenant, `team.id`, is made by the SDK and is unique, so two teams may
have the same label. The *name* is the person with their organization, short as here or as `cn=Anna Smith/o=Acme`. It cannot be left out,
because rules can apply to a whole organization, `*/o=Acme`. An app for families can put its own word there. You can pass both forms, and get
the long one back.

## Now with a second person

You need a MindooDB server. It passes on encrypted entries and cannot read them. There are two ways to one:

- **To test, take ours:** `https://demo-server1.mindoodb.com` is open for developers. Everybody may put a tenant on it, without an account. Use it
  for test data only, which may be deleted.
- **Your own:** [Install a MindooDB server](https://github.com/klehmann/mindoodb-rs/blob/main/README-server.md) tells how, on your computer or on the
  internet. Setting one up makes an identity file for its administrator, with a password: [where it is and what it is
  for](https://github.com/klehmann/mindoodb-rs/blob/main/README-server.md#put-a-tenant-on-the-server). `publish` takes the content of that file as text, not its path. Keep both out of the apps that you give to others: whoever has them can put tenants on your server.

**1. Anna, who founded the tenant, puts it on the server and makes a link.** She sends it as she likes, or shows it as a QR code. This one
is for everybody. With `person`, such as `Ben Miller/Acme`, a link is only for that person.

```ts
await team.publish('https://db.example.com', { file: identityFile, password: identityPassword });
const link = await team.invite();
```

On the demo server, `publish` needs only the address:

```ts
await team.publish('https://demo-server1.mindoodb.com');
```

`invite` returns the part of the link that belongs behind the `#`. Put the address of your app or website in front of it, for example
`https://example.com/join#` and then the text: browsers do not send what is behind the `#` to the website. A QR code can hold the text alone.
`askToJoin` takes both.

**2. Ben asks to join.** His app makes his keys, which never leave his phone, and shows a short code.

```ts
const code = await Tenant.askToJoin(directory, { link, name: 'Ben Miller/Acme', password, device: "Ben's phone" });
```

**3. Anna compares the code with Ben, by phone or across the table, and lets him in.** Then she knows that it is really him, and not
somebody who found the link. A request that came through a link for one person has `isProven`, and there is nothing to compare.

```ts
for (const request of await team.joinRequests()) {
  console.log(request.name, request.device, request.code);
  await team.decideRequest(request, true);
}
```

**4. Ben gets in.** `enter` returns nothing until Anna has let him in, so ask again every 15 seconds while he waits, and when he opens the
app. More often is of no use: a server answers an address only a few times in a minute, and devices behind one address on the internet share
that. `Tenant.secondsToWait` says how long it wants to be left alone, if it does: until then `enter` returns nothing even if Ben is in.

```ts
const team = await Tenant.enter(directory, { password });
await team?.sync(['shopping']);
```

While he waits, `Tenant.exists` is false and `Tenant.waitingCode` returns his code, also after the app was closed. So look at both when the
app starts, before it offers to found a tenant or to join one. If Anna says no, Ben's app does not learn of it: `enter` goes on returning
nothing. Tell him to ask her, and let him ask to join again.

### Another device of your own

Anna adds her tablet herself. No administrator is needed and no link: the tablet makes its own keys and shows a text, and her phone, which
is in already, vouches for it. The phone also gives it her personal key, encrypted for the tablet, so it can read everything at once.

**1. The tablet asks**, under **the same name**. The text has only public keys in it. Show it as a QR code, or let her send it to herself.

```ts
const request = await Tenant.requestToJoin(directory, { name: 'Anna Smith/Acme', password, device: "Anna's tablet" });
```

**2. The phone takes it**, best with its camera from the screen of the tablet. If the text came another way, compare the code first: whoever
has the device that is added can read all that Anna can.

```ts
const device = await phone.readRequest(request);
if (await userConfirmed(device.device, device.code)) await phone.addOwnDevice(request); // the tablet shows Tenant.waitingCode(directory)
```

**3. The tablet gets in**, with nothing but the address of the server, which knows by now which tenant the tablet belongs to.

```ts
const tablet = await Tenant.enter(directory, { password, server: 'https://db.example.com' });
```

The tablet can add the next device in turn. `ownDevices` lists those that were added like this, and one can be removed: from the next sync
on it gets nothing any more, and what it has it keeps. **If it was stolen, the administrator has to remove it**, because it can add devices
itself, and can have the tenant deleted from it. Then have the person look at the devices that are left: a thief may have added some, which
stay until they are removed as well. For an administrator it says at each one in `administration.members` who added it.
The [contacts and the sheet for recovery](#when-all-devices-are-lost) are in the list too, as "Rescue device" and "Paper rescue device": if one
of these is removed, that way back is gone.

```ts
for (const device of await phone.ownDevices()) if (device.label === "Anna's tablet") await phone.removeOwnDevice(device);
await phone.sync();
```

**When the administrator has a tenant deleted from a device**, for example in Haven with *Wipe tenant data on next connect*, the next `sync`
there deletes it, with everything that was not sent yet, and fails. From then on `Tenant.exists` is false: close the tenant and start as on
a new device. A device that never connects again keeps what it has.

Everybody who was let in with one of these packages may do that, and so may whoever founded the tenant. An administrator with another
program can let somebody in without this right. Then `canAddDevices` is false, and the device needs the administrator, as follows.

### An administrator with more than one device

Whoever founds the tenant has the administrator's key, and only on that device. If it is lost, nobody can let people in any more, and if it
is stolen, the thief is administrator. With a second device you can do better: `share` splits the key, so that each device has a part and
**any two of them open it together**. It also returns a sheet to print, which stands in for the second device.

**This never happens by itself.** Your app has to call `share`, and the best moment is right after the founder's second device was added.
With only one device it fails: add one first.

```ts
const sheet = await phone.adminKey.share();
printPage(sheet.code); // best as a QR code. Nobody can show it again
```

From then on, whatever only an administrator can do fails until the key is open. The app asks for it, with a reason, and it is open for
five minutes once the person has agreed on another device:

```ts
// Waits while the other device does what follows.
if ((await tablet.adminKey.askAndWait('Let Ben in')).access === 'open') {
  await tablet.administration.addToGroup('Editors', ['Ben Miller/Acme']);
}

// On the phone, after a sync. Show the reason, and let the person decide:
for (const request of await phone.adminKey.requests()) {
  await phone.adminKey.answer(request, await userConfirmed(request.device, request.reason));
}
```

- **The other device has to look for requests.** Let your app do that after each `sync`, and `sync` whenever
  [the server has something new](#sync-and-how-far-it-is). While both apps are open, the answer is there within about a second after the person has agreed.
- **`askAndWait` syncs by itself** and ends with `open`, with `refused` if the person said no, or with `asked` if nobody answered in time. A request
  is good for ten minutes, and so long it waits, unless you name a shorter time. If the key is open or whole already, it returns at once. `ask` does not wait: then look at `state` after each `sync`.
- `isAdmin` stays true while the key is locked.
- **Without the other device**, `adminKey.open` takes the code of the sheet. Alone it opens nothing: it needs a device of the person.
- **A device that is added while the key is open** gets a part too. One that is added while it is locked gets none: open the key and call
  `share` again, with a new sheet. `adminKey.state` lists the `devices` with a part, so your app can remind the person.
- **Keep the sheet away from the devices**, not in the same bag. Whoever has one of the devices with its password, and the sheet, is
  administrator.
- **An administrator needs two sheets.** This one opens the administrator's key, but it does not bring back the data. The one of
  `recovery.createSheet` brings back the data, but not the administrator's key. After all devices were lost, the person first enters a new
  device with the recovery sheet, and then opens the administrator's key there with the other one.

**After a device was lost**, the person does this on one that is left. Let your app lead through it:

1. Open the administrator's key, with another device or the sheet.
2. Look at the person's own `devices` in `administration.members`. `addedBy` names the device that added one. Remove the lost device with
   `administration.removeMember` and its `device`, and so every device that the person does not know: a thief may have added some.
3. Call `share` again, and print the new sheet. If a device that was removed had added some of those that are left, `share` fails and wants
   to be told: pass the `devices` that shall have a part. That can also concern a device that came back by a recovery.
4. Destroy the earlier sheet, and print a new one with `recovery.createSheet` as well. The earlier recovery sheet is worthless from then on.

It is still the same key: somebody who has the lost device, its password and an earlier sheet of `share`, or two lost devices, can open it.

### When all devices are lost

What a person has is encrypted with keys that only their devices have, so nobody can bring them back afterwards, not even the
administrator. A second device is the best protection. These two work without one, and the person has to choose them in time.

**People they trust.** Any two of them together bring the person back. They could also act as the person if they agreed to, so it should be
people who would not:

```ts
await anna.recovery.setContacts(['Ben Miller/Acme', 'Cleo Jones/Acme', 'Dora Lee/Acme']);
```

When Anna has lost her phone, she calls two of them. Each makes a text to send her and a password to tell her on the phone, and her new
device takes both:

```ts
// Ben, and Cleo the same way:
const help = await ben.recovery.help('Anna Smith/Acme');

// Anna:
const back = await Tenant.recover(directory, {
  password,
  device: "Anna's new phone",
  help: [{ text: textOfBen, password: passwordOfBen }, { text: textOfCleo, password: passwordOfCleo }],
});
```

She has all her data again, and what the two gave her is worthless from then on. If `recover` returns nothing, the server wants to be left
alone for a moment: call it again with the same values, a minute later.

**A sheet of paper** with a password that only the person knows. `recovery.createSheet` takes the password and returns the text to print, and
`Tenant.recover` takes it as the only `help`. It works more than once, and a new sheet makes the earlier one worthless.

`recovery.protection()` says what a person has of all this, which is a good reason to remind them: `isProtected` is false as long as losing
this device would lose everything. **An administrator needs a second sheet**: the administrator's key is not part of this one. That is what
`adminKey.share` is for.

### Without a link, or with the administrator's help

The text of `requestToJoin` works for other people too: the administrator reads it with `readRequest` and decides about it as in step 3
above, and the device enters with the address of the server. If a request names the administrator's own person, `isOwnName` is true, and
`addOwnDevice` is the better answer.

```ts
// Ben: makes his keys. The text has only public keys in it, and goes to Anna.
const text = await Tenant.requestToJoin(directory, { name: 'Ben Miller/Acme', password, device: "Ben's phone" });

// Anna, who founded the tenant:
const request = await team.readRequest(text);
if (await userConfirmed(request.device, request.code)) await team.decideRequest(request, true);

// Ben, once she did:
const bens = await Tenant.enter(directory, { password, server: 'https://db.example.com' });
```

An administrator can let a second device of Anna in like this, or by a link that she follows under the same name. But nobody other than
Anna can give it her personal key, not even the administrator. So one of her other devices has to approve it.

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

### Groups, rights, and people who leave

`administration` has who is in the tenant and what they may do. Everybody in it can read that, only an administrator can change it. As with
all other changes, others get it with the next `sync` on both sides, so it also works without a connection.

A new tenant has no limits: everybody may do everything. With `setAccess` you say what people may do where no rule says otherwise, and only
from then on rules count. In this example everybody can read and write notes, but only editors, and whoever wrote a note, can change it:

```ts
const { administration } = team;
await administration.addToGroup('Editors', ['Ben Miller/Acme']);
await administration.setAccess({ create: true, change: false, delete: false, undelete: true, read: true, readOthers: true });
await administration.setRule({ operation: 'change', database: 'notes', allow: true, groups: ['Editors'], author: true });
await team.sync();

// On every device: is the button there?
if (await team.database('notes').can('change', { id: note.id })) showEditButton();
```

- A rule can name people, groups, everybody, administrators and the author of a document. `*/Acme` means all whose name ends like that. Groups
  can have other groups as members.
- If a rule that allows and one that forbids both fit, the one that forbids wins.
- `setAccess` for one database replaces what counts for all others. `clearAccess` takes that back, and without a database it ends all limits.
- With `readOthers: false` people only see the documents that they created. The server does not give out the others then.
- With `conditions` a rule is only about some documents, such as `{ "key": "status", "op": "equals", "value": "open" }`. The server cannot read
  documents, so it lets such a change pass, and the devices of the others ignore it if the rule does not allow it.

When somebody leaves, or a device is lost:

```ts
await administration.removeMember('Ben Miller/Acme', { wipe: true }); // or only one: device: member.devices[0]
await team.sync();
```

From then on the device gets nothing any more, and nothing new from it counts. What Ben wrote before stays. With `wipe` the device deletes the
tenant when it connects next, and its `sync` fails with a message that says so. A device that never connects again keeps what it has.
`members()` shows both for each device, also for those that people took back themselves, and `cancelWipe` changes your mind.

### Several administrators

Whoever founded the tenant can make other people administrators, each at one device with a key of its own. They can do all that the founder
can, but not make others administrators or decide which servers are trusted. Ben asks, and Anna gives it to him:

```ts
const request = await ben.administration.requestToBeAdmin({ device: "Ben's laptop", password });

const asked = await anna.administration.readAdminRequest(request); // asked.code: the same as on Ben's screen?
await anna.administration.addAdmin(request);
await anna.sync(); // and then Ben

const [admin] = await anna.administration.admins();
if (admin) await anna.administration.endAdmin(admin, lastDay); // without a date: at once
```

What somebody did as administrator stays when their time is over. `resumeAdmin` gives it back. This is not
[the same key at several devices](#an-administrator-with-more-than-one-device), which is for the founder alone.

### What administrators can do besides

|  |  |
| --- | --- |
| erase documents everywhere | `purge('notes', ids)` |
| allow only some databases | `setAllowedDatabases(['notes'])` |
| trust another server | `trustServer(url)` |

- **`purge` is for good.** `delete` leaves the history, so that `undelete` works. `purge` erases documents with their history and files, here
  at once, and on the server and all other devices with their next sync. Nothing brings them back. `purges` has what was erased.
- **Allowed databases.** Without a list, everybody can start a database by writing to it. With one, everybody, also administrators, can only
  open and sync those.
- **Trusted servers** are those whose word counts for when something was written, see
  [`confirmed`](#as-it-was-and-at-the-same-time). `publish` adds the server of the tenant.

### Apps, databases and services for people

`provisioning` has what administrators decide for the programs of the others. MindooDB Haven follows it, and your program can, too. Here all
in the group Sales get a database without looking for it:

```ts
const sales = { groups: ['Sales'] };
await team.provisioning.publishSyncSetup({ id: 'sales', databases: ['customers'], audience: sales });

// At the start, on every device:
const mine = await team.provisioning.myDatabases();
await team.sync(mine.map((d) => d.database));
```

`publishApp` and `myApps` do the same for apps, `setService` and `service` for language models, calls and event pages. No server enforces
any of this: use [rights](#groups-rights-and-people-who-leave) for what people must not see or do.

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

- **There is no sync in the background.** Changes stay on the device until you call `sync`.
- **Name a database on a new device.** `sync` without names takes the databases that this device has already.
- **Before `publish` there is no server:** `server` returns nothing, `sync` fails, and listening to the server ends with an error. So begin to
  listen when the tenant is on a server. `publish` also sends the documents that are there already.
- **`refused`** in the result says how many changes the server did not take, because the person may not make them.

### When something goes wrong

Everything that fails has a text for people and a **kind** for your program: ask for the password again, wait, or say that there is no
connection. Do not compare the text; it can change.

```ts
try {
  await team.sync();
} catch (e) {
  switch (errorKind(e)) {
    case 'network': case 'server': offline = true; break;            // try again later
    case 'rateLimited': wait = (e as MindooError).retryAfter; break; // seconds, if the server said how long
    case 'notMember': case 'revoked': showNoAccess(); break;
    default: show(String(e));
  }
}
```

| Kind | What happened | What a program can do |
|---|---|---|
| `wrongPassword` | It does not open this tenant, the administrator's key or the sheet. | Ask again. |
| `noServer` | No server is set or named. | `publish` first, or go on without. |
| `network` | The server or the other device cannot be reached, or the connection broke. | Try again later. |
| `server` | The server failed or answered something unexpected. | Try again later. |
| `rateLimited` | The server wants to be left alone for a while. | Wait, as long as it says. |
| `accessDenied` | The rules of the tenant do not allow it. | Say so. |
| `notMember` | The server does not know this device, or not any more. | Treat it like `revoked`. |
| `revoked` | An administrator took the access away. | Say so, and offer to delete the tenant here. |
| `wiped` | An administrator had the tenant deleted from this device. | Go back to the start. |
| `onlyHere` | Deleting would lose changes that are only on this device. | Sync first, or ask. |
| `notFound`, `deleted` | There is no such document, or not any more. | Leave the page. |
| `notHereYet` | Something it needs has not been synced yet. | Sync, then try again. |
| `tooLarge` | Too large for this device or for the server. | Say so. |
| `updateNeeded` | A newer version of the app wrote the data. | Ask for an update. |
| `damaged`, `storage` | A file is damaged, or cannot be read or written: the disk may be full. | Say so. |
| `linkRefused` | An invitation or a link is not good any more, or the PIN is wrong. | Ask for the PIN again, or for a new link. |
| `recoveryRefused` | Coming back does not work with what is there. | Show the text. |
| `invalid` | The call is wrong, such as a query or a formula. | Correct your program. |
| `bug` | A mistake in MindooDB. The text names the place. | Please report it. |
| `other` | Anything else. | Show the text. |

- **There may be more kinds in later versions**, so always have a branch for the rest.
- **A wrong PIN** of a guest's link says how many more may be wrong, and whether the link is locked now: `attemptsLeft`, `isLocked`.
- `errorKind(e)` takes anything that was thrown: what does not come from MindooDB is `other`.

### Without a server, from device to device

A page can also sync with other devices of the tenant over the internet: browsers, phones and computers. Nobody has to type an address. The
devices have to know each other from one earlier sync with the server; after that they do not need it any more.

```ts
await team.startDirect({ label: "Anna's laptop" });
for (const device of await team.devices()) await team.syncWith(device, ['shopping']);
```

The rules of the tenant hold here too: a device only hands out what the other person may read, and only takes what they may write.
Everything goes through a relay, because browsers cannot reach each other without one: by default through those of n0. They see who talks to
whom, but no content. Those of n0 are for trying things out: they limit each connection, to about 50 KB per second when we measured it. Run your own for real use.
After `useRelay('https://relay.example.com')` it is your own; all devices have to use the same one. The other device
must have the page or the app open. Devices in the same network do not find a browser there.

### Messages that nobody keeps

"Anna is typing", who looks at which document, where somebody's cursor is: this matters now and not in a minute. As a document it would stay
in the history for good. So every database has a channel for it. The server passes a message on to whoever listens right now, encrypted like
the documents, and no device keeps it.

```ts
const live = team.database('chat').live();
await live.send('typing', { room: 'lobby' });

const stop = live.onMessage(({ from, kind, data }) => {
  if (kind === 'typing') console.log(`${from} is typing in ${data.room}`);
});
```

- **`kind` is a word of yours**, up to 64 characters. `data` is anything that JSON can have, up to about 8000 bytes, or nothing.
- **`from` can be trusted.** The device of the sender signs each message, and those that do not fit are left out.
- **Only who is there gets it.** Nothing is sent again after the connection broke, and a message that is older than a minute is dropped. What must
  arrive belongs in a document. If somebody just came, let the others say again what they need to know.
- **It goes to all who use the database**, also to other devices of the same person, but not back to the app that sent it.
- **Send seldom.** The server takes 40 messages in ten seconds from each device, and `send` fails after that, as it does without a connection. For "is typing"
  every three seconds is enough: the others hide it when nothing came for five.
- **It needs the server.** Devices that are connected directly do not pass on these messages.
- **For some people only,** name [a key](#a-key-for-a-group-of-documents) in `live`. Whoever listens without it hears nothing of these messages.
- **Tabs of one browser are one app.** They share a connection to the data, so a tab does not hear what another one sent.

## What else is in it

|  |  |
| --- | --- |
| read one document | `document(id)` |
| delete one, and get it back | `delete(id)`, `undelete(id)` |
| count, add up, find the smallest | `aggregate(query)` |

And in the sections below: [find words](#words), [find what means the same](#near-in-meaning), [find places](#near-on-the-map),
[categories with totals](#categories-and-totals), also
[across tenants](#across-tenants), [join documents](#documents-that-belong-together),
[the history of a document](#history), [try out changes](#drafts),
[documents only for some people](#only-for-some-people), [links for guests](#links-for-guests),
[copies](#copies-and-documents-in-a-file),
[earlier states and conflicts](#as-it-was-and-at-the-same-time), [attach files](#files-that-travel-with-your-documents),
[where the data is, and in which format](#your-data-on-the-device), [another password](#the-password).

### Write, read, change, delete

A database is there as soon as something is written to it. `update` sets the fields it names and leaves the others alone. Something inside
of an object, a list or a text is better changed with [`edit`](#values-that-merge). `document` returns the fields themselves, while the rows
of a query have an `id` and the `fields`. `changeAll` changes many documents in one go. It writes them in parts of up to 200, in the given
order; if one fails, nothing of its part is written. It returns which documents it changed, and which it skipped because they are missing,
deleted or not readable here. `undeleteAll` brings many deleted documents back in the same way; there it skips what is not deleted.

```ts
const notes = team.database('notes');
const id = await notes.create({ title: 'Milk', done: false });

const note = await notes.document(id); // undefined if there is no such document
console.log(note?.title);

await notes.update(id, { done: true });
await notes.changeAll([{ id, update: { set: { done: false } } }]); // many at once, much faster
await notes.delete(id);
await notes.undelete(id); // it was only marked as deleted
await notes.undeleteAll([id]); // many at once
```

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
await db.enableQueries(['address.city'], { indexes: [['state', 'date']] });
```

Whatever else [the queries of MindooDB](https://github.com/klehmann/MindooDB/blob/main/docs/adhoc-queries.md) can do, `query` takes as JSON.

#### Several kinds in one database

Many apps keep all kinds of documents in one database and have a field that says which kind it is. If the id says it as well, a query for
one kind does not look at the others at all:

```ts
const id = await db.create({ name: 'Ada' }, { idPrefix: 'person' }); // person_01J…
const people = await db.query({ filter: eq(field('country'), 'DE'), idPrefix: 'person' });
```

It has small letters and digits, a letter first, and at most ten of them. A document keeps its id, so this is a decision for when it is
created.

### Count and add up

Without a list: how many there are of each kind, with the sum, average, smallest or largest of a field.

```ts
const { groups } = await team.database('orders').aggregate({
  groupBy: ['region'],
  totals: { revenue: { op: 'sum', field: 'amount' }, average: { op: 'avg', field: 'amount' } },
});
for (const { key, count, totals } of groups) console.log(key[0], count, totals.revenue);
```

### Words

A search index stays on the device and follows every change. Name the fields at each start. Beginnings of words are found too.

```ts
await db.enableSearch(['title', 'text']);
const hits = await db.search('invoice'); // ids, the best first
const open = await db.query({ filter: eq(field('open'), true), text: 'invoice', sortBy: [{ special: 'textScore' }] });
```

#### Words in files

A PDF or a scan can be found by its words, too. MindooDB does not read such files itself: the app does, once for each file, and the words stay
in the index of the device.

```ts
await db.enableSearch(['title'], { files: true });
await db.readFiles(async (file) =>
  file.mimeType === 'application/pdf' ? wordsOfPdf(await db.readFile(file.docId, file.id)) : undefined);
const hits = await db.search('invoice');
```

`wordsOfPdf` stands for a library of your choice.

Call it before searching or after a sync; without new files it does nothing. If reading a file fails, it comes again the next time.

### Categories and totals

A view sorts documents below categories and adds up: those of one database, of [several](#across-databases-and-after-a-change), or even
of [several tenants](#across-tenants). It shows a page at a time, also of a million documents. `toggled` has the categories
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

#### What is in a row

A page has rows in the order of the screen. Each is a category or a document:

| | Category | Document |
|---|---|---|
| `isCategory` | true | false |
| `value` | what it is called; none for documents without one | |
| `values` | its value and the totals, by the name of the column: sums, or averages with `totalMode: average` | the value of each column, by its name |
| `totals` | sums of everything below it, open or not | |
| `isOpen`, `children`, `descendants` | whether it is open, what is directly below it, everything below it | |
| `level` | 0 at the top, for the indent | the same |
| `place` | such as `2.1`: the first below the second | the same |
| `id`, `origin` | for `toggled`, as `entry` | the id of the document and its database |

```ts
const page = await people.view(byCountry, { openLevels: 1 });
for (const row of page.rows) {
  const indent = '  '.repeat(row.level);
  if (row.isCategory) console.log(indent, row.isOpen ? 'v' : '>', row.value ?? '(none)', row.children, row.totals.age);
  else console.log(indent, row.values.name, row.values.age);
}
```

A date is a text such as `2026-01-31T00:00:00.000Z`. A field with several values files the document below each of them, so its `id` can
come more than once, while `place` cannot.

#### Open, close, and the next page

Keep the `entry` of each category that somebody opens in a set, and give it as `toggled`. Categories keep theirs when other documents
come and go. `allOpen` turns it around: everything is open but those in the set. `openLevels: 1` opens the first level, whatever is in it.

```ts
let toggled: EntryId[] = [];
const isOpened = (row: ViewRow) => toggled.some((e) => e.id === row.id);
const tap = (row: ViewRow) => (toggled = isOpened(row) ? toggled.filter((e) => e.id !== row.id) : [...toggled, row.entry]);

const first = await people.view(byCountry, { toggled, count: 100 });
const second = first.next && (await people.view(byCountry, { toggled, after: first.next, count: 100 }));
```

A page has at most 1,000 rows. `next` is a place, so rows can move over the edge of a page if something changes between two calls. For a
list on the screen it is easier to observe one page and make its `count` larger as somebody scrolls.

#### Find a category, a key, a part

These choose among what is directly below `category`, or at the top: categories by their value, documents by the first sorted column.
Texts compare without case and accents.

```ts
const spain = await people.view(byCountry, { category: 'Spain' }); // only what is below Spain
const [row] = (await people.view(byCountry, { key: 'Spain' })).rows; // the category, with its totals
const ada = (await people.view(byCountry, { category: 'Spain', key: 'Ada' })).rows;
const a = (await people.view(byCountry, { category: 'Spain', startsWith: 'A' })).rows;
const part = (await people.view(byCountry, { allOpen: true, from: 'F', to: 'J' })).rows;
```

- Several category columns, or a value such as `Spain\Madrid`, make categories inside of others. `category` takes the whole way:
  `Spain\Madrid`. Numbers and dates are written as text there.
- Keys have the type of the column: a number for numbers, the text above for dates. A range has both ends in it, and one of them can be
  left out. Text that only starts like the end is behind it: a range to `J` leaves out `Japan`.
- If there is no such category or key, there are no rows, and no error. So a list on the screen may wait for one.
- Pages, open categories and `observeView` work in a part as in the whole view.

#### Only some documents

`ids` shows these documents and the categories they are in, in the order of the view: what a search found, or what somebody marked.
Finding them does not read the rest of the view.

```ts
const found = (await people.search('tea', 200)).map((hit) => hit.id);
const page = await people.view(byCountry, { allOpen: true, ids: found });
```

Totals and `children` of the categories stay those of the whole view. If they should follow, put a `filter` or `text` into the design;
that makes a view of its own, so it is for conditions that stay and not for every list of ids.

#### Step by step through a view

`view` gives a page. A navigator goes through the view and remembers its place, what is open and what is selected: for the keys of a
keyboard, "previous" and "next" in an open document, reports, exports, or a selection over many pages.

```ts
const nav = await people.navigate(byCountry);
await nav.first(); // France
await nav.next(); // the next row that somebody would see: Spain, as France is closed
await nav.firstChild(); // into Spain, although it is closed
await nav.nextSibling(); // on the same level
const row = await nav.parent();
if (!(await nav.next())) console.log('the end, still at', row?.place);

await nav.expandAll();
for await (const row of nav.rows({ backwards: true })) console.log(row.place); // from the last row up
const more = await nav.read(20); // the next 20 from where it is
nav.close();
```

Each step answers with the row it is at then, or with nothing if there is none. All that there is:

|  |  |
| --- | --- |
| Rows that are open, up and down | `first`, `last`, `next`, `previous`, `read`, `rows` |
| By the tree, open or not | `parent`, `firstChild`, `lastChild`, `nextSibling`, `previousSibling` |
| To a `place`, or only look | `goTo`; `current`, `rowAt` |
| Without moving | `category`, `children`, `categories`, `documents`, `root` |
| Of documents: everywhere it is, in order, ids | `rowsOf`, `sorted`, `documentIds`, `origins` |
| What is open | `expand`, `collapse`, `expandAll`, `collapseAll`, `expandLevels`, `expansion`, `setExpansion` |
| What is selected | `select`, `deselect`, `selectAll`, `deselectAll`, `selection`, `setSelection`, `nextSelected`, `previousSelected` |

`navigate` can be told to see less: `category` for what is below one, `only` for categories or for documents, `ids` for some documents
with their categories. For any other condition, put a `filter` into the design.

**Look up.** `path` is the way to a category, with a value for each level. Categories and documents are found by key, range or beginning,
as [above](#find-a-category-a-key-a-part), and only these rows are read:

```ts
const spain = await nav.category(['Spain']);
if (spain) {
  const all = await nav.children(spain);
  const a = await nav.documents({ startsWith: 'A' }, spain);
  console.log(spain.path, all.length, a[0]?.values);
}
const some = await nav.categories({ from: 'F', to: 'J' });
const ids = await nav.documentIds('people'); // of all documents in the view
```

**Select.** What is selected stays so, whether it is open or not. "All but these three" is as small as "these three":

```ts
const here = await nav.current();
if (here) await nav.select([here.entry], { withCategories: true });
for await (const row of nav.rows({ selectedOnly: true })) if (!row.isCategory) console.log(row.id);
const selection = await nav.selection(); // JSON: keep it, and give it to setSelection
console.log(selection.all, selection.others.length);
```

**After a change** the navigator is the one thing that has an `update`: it shows new data when you say so, and stays at its row, even if
others came before it. If that row is gone, the next step goes on from there. `observeView` or `observe` tells you when it is time.

```ts
const changed = await nav.update();
console.log(changed.added, changed.removed, (await nav.current())?.place);
```

**Several categories as one list.** `merge` puts the documents of some categories together, sorted by the columns as if they were in one.
A document that is in more than one of them comes once:

```ts
const both = await people.merge(byCountry, [['Spain'], ['France']]);
const top = await both.page({ count: 50 });
const rest = await both.page({ after: top.next, count: 50 });
console.log(rest.rows.length, 'of', await both.count());
both.close();
```

All of this also works across databases and tenants, which come next.

#### Across databases, and after a change

`sources` names the databases, each with a `filter` of its own if need be. Without it, it is the database you ask. `origin` of a
row says which one it comes from.

```ts
const sales = {
  columns: [
    { name: 'customer', isCategory: true, sorting: 'ascending' },
    { name: 'date', sorting: 'descending' },
    { name: 'total', totalMode: 'sum' },
  ],
  sources: [{ db: 'orders' }, { db: 'offers', filter: "v.eq(v.field('state'), 'open')" }],
};
const page = await team.database('orders').view(sales, { allOpen: true });
const row = page.rows.find((r) => !r.isCategory)!;
const document = await team.database(row.origin).document(row.id);

await team.database('offers').create({ customer: 'Acme', state: 'open', total: 90 });
const now = await team.database('orders').view(sales, { allOpen: true }); // has the new offer
```

**`view` needs no call to update it** (only a [navigator](#step-by-step-through-a-view) does). Every `view` first looks what changed in its databases since the last time, reads only these
documents, and then gives you the page. Who made the change does not matter: this app, a sync, or another device. The first call with a
new design reads all documents once. If nobody looks at a view, it costs nothing.

If the list is on the screen, let it follow by itself, as in the next section; that works for changes in any of the `sources`.

#### Across tenants

A source can also be in another tenant, such as another company of a group or a project with partners: one list with common categories
and totals, although each tenant has its own members, keys and server. No server puts it together, because none could read it. It happens
here, on a device whose user is in all of them.

Open the tenants in your app, and name them by their `id`. `origin` is a name of your choice for the rows:

```ts
const north = await Tenant.open(northDirectory, { password });
const south = await Tenant.open(southDirectory, { password });
const turnover = {
  columns: [
    { name: 'customer', isCategory: true, sorting: 'ascending' },
    { name: 'total', totalMode: 'sum' },
  ],
  sources: [
    { db: 'orders', origin: 'north' },
    { db: 'orders', tenant: south.id, origin: 'south' },
  ],
};
const { rows } = await north.database('orders').view(turnover, { allOpen: true });
for (const row of rows.filter((r) => !r.isCategory)) {
  const from = row.origin === 'south' ? south : north;
  console.log(row.origin, await from.database('orders').document(row.id));
}
```

- It is up to date like any view, and `observeView` follows changes in all of the tenants. Each of them syncs by itself.
- Without `origin` it is `<id of the tenant>/<database>` for another tenant.
- If one of the tenants is not open, `view` says so with an error, and does not show a part as if it were everything.
- The index of the view is on the device with the data of the tenant that you ask, encrypted with its keys. It also has the columns
  of rows from the others. No other tenant and no server gets them.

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
await db.enableSearch([], { vectors: ['meaning'] });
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

A document is the sum of its changes, and each is kept with who made it and when. That is what the history lists, and the next two
sections use the same changes: a document as it was after one of them, and a whole database as it was at a time.

```ts
// 50 at a time, the oldest first
const { changes, next } = await db.history(id);
for (const change of changes) console.log(change.date, change.by, change.kind);
// next: null at the end, or for the next page: history(id, next)
```

The document as it was after a change, only to look at:

```ts
// change: the one somebody picked in the history
const before = await db.documentAfter(id, change);
console.log(before?.title);
```

And back to it. That is one more change on top: fields and files read as they did then, what came in between stays in the history, and
the step back can be taken back the same way. A deleted document is there again.

```ts
await db.restore(id, change);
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

A place is only good for the database on this device. `onChange` tells when it is time to look again.

### Drafts

Changes that stay on this device until somebody has looked at them: a form with several steps, what an assistant suggests, a large
clean-up. The databases of a draft show the live documents with these changes, also what arrives meanwhile, and take the same calls.

```ts
const draft = await team.createDraft('New prices');
await draft.database('products').update(id, { price: 12 });
await draft.commit();
```

`drafts()` has those that are still open, also after the app was closed.

### Only for some people

Who can read a database can read its documents. A document can have readers of its own instead. Everybody else, the administrator and the
server included, only sees that there is one:

```ts
const id = await notes.create({ title: 'Salaries' }, { readers: ['Ben Miller/Acme'] });
await notes.addReaders(id, 'Carla Jones/Acme');
const people = await notes.readers(id); // undefined for a document without readers of its own
```

Whoever creates it is always one of them, so `readers: []` is for this person alone. `removeReaders` keeps what comes from now on from
somebody; what they have, they keep. If all readers lose their keys for good, nobody can open the document again.

#### A key for a group of documents

With readers, each document has its own list. If the same people read many documents, give them a key, which has one list for all of them.
Only administrators can make one, but it stays closed even to them if they are not among the people:

```ts
await team.keys.create('board', { title: 'The board', people: ['Ben Miller/Acme'] });
await notes.create({ title: 'New office' }, { key: 'board' });
await team.keys.setForDatabase('minutes', 'board'); // for all new documents there
```

The person at this device always has it, too. `share` gives it to somebody else, who can then also read what was written before. `unshare`
takes it back: their devices delete it, and what the others write from then on has a new one. `setForDatabase` needs limits, see
[`setAccess`](#groups-rights-and-people-who-leave).

### Links for guests

Somebody who is not in the tenant can read one document, or hand some in, with a link and a PIN. An administrator allows it once:

```ts
await team.guests.setAccess({ maxDays: 90, maxBytes: 25_000_000 });
const made = await team.guests.createReadLink('reports', id, { name: 'Anna Smith', pin, days: 14, limit: 5 });

// The guest, without a tenant:
const content = await Guests.open(made.link, { pin });
console.log(content.fields.title, content.files.length);
```

- **The link has the key**, so the server cannot read what it hands out. Put it after the `#` of an address of yours: browsers do not send
  that part. Send the PIN another way.
- **A read link shows a copy** of the document and its files as they are now. Later changes do not get into it.
- **`createUploadLink`** is for the other direction. What guests hand in with `Guests.send` gets into a database whose name starts with
  `gfolders_`, readable only for you and the readers you name.
- **`usage`** asks the server how often a link was used, `revoke` ends it at once. After too many wrong PINs a link is locked until
  `setPin`. The guest gets `GuestRefused` then, with the attempts that are left.

### Copies, and documents in a file

`copy` takes a document to another database, also to one of another tenant that is open in the app:

```ts
const copy = await notes.copy(id, team.database('archive'));
await notes.copy(id, team.database('archive'), { keepId: true, history: true });
```

Without options the copy is a new document as it is now. With its id and history it is the same document in another place: copying again
brings what is new. `exportDocuments` puts documents with their history and files into bytes to keep, and `importDocuments` takes them in
again. They are not encrypted.

### As it was, and at the same time

`asOf` is the database at an earlier time, for all calls that read:

```ts
const yesterday = db.asOf(new Date(Date.now() - 86_400_000));
const then = await yesterday.query({ filter: eq(field('open'), true) });
```

Nothing can be written there. To bring something back, read it there and write it to the database of today:

```ts
const old = await yesterday.document(id);
if (old) await db.update(id, { title: old.title });
```

It goes by the clocks of the devices. If somebody could gain from a wrong clock, say `confirmed`: then only what a server had received by
that time counts.

Texts and counters merge when two people change them at the same time. Of other values the document shows one, the same on all devices, and
`conflicts` has the rest:

```ts
for (const { field, values } of await db.conflicts(id)) console.log(field, values); // the one shown comes first
```

Setting the field again decides, and the conflict is gone.

### What agents did

A program that acts for somebody, such as an assistant with a language model, signs with the key of that person's device. `asAgent` is the
same database for it: everything written there says that an agent did it, also in a draft, and all members can see that.

```ts
const agent = { via: 'mcp', tool: 'close_deal', model: 'large-1', runId: run }; // run: the same for one request
await team.database('deals').asAgent(agent).update(id, { state: 'won' });

const { changes } = await team.database('deals').history(id);
for (const change of changes) console.log(change.date, change.by, change.agent?.model ?? '');
```

These are short labels, never what somebody asked or what was written. They are what your program says about itself: the signature proves the
device, not the agent. `confirmed` says that the person agreed to this step before.

With a [history of fields](#what-fields-had-and-for-how-long), `agentRuns` lists what agents did in the whole database, one entry for each
request, with the documents and fields it changed:

```ts
const { runs, next } = await team.database('deals').agentRuns({ from: new Date(Date.now() - 7 * 86_400_000) });
for (const run of runs) console.log(run.from, run.by, run.model ?? run.via, run.docs.map((d) => d.docId)); // the last one first
```

### What fields had, and for how long

How long was a request open? Who set the price, and what was it in March? For such questions a database has a history index. It is set up
once, for all devices, and also knows what was written before:

```ts
await team.database('deals').setHistorySetup({ fields: ['state', 'amount'] });
```

`queryHistory` has the values, each with when it came and went and who set it. A time says which ones: all, those of a moment, or those of
a span.

```ts
const deals = team.database('deals');
const march = new Date(Date.now() - 90 * 86_400_000);
const { rows } = await deals.queryHistory({ time: { asOf: march }, fields: ['state'], filter: gt(field('amount'), 1000) });
for (const row of rows) console.log(row.docId, row.value, row.validFrom, row.by);

const range = { from: march, to: new Date() };
const { values } = await deals.durations('state', range); // totalMs, avgMs, medianMs … for each state
const { transitions } = await deals.transitions('state', range); // from 'open' to 'won': 12
const totals = { sum: { op: 'sum', field: 'amount' } };
const { points } = await deals.trend({ ...range, bucket: 'week', groupBy: 'state', totals });
const { stats } = await deals.changeStats('author', range); // who changed how much
```

Filters know only the fields of the setup, and count for the document at that time. The first question reads the whole database once, later
ones only what is new. Times are those of the devices; with `confirmed` in the setup they are those of the server, and what it has not received
yet is missing. Each answer has a `coverage`: `partial` says that there is something the index does not know, such as a time before it
begins.

### Every signed change, for a log

`scanEntries` gives what was written in the order it came to this device, without contents: who signed it, when, and when a server received
it. It is for a program that keeps a log or checks what happens. Keep `next`, and go on there the next time:

```ts
let place = settings.getItem('log') ?? undefined;
for (let more = true; more; ) {
  const page = await db.scanEntries({ since: place });
  for (const entry of page.entries) console.log(entry.date, entry.kind, entry.docId, entry.by, entry.receivedAt);
  settings.setItem('log', (place = page.next));
  more = page.more;
}
```

An entry without the time of a server comes again when it has one. To pass on the documents themselves, take
[what changed](#what-changed-since).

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

**Use `edit` to change something inside of an object, a list or a text.** The table is about that. `update` replaces whole fields: if Anna and
Ben both give a new `cast`, a new list of `tags` or a new short title, one of the two versions is gone, without a word. It is right for a
date, a number, yes or no, and for a value that belongs together.

```ts
await films.create({ title: 'Sea', state: atomic('planned'), likes: counter(), released: new Date() });
```

`edit` says what changed, not how the result looks. It takes several changes at once, and either all of them are saved or none:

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
| Add a file from disk | `addFileFrom(doc, path, …)` |
| Add what is in memory | `addFile(doc, blob, …)` |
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

## Your data on the device

In short: SQLite files with SQLCipher, in a directory of your choice, with keys that the password opens.

### Where it is

Everything is in the *origin private file system* of the browser, in a directory `mindoodb` that only pages of your address can read.
People do not see it among their files. The names of the files in it are not those below, because the browser keeps a fixed set of them open; the name you
give in `create` and `open` tells tenants apart in there. "Clear site data" deletes it.

```text
team/
  account.json            the person's name and private keys, the address of the server
  keys.bag                the keys with which documents are encrypted
  data/<database>/
    docs/store.db         the documents, as a chain of changes
    attachments/store.db  files, in pieces; large ones beside it in blobs/
    *.cache               made from the documents: rows for queries, words, history
  data/views.cache        rows of views
```

A few smaller files come and go. A `.cache` can always be made again from the store.

### In which format

The files are [SQLite](https://sqlite.org), and encrypted with [SQLCipher](https://www.zetetic.net/sqlcipher/) (format 4, AES with 256
bits). Both are in the library; your app needs neither. What is in them is encrypted a second time: each document and file with AES-256-GCM
and a key of the tenant, as it goes to the server and to other people. So the server never gets a document it could read.

| File | Encrypted with |
|---|---|
| private keys in `account.json`, `keys.bag` | a key made from the password (PBKDF2 with SHA-256, 310,000 rounds, then AES-256-GCM) |
| `store.db`, `*.cache` | SQLCipher, with a key made from the person's private signing key on this device (HKDF) |
| `documents.cache` | plain SQLite, but each value in it with AES-256-GCM and a key made in the same way |
| documents and files in a store | the keys in `keys.bag` |

So the password opens the private keys, and these open everything else. Every device of a person has a signing key of its own, therefore
the files of one device are of no use on another.

Without the password somebody with the files still sees: the names of the databases, how large they are, ids of documents, the person's
name and the address of the server.

Leave the files to MindooDB. Another program that writes to them would break the chain of signed changes, and their layout may change with
a version.

### The password

```ts
await team.changePassword({ from: old, to: another });
```

This takes a moment, however much data there is, because only `account.json` and `keys.bag` are written again. The tenant stays open. If the
app is ended in the middle of it, either the old or the new password is right, never neither.

- **It is only for this device.** Each device has its own password; the others and the server do not learn of the change.
- **It protects from now on.** The keys behind the password stay the same. Who has a copy of the files from before and the old password can
  still open that copy. It does not lock out a lost device either; an administrator has to
  [remove that device](#groups-rights-and-people-who-leave).
- **Nobody can reset it.** Without the password the data on this device is lost. If others have the tenant too, delete the directory and
  join again; another device of yours can [let this one in](#another-device-of-your-own). If this was the only device,
  everything is lost, also what is on a server, because nobody else has the keys.

### Backups, and deleting it

Browsers have no backup of this data. What was synced comes back from the server after joining again.

What nobody synced is only here. If it matters, sync.

### Which databases are here, and deleting them

`databases` names the databases that this device has something of, each with the number of changes that are not on the server yet. The server
may have more. `deleteDatabase` takes one off the device, to make room or because somebody no longer needs it here:

```ts
for (const { name, unsent } of await team.databases()) console.log(name, unsent);
await team.deleteDatabase('films');
```

- **Only this device forgets it.** The server and everybody else keep the database. To delete documents for everybody, use `delete`.
- **Its files go too**, and what [drafts](#drafts) changed in it.
- **It stays away.** `sync` leaves it out from then on, until you name it there or write to it.
- **Nothing is lost by accident.** With unsent changes it fails. Sync first, or say `unsentToo`. A change that the server refused in a
  sync no longer counts as unsent.
- `directory` and `userdirectory`, which say who belongs to the tenant, cannot be deleted alone and are not in the list.

`deleteFromDevice` deletes the whole tenant here, with the keys, for example when somebody signs out:

```ts
await team.deleteFromDevice();
team.close();
```

Afterwards the device has to join again, as a new one. This fails, too, if there are unsent changes. It also fails on a device
that alone has the administrator's key, as the one that founded the tenant until `adminKey.share` was called: without the key nobody can let
others in any more. `anyway` deletes it all the same. Your own files in the directory stay.

If nobody knows the password any more, `Tenant.delete` takes the directory and needs none. It does not ask about unsent changes.
