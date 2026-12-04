import { useEffect, useMemo, useState } from 'react';
import { roleOf, useAuth, type Role } from '../lib/auth';
import { Button, PageHead } from '../ui';

interface Person { id: string; name: string; email: string; joined: number; lastActive: number; role: Role; managerId: string | null; pinned: boolean }
type Tab = 'members' | 'teams' | 'roles';

const ROLE_LABEL: Record<Role, string> = { admin: 'Admin', manager: 'Manager', learner: 'Learner' };
const DAY = 86_400_000;

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || '?';
const dateOf = (t: number) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
function lastSeen(t: number): { text: string; old: boolean } {
  if (!t) return { text: 'Never', old: true };
  const d = new Date(t), now = new Date();
  const time = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  if (d.toDateString() === now.toDateString()) return { text: `Today, ${time}`, old: false };
  if (d.toDateString() === new Date(now.getTime() - DAY).toDateString()) return { text: 'Yesterday', old: false };
  return { text: dateOf(t), old: Date.now() - t > 14 * DAY };
}

async function patch(url: string, body: unknown): Promise<string | null> {
  try {
    const r = await fetch(url, { method: 'PATCH', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (r.ok) return null;
    const j = await r.json().catch(() => ({}));
    return j.error || 'Could not save';
  } catch {
    return 'The server is not reachable';
  }
}

const CAPS: [string, boolean, boolean, boolean][] = [
  ['Take courses, quizzes and exercises', true, true, true],
  ['See own progress and profile', true, true, true],
  ['See progress of direct reports (My team)', true, true, false],
  ['See progress of everyone (Cohort)', true, false, false],
  ['Change roles and set teams', true, false, false],
];

// Admins manage members here: roles on the Members tab, who reports to whom on the Teams tab.
// The server checks every change again; this page only offers what an admin may do.
export function UsersPage() {
  const auth = useAuth();
  const [people, setPeople] = useState<Person[] | null>(null);
  const [err, setErr] = useState('');
  const [note, setNote] = useState<{ text: string; bad: boolean } | null>(null);
  const [tab, setTab] = useState<Tab>('members');
  const [q, setQ] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | Role>('all');

  const load = () => {
    setErr('');
    fetch('/api/admin/users', { credentials: 'same-origin' })
      .then(async (r) => { const j = await r.json(); if (!r.ok) throw new Error(j.error || 'Failed'); setPeople(j.users); })
      .catch((e) => setErr(e.message));
  };
  useEffect(() => { if (auth.status === 'user') load(); }, [auth.status]);

  const byId = useMemo(() => new Map((people ?? []).map((p) => [p.id, p])), [people]);
  const managers = useMemo(() => (people ?? []).filter((p) => p.role !== 'learner').sort((a, b) => a.name.localeCompare(b.name)), [people]);
  const shown = useMemo(() => {
    const n = q.trim().toLowerCase();
    return (people ?? [])
      .filter((p) => (roleFilter === 'all' || p.role === roleFilter) && (!n || p.name.toLowerCase().includes(n) || p.email.toLowerCase().includes(n)))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [people, q, roleFilter]);

  const title = 'Members and roles';
  if (auth.status !== 'user') return <PageHead title={title}>Sign in with an admin account to see this page.</PageHead>;
  if (roleOf(auth.user) !== 'admin' || err === 'Admins only') return <PageHead title={title}>This page is for admins only.</PageHead>;
  if (err) return <PageHead title={title}>{err}</PageHead>;
  if (!people) return <PageHead title={title}>Loading...</PageHead>;

  const setRole = async (p: Person, role: Role) => {
    const e = await patch(`/api/admin/users/${encodeURIComponent(p.id)}/role`, { role });
    setNote({ text: e ?? `${p.name} is now ${ROLE_LABEL[role].toLowerCase()}.`, bad: !!e });
    if (!e) setPeople((all) => all && all.map((x) => (x.id === p.id ? { ...x, role } : x)));
  };
  const setManager = async (p: Person, managerId: string | null) => {
    const e = await patch(`/api/admin/users/${encodeURIComponent(p.id)}/manager`, { managerId });
    setNote({ text: e ?? (managerId ? `${p.name} now reports to ${byId.get(managerId)?.name}.` : `${p.name} has no manager.`), bad: !!e });
    if (!e) setPeople((all) => all && all.map((x) => (x.id === p.id ? { ...x, managerId } : x)));
  };
  const who = (p: Person) => (
    <div className="mbrwho">
      <span className="mbravatar" aria-hidden="true">{initials(p.name)}</span>
      <span><b>{p.name}{p.id === auth.user?.id && <span className="muted"> (you)</span>}</b><small>{p.email}</small></span>
    </div>
  );
  const tabBtn = (t: Tab, label: string, count?: number) => (
    <button type="button" role="tab" aria-selected={tab === t} className={`mbrtab${tab === t ? ' on' : ''}`} onClick={() => setTab(t)}>
      {label}{count !== undefined && <span className="mbrcount">{count}</span>}
    </button>
  );
  const filters = (
    <div className="admbar">
      <input type="text" placeholder="Search name or email" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search members" />
      <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value as 'all' | Role)} aria-label="Role">
        <option value="all">All members</option><option value="admin">Admins</option><option value="manager">Managers</option><option value="learner">Learners</option>
      </select>
      <span className="admspacer" />
      <Button size="sm" variant="ghost" onClick={load}>Refresh</Button>
    </div>
  );

  return (
    <div className="admwide">
      <PageHead title={title}>Who is on the platform and what they can do. The one place members are managed.</PageHead>

      <div className="mbrtabs" role="tablist">
        {tabBtn('members', 'Members', people.length)}
        {tabBtn('teams', 'Teams', managers.filter((m) => m.role === 'manager').length)}
        {tabBtn('roles', 'Roles')}
      </div>

      {note && <p className={`small ${note.bad ? 'warnText' : 'muted'}`} role="status">{note.text}</p>}

      {tab === 'members' && (<>
        {filters}
        {shown.length === 0 ? <div className="admempty">No one matches this search.</div> : (
          <div className="admtablewrap">
            <table className="admtable mbrtable">
              <thead><tr><th>Member</th><th>Role</th><th>Last active</th><th>Joined</th></tr></thead>
              <tbody>
                {shown.map((p) => {
                  const seen = lastSeen(p.lastActive);
                  const locked = p.pinned || p.id === auth.user?.id;
                  return (
                    <tr key={p.id}>
                      <td>{who(p)}</td>
                      <td>
                        {locked
                          ? <span title={p.pinned ? 'Admin through ADMIN_EMAILS' : 'You cannot change your own role'}>{ROLE_LABEL[p.role]}</span>
                          : <select className="mbrrole" value={p.role} onChange={(e) => void setRole(p, e.target.value as Role)} aria-label={`Role for ${p.name}`}>
                              <option value="learner">Learner</option><option value="manager">Manager</option><option value="admin">Admin</option>
                            </select>}
                      </td>
                      <td className={seen.old ? 'mbrold' : ''}>{seen.text}</td>
                      <td>{dateOf(p.joined)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </>)}

      {tab === 'teams' && (<>
        <p className="muted">A manager sees the progress of the people who report to them on their My team page. Make someone a Manager on the Members tab first, then pick who reports to them here.</p>
        {filters}
        <div className="admtablewrap">
          <table className="admtable mbrtable teamtable">
            <thead><tr><th>Member</th><th>Role</th><th>Reports to</th><th>Direct reports</th></tr></thead>
            <tbody>
              {shown.map((p) => {
                const reports = people.filter((x) => x.managerId === p.id).length;
                return (
                  <tr key={p.id}>
                    <td>{who(p)}</td>
                    <td>{ROLE_LABEL[p.role]}</td>
                    <td>
                      <select className="mbrrole" value={p.managerId ?? ''} onChange={(e) => void setManager(p, e.target.value || null)} aria-label={`Manager for ${p.name}`}>
                        <option value="">No manager</option>
                        {managers.filter((m) => m.id !== p.id).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                        {p.managerId && !managers.some((m) => m.id === p.managerId) && <option value={p.managerId}>{byId.get(p.managerId)?.name ?? 'Unknown'} (not a manager)</option>}
                      </select>
                    </td>
                    <td>{p.role === 'learner' ? <span className="muted">None</span> : reports}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </>)}

      {tab === 'roles' && (
        <div className="admtablewrap">
          <table className="admtable mbrtable roletable">
            <thead><tr><th>What they can do</th><th>Admin</th><th>Manager</th><th>Learner</th></tr></thead>
            <tbody>
              {CAPS.map(([what, ...on]) => (
                <tr key={what}><td>{what}</td>{on.map((v, i) => <td key={i} className={v ? 'mbryes' : 'muted'}>{v ? 'Yes' : 'No'}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
