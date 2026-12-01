import { Fragment, useEffect, useMemo, useState, type ReactNode } from 'react';
import { modules } from '../content';
import type { ProgressData } from '../../shared/progress';
import { sanitize } from '../../shared/progress';
import { useAuth } from '../lib/auth';
import { day1Done, moduleStats, overall } from '../lib/stats';
import { SF_LEVELS } from '../lib/sfProgram';
import { requiredSfItems } from '../lib/sfPath';
import { sfLevelStats } from './Salesforce';
import { Badge, Button, Card, PageHead, Progress } from '../ui';

interface Learner { id: string; name: string; email: string; joined: number; updatedAt: number; data: ProgressData | null }

const DAY = 86_400_000;
const STALLED_DAYS = 7;
const day = (t: number) => (t ? new Date(t).toISOString().slice(0, 10) : 'never');
const ago = (t: number) => {
  if (!t) return 'never';
  const d = Math.floor((Date.now() - t) / DAY);
  return d <= 0 ? 'today' : d === 1 ? 'yesterday' : `${d} days ago`;
};

type Path = 'all' | 'sf' | 'claude';
type Status = 'all' | 'notstarted' | 'inprogress' | 'stalled' | 'finished';
type Flag = 'all' | 'yes' | 'no';
type SortKey = 'name' | 'path' | 'pct' | 'sf' | 'day1' | 'final' | 'active' | `m${number}`;

export function AdminPage() {
  const auth = useAuth();
  const [rows, setRows] = useState<Learner[] | null>(null);
  const [err, setErr] = useState('');
  const [q, setQ] = useState('');
  const [path, setPath] = useState<Path>('all');
  const [status, setStatus] = useState<Status>('all');
  const [day1, setDay1] = useState<Flag>('all');
  const [fin, setFin] = useState<Flag>('all');
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'active', dir: -1 });
  const [open, setOpen] = useState<Set<string>>(new Set());

  const load = () => {
    setErr('');
    fetch('/api/admin/cohort', { credentials: 'same-origin' })
      .then(async (r) => { const j = await r.json(); if (!r.ok) throw new Error(j.error || 'Failed'); setRows(j.learners); })
      .catch((e) => setErr(e.message));
  };
  useEffect(() => { if (auth.status === 'user') load(); }, [auth.status]);

  const table = useMemo(() => (rows ?? []).map((l) => {
    const p = sanitize(l.data);
    const o = overall(p);
    const sf = !!p.profile.sf;
    const req = requiredSfItems();
    const sfDone = req.filter((i) => p.sf[i.id]?.done).length;
    const final = !!p.final?.passed;
    const stalled = o.pct > 0 && !final && (!l.updatedAt || Date.now() - l.updatedAt >= STALLED_DAYS * DAY);
    const state: Status = final ? 'finished' : o.pct === 0 ? 'notstarted' : stalled ? 'stalled' : 'inprogress';
    return {
      ...l, pct: o.pct, day1: day1Done(p), final, sf, sfDone, sfTotal: req.length, state,
      sfPct: req.length ? Math.round((sfDone / req.length) * 100) : 0,
      sfLevels: SF_LEVELS.map((lv) => sfLevelStats(p, lv).pct),
      mods: modules.map((m) => moduleStats(p, m).pct),
      active: l.updatedAt,
    };
  }), [rows]);

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = table.filter((r) =>
      (!needle || r.name.toLowerCase().includes(needle) || r.email.toLowerCase().includes(needle)) &&
      (path === 'all' || (path === 'sf') === r.sf) &&
      (status === 'all' || r.state === status) &&
      (day1 === 'all' || (day1 === 'yes') === r.day1) &&
      (fin === 'all' || (fin === 'yes') === r.final));
    const val = (r: (typeof table)[number]): number | string => {
      switch (sort.key) {
        case 'name': return r.name.toLowerCase();
        case 'path': return r.sf ? 1 : 0;
        case 'pct': return r.pct;
        case 'sf': return r.sf ? r.sfPct : -1;
        case 'day1': return r.day1 ? 1 : 0;
        case 'final': return r.final ? 1 : 0;
        case 'active': return r.active;
        default: return r.mods[Number(sort.key.slice(1))] ?? 0;
      }
    };
    return [...list].sort((a, b) => {
      const x = val(a), y = val(b);
      return (x < y ? -1 : x > y ? 1 : a.name.localeCompare(b.name)) * sort.dir;
    });
  }, [table, q, path, status, day1, fin, sort]);

  if (auth.status !== 'user') return <PageHead title="Cohort progress">Sign in with an admin account to see this page.</PageHead>;
  if (err) return <PageHead title="Cohort progress">{err === 'Admins only' ? 'Your account is not an admin. Ask for your email to be added to ADMIN_EMAILS.' : err}</PageHead>;
  if (!rows) return <PageHead title="Cohort progress">Loading...</PageHead>;

  const anyFilter = !!q || path !== 'all' || status !== 'all' || day1 !== 'all' || fin !== 'all';
  const clear = () => { setQ(''); setPath('all'); setStatus('all'); setDay1('all'); setFin('all'); };
  const sortBy = (key: SortKey) => setSort((s) => (s.key === key ? { key, dir: (-s.dir) as 1 | -1 } : { key, dir: key === 'name' ? 1 : -1 }));
  const toggle = (id: string) => setOpen((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const Th = ({ k, children }: { k: SortKey; children: ReactNode }) => (
    <th aria-sort={sort.key === k ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}>
      <button type="button" className="admsort" onClick={() => sortBy(k)}>{children}{sort.key === k ? (sort.dir === 1 ? ' ▲' : ' ▼') : ''}</button>
    </th>
  );

  const csv = () => {
    const head = ['name', 'email', 'joined', 'last_active', 'path', 'status', 'overall_pct', 'day1_proof', 'final_passed', 'sf_items_done', 'sf_items_total', 'sf_pct', ...SF_LEVELS.map((lv) => `sf_${lv.id}_pct`), ...modules.map((m) => `m${m.number}_pct`)];
    const q2 = (v: string | number | boolean) => `"${String(v).replace(/"/g, '""')}"`;
    const lines = [head.join(','), ...shown.map((r) => [r.name, r.email, day(r.joined), day(r.active), r.sf ? 'Salesforce FDE' : 'Claude academy', r.state, r.pct, r.day1, r.final, r.sf ? r.sfDone : '', r.sf ? r.sfTotal : '', r.sf ? r.sfPct : '', ...r.sfLevels.map((v) => (r.sf ? v : '')), ...r.mods].map(q2).join(','))];
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }));
    a.download = `academy-cohort-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

  const sfRows = shown.filter((r) => r.sf);
  const sfAvg = sfRows.length ? Math.round(sfRows.reduce((a, r) => a + r.sfPct, 0) / sfRows.length) : 0;
  const avg = shown.length ? Math.round(shown.reduce((a, r) => a + r.pct, 0) / shown.length) : 0;
  const count = (s: Status) => table.filter((r) => r.state === s).length;
  const chip = (label: string, s: Status) => (
    <button type="button" className={`admchip${status === s ? ' on' : ''}`} onClick={() => setStatus(status === s ? 'all' : s)}>{label} <b>{count(s)}</b></button>
  );

  return (
    <>
      <PageHead kicker="Admin" title="Cohort progress">Find a learner, filter by program and status, sort any column, and open a row for the detail.</PageHead>

      <div className="grid c3" style={{ marginBottom: 16 }}>
        <Card><b>{shown.length !== table.length ? 'Learners shown' : 'Learners'}</b><p className="stat"><b>{shown.length}</b>{shown.length !== table.length && <span className="small muted"> of {table.length}</span>} <span className="small muted">average progress {avg}%</span></p></Card>
        <Card><b>On the Salesforce FDE program</b><p className="stat"><b>{sfRows.length}</b> <span className="small muted">average Salesforce progress {sfAvg}%</span></p></Card>
        <Card><b>Day 1 proof done</b><p className="stat"><b>{shown.filter((r) => r.day1).length}</b> <span className="small muted">final passed {shown.filter((r) => r.final).length}</span></p></Card>
      </div>

      <div className="admchips">
        {chip('Not started', 'notstarted')}
        {chip('In progress', 'inprogress')}
        {chip(`Stalled ${STALLED_DAYS}+ days`, 'stalled')}
        {chip('Finished', 'finished')}
      </div>

      <div className="admbar">
        <input type="text" placeholder="Search name or email" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search learners" />
        <select value={path} onChange={(e) => setPath(e.target.value as Path)} aria-label="Program">
          <option value="all">All programs</option><option value="sf">Salesforce FDE</option><option value="claude">Claude academy only</option>
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value as Status)} aria-label="Status">
          <option value="all">Any status</option><option value="notstarted">Not started</option><option value="inprogress">In progress</option><option value="stalled">Stalled {STALLED_DAYS}+ days</option><option value="finished">Finished</option>
        </select>
        <select value={day1} onChange={(e) => setDay1(e.target.value as Flag)} aria-label="Day 1 proof">
          <option value="all">Day 1: any</option><option value="yes">Day 1 done</option><option value="no">Day 1 open</option>
        </select>
        <select value={fin} onChange={(e) => setFin(e.target.value as Flag)} aria-label="Final exam">
          <option value="all">Final: any</option><option value="yes">Final passed</option><option value="no">Final open</option>
        </select>
        {anyFilter && <Button variant="ghost" size="sm" onClick={clear}>Clear filters</Button>}
        <span className="admspacer" />
        <Button size="sm" variant="ghost" onClick={load}>Refresh</Button>
        <Button size="sm" onClick={csv}>Download CSV ({shown.length})</Button>
      </div>

      {shown.length === 0 ? (
        <Card><p style={{ margin: 0 }}>No learners match these filters. <button type="button" className="admsort" onClick={clear}>Clear filters</button></p></Card>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table className="tbl admtable" style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ textAlign: 'left' }}>
                <Th k="name">Learner</Th><Th k="path">Path</Th><Th k="pct">Overall</Th><Th k="sf">Salesforce</Th><Th k="day1">Day 1</Th><Th k="final">Final</Th>
                {modules.map((m, i) => <Th key={m.id} k={`m${i}`}>M{m.number}</Th>)}
                <Th k="active">Last active</Th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r, ri) => (
                <Fragment key={r.id}>
                  <tr className="admrow" style={{ borderTop: '1px solid var(--border)', ['--i' as string]: Math.min(ri, 14) }} onClick={() => toggle(r.id)}>
                    <td>
                      <button type="button" className="admsort" aria-expanded={open.has(r.id)} aria-label={`${open.has(r.id) ? 'Hide' : 'Show'} detail for ${r.name}`} onClick={(e) => { e.stopPropagation(); toggle(r.id); }}><span className={`admchev${open.has(r.id) ? ' open' : ''}`} aria-hidden="true">▸</span></button>{' '}
                      <b>{r.name}</b>
                      {r.state === 'stalled' && <> <Badge tone="warn">Stalled</Badge></>}
                      <div className="small muted">{r.email}</div>
                    </td>
                    <td>{r.sf ? <Badge tone="ok">Salesforce FDE</Badge> : <Badge>Claude academy</Badge>}</td>
                    <td style={{ minWidth: 110 }}><Progress value={r.pct} /> <span className="small">{r.pct}%</span></td>
                    <td style={{ minWidth: 130 }}>{r.sf ? <><Progress value={r.sfPct} /> <span className="small">{r.sfDone} of {r.sfTotal}, {r.sfPct}%</span></> : <span className="small muted">Not on the program</span>}</td>
                    <td>{r.day1 ? <Badge tone="ok">Done</Badge> : <Badge>Open</Badge>}</td>
                    <td>{r.final ? <Badge tone="ok">Passed</Badge> : <Badge>Open</Badge>}</td>
                    {r.mods.map((v, i) => <td key={i} className="small admheat" style={{ ['--p' as string]: v / 100 }}>{v}%</td>)}
                    <td className="small muted" title={day(r.active)}>{ago(r.active)}</td>
                  </tr>
                  {open.has(r.id) && (
                    <tr className="admdetail">
                      <td colSpan={7 + modules.length}>
                        <div className="admdetailgrid">
                          <div><b>Joined</b><div className="small">{day(r.joined)}</div><b>Last active</b><div className="small">{day(r.active)} ({ago(r.active)})</div></div>
                          <div>
                            <b>Salesforce levels</b>
                            {r.sf ? SF_LEVELS.map((lv, i) => <div key={lv.id} className="small">{lv.title}: {r.sfLevels[i]}%</div>) : <div className="small muted">Not on the program</div>}
                          </div>
                          <div>
                            <b>Modules</b>
                            <div className="small">{modules.map((m, i) => <span key={m.id} style={{ marginRight: 10 }}>M{m.number} {r.mods[i]}%</span>)}</div>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
