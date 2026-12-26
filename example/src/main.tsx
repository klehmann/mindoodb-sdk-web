import { keepData, Tenant, type Database } from 'mindoodb-web';
import { useQuery } from 'mindoodb-web/react';
import { useEffect, useState, type FormEvent } from 'react';
import { createRoot } from 'react-dom/client';

type Item = { title: string; done: boolean };

const TEAM = '/team';

/** The first time it makes a tenant, later it opens the one that is here. */
async function enter(name: string, password: string): Promise<Tenant> {
  if (await Tenant.exists(TEAM)) return Tenant.open(TEAM, { password });
  const team = await Tenant.create(TEAM, { label: 'Our shopping', name, password });
  await keepData();
  return team;
}

function App() {
  const [known, setKnown] = useState<boolean>();
  const [list, setList] = useState<Database<Item>>();
  const [problem, setProblem] = useState('');
  useEffect(() => {
    Tenant.exists(TEAM).then(setKnown, (e) => setProblem(String(e.message ?? e)));
  }, []);

  if (list) return <Shopping list={list} />;
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setProblem('');
    try {
      const team = await enter(`${form.get('name')}/Home`, String(form.get('password')));
      setList(team.database<Item>('shopping'));
    } catch (e) {
      setProblem(e instanceof Error ? e.message : String(e));
    }
  };
  return (
    <>
      <h1>Shopping</h1>
      {known !== undefined && (
        <form onSubmit={submit}>
          {!known && (
            <label>
              Your name
              <input name="name" required autoComplete="name" />
            </label>
          )}
          <label>
            {known ? 'Password' : 'A new password'}
            <input name="password" type="password" required autoComplete={known ? 'current-password' : 'new-password'} />
          </label>
          <button>{known ? 'Open' : 'Start'}</button>
        </form>
      )}
      {problem && <p className="problem">{problem}</p>}
    </>
  );
}

function Shopping({ list }: { list: Database<Item> }) {
  const { rows } = useQuery(list, { sortBy: [{ field: 'done' }, { field: 'title' }] });
  const add = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const title = String(new FormData(form).get('title')).trim();
    form.reset();
    if (title) await list.create({ title, done: false });
  };
  return (
    <>
      <h1>Shopping</h1>
      <form className="add" onSubmit={add}>
        <input name="title" placeholder="What do we need?" aria-label="What do we need?" autoFocus />
        <button>Add</button>
      </form>
      <ul>
        {rows.map(({ id, fields }) => (
          <li key={id} className={fields.done ? 'done' : ''}>
            <label>
              <input type="checkbox" checked={fields.done} onChange={() => list.update(id, { done: !fields.done })} />
              <span>{fields.title}</span>
            </label>
            <button className="quiet" onClick={() => list.delete(id)} aria-label={`Remove ${fields.title}`}>
              ✕
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

createRoot(document.getElementById('app')!).render(<App />);
