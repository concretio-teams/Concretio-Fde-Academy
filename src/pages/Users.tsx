import { useEffect, useMemo, useState } from 'react';
import { roleOf, useAuth, type Role } from '../lib/auth';
import { Badge, Button, PageHead } from '../ui';

interface Person { id: string; name: string; email: string; joined: number; role: Role; managerId: string | null; pinned: boolean }

const ROLE_LABEL: Record<Role, string> = { admin: 'Admin', manager: 'Manager', learner: 'Learner' };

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

// Admins set each person's role and manager here. The server checks every change again.
export function UsersPage() {
  const auth = useAuth();
  const [people, setPeople] = useState<Person[] | null>(null);
  const [err, setErr] = useState('');
  const [note, setNote] = useState<{ id: string; text: string; bad: boolean } | null>(null);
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

  if (auth.status !== 'user') return <PageHead title="Users and roles">Sign in with an admin account to see this page.</PageHead>;
  if (roleOf(auth.user) !== 'admin' || err === 'Admins only') return <PageHead title="Users and roles">This page is for admins only.</PageHead>;
  if (err) return <PageHead title="Users and roles">{err}</PageHead>;
  if (!people) return <PageHead title="Users and roles">Loading...</PageHead>;

  const setRole = async (p: Person, role: Role) => {
    const e = await patch(`/api/admin/users/${encodeURIComponent(p.id)}/role`, { role });
    setNote({ id: p.id, text: e ?? `${p.name} is now ${ROLE_LABEL[role].toLowerCase()}`, bad: !!e });
    if (!e) setPeople((all) => all && all.map((x) => (x.id === p.id ? { ...x, role } : x)));
  };
  const setManager = async (p: Person, managerId: string | null) => {
    const e = await patch(`/api/admin/users/${encodeURIComponent(p.id)}/manager`, { managerId });
    setNote({ id: p.id, text: e ?? (managerId ? `${p.name} now reports to ${byId.get(managerId)?.name}` : `${p.name} has no manager`), bad: !!e });
    if (!e) setPeople((all) => all && all.map((x) => (x.id === p.id ? { ...x, managerId } : x)));
  };
  const count = (r: Role) => people.filter((p) => p.role === r).length;

  return (
    <div className="admwide">
      <PageHead kicker="Admin" title="Users and roles">Set each person's role and manager. Learners take courses, managers also see their direct reports, admins manage everything. Changes apply on the person's next page load.</PageHead>

      <div className="admtiles">
        <div className="admtile"><span>People</span><b>{people.length}</b></div>
        <div className="admtile"><span>Admins</span><b>{count('admin')}</b></div>
        <div className="admtile"><span>Managers</span><b>{count('manager')}</b></div>
        <div className="admtile"><span>Learners</span><b>{count('learner')}</b></div>
      </div>

      <div className="admbar">
        <input type="text" placeholder="Search name or email" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search people" />
        <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value as 'all' | Role)} aria-label="Role">
          <option value="all">All roles</option><option value="admin">Admins</option><option value="manager">Managers</option><option value="learner">Learners</option>
        </select>
        <span className="admspacer" />
        <Button size="sm" variant="ghost" onClick={load}>Refresh</Button>
      </div>

      {note && <p className={`small ${note.bad ? 'warnText' : 'muted'}`} role="status">{note.text}</p>}

      {shown.length === 0 ? (
        <div className="admempty">No one matches this search.</div>
      ) : (
        <div className="admtablewrap">
          <table className="admtable usertable">
            <thead><tr><th>Person</th><th>Role</th><th>Manager</th><th>Reports</th></tr></thead>
            <tbody>
              {shown.map((p) => {
                const reports = people.filter((x) => x.managerId === p.id).length;
                const self = p.id === auth.user?.id;
                return (
                  <tr key={p.id}>
                    <td className="admwho">
                      <b>{p.name}</b>{self && <> <Badge>You</Badge></>}
                      <span className="small muted" style={{ display: 'block' }}>{p.email}</span>
                    </td>
                    <td>
                      <select value={p.role} disabled={p.pinned || self} onChange={(e) => void setRole(p, e.target.value as Role)} aria-label={`Role for ${p.name}`}
                        title={p.pinned ? 'Admin through ADMIN_EMAILS' : self ? 'You cannot change your own role' : undefined}>
                        <option value="learner">Learner</option><option value="manager">Manager</option><option value="admin">Admin</option>
                      </select>
                      {p.pinned && <span className="small muted" style={{ display: 'block' }}>Set by ADMIN_EMAILS</span>}
                    </td>
                    <td>
                      <select value={p.managerId ?? ''} onChange={(e) => void setManager(p, e.target.value || null)} aria-label={`Manager for ${p.name}`}>
                        <option value="">No manager</option>
                        {managers.filter((m) => m.id !== p.id).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                        {p.managerId && !managers.some((m) => m.id === p.managerId) && <option value={p.managerId}>{byId.get(p.managerId)?.name ?? 'Unknown'} (not a manager)</option>}
                      </select>
                    </td>
                    <td>{p.role === 'learner' ? <span className="small muted">None</span> : reports}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
