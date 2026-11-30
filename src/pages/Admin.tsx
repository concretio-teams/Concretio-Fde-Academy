import { useEffect, useMemo, useState } from 'react';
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

const day = (t: number) => (t ? new Date(t).toISOString().slice(0, 10) : 'never');

export function AdminPage() {
  const auth = useAuth();
  const [rows, setRows] = useState<Learner[] | null>(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (auth.status !== 'user') return;
    fetch('/api/admin/cohort', { credentials: 'same-origin' })
      .then(async (r) => { const j = await r.json(); if (!r.ok) throw new Error(j.error || 'Failed'); setRows(j.learners); })
      .catch((e) => setErr(e.message));
  }, [auth.status]);

  const table = useMemo(() => (rows ?? []).map((l) => {
    const p = sanitize(l.data);
    const o = overall(p);
    const sf = !!p.profile.sf;
    const req = requiredSfItems();
    const sfDone = req.filter((i) => p.sf[i.id]?.done).length;
    return {
      ...l, pct: o.pct, sf, sfDone, sfTotal: req.length, sfPct: req.length ? Math.round((sfDone / req.length) * 100) : 0,
      sfLevels: SF_LEVELS.map((lv) => sfLevelStats(p, lv).pct), day1: day1Done(p), final: !!p.final?.passed,
      mods: modules.map((m) => moduleStats(p, m).pct),
      active: l.updatedAt,
    };
  }), [rows]);

  if (auth.status !== 'user') return <PageHead title="Cohort progress">Sign in with an admin account to see this page.</PageHead>;
  if (err) return <PageHead title="Cohort progress">{err === 'Admins only' ? 'Your account is not an admin. Ask for your email to be added to ADMIN_EMAILS.' : err}</PageHead>;
  if (!rows) return <PageHead title="Cohort progress">Loading...</PageHead>;

  const csv = () => {
    const head = ['name', 'email', 'joined', 'last_active', 'path', 'overall_pct', 'day1_proof', 'final_passed', 'sf_items_done', 'sf_items_total', 'sf_pct', ...SF_LEVELS.map((lv) => `sf_${lv.id}_pct`), ...modules.map((m) => `m${m.number}_pct`)];
    const q = (v: string | number | boolean) => `"${String(v).replace(/"/g, '""')}"`;
    const lines = [head.join(','), ...table.map((r) => [r.name, r.email, day(r.joined), day(r.active), r.sf ? 'Salesforce FDE' : 'Claude academy', r.pct, r.day1, r.final, r.sf ? r.sfDone : '', r.sf ? r.sfTotal : '', r.sf ? r.sfPct : '', ...r.sfLevels.map((v) => (r.sf ? v : '')), ...r.mods].map(q).join(','))];
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }));
    a.download = `academy-cohort-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

  const sfRows = table.filter((r) => r.sf);
  const sfAvg = sfRows.length ? Math.round(sfRows.reduce((a, r) => a + r.sfPct, 0) / sfRows.length) : 0;
  const avg = table.length ? Math.round(table.reduce((a, r) => a + r.pct, 0) / table.length) : 0;
  return (
    <>
      <PageHead kicker="Admin" title="Cohort progress">Who has started, who is on the Salesforce FDE program, who has done the Day 1 proof, and who has passed the final.</PageHead>
      <div className="grid c3" style={{ marginBottom: 16 }}>
        <Card><b>Learners</b><p className="stat"><b>{table.length}</b></p></Card>
        <Card><b>On the Salesforce FDE program</b><p className="stat"><b>{sfRows.length}</b> <span className="small muted">average Salesforce progress {sfAvg}%</span></p></Card>
        <Card><b>Day 1 proof done</b><p className="stat"><b>{table.filter((r) => r.day1).length}</b></p></Card>
        <Card><b>Final passed</b><p className="stat"><b>{table.filter((r) => r.final).length}</b> <span className="small muted">average progress {avg}%</span></p></Card>
      </div>
      <div className="row" style={{ marginBottom: 10 }}><Button onClick={csv}>Download CSV</Button></div>
      <div style={{ overflowX: 'auto' }}>
        <table className="tbl" style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead><tr style={{ textAlign: 'left' }}><th>Learner</th><th>Path</th><th>Overall</th><th>Salesforce</th><th>Day 1</th><th>Final</th>{modules.map((m) => <th key={m.id}>M{m.number}</th>)}<th>Last active</th></tr></thead>
          <tbody>
            {table.map((r) => (
              <tr key={r.id} style={{ borderTop: '1px solid var(--border)' }}>
                <td><b>{r.name}</b><div className="small muted">{r.email}</div></td>
                <td>{r.sf ? <Badge tone="ok">Salesforce FDE</Badge> : <Badge>Claude academy</Badge>}</td>
                <td style={{ minWidth: 110 }}><Progress value={r.pct} /> <span className="small">{r.pct}%</span></td>
                <td style={{ minWidth: 150 }}>{r.sf ? <><Progress value={r.sfPct} /> <span className="small">{r.sfDone} of {r.sfTotal} items, {r.sfPct}%</span><div className="small muted">{SF_LEVELS.map((lv, i) => `${lv.title.replace('FDE ', '')} ${r.sfLevels[i]}%`).join(' | ')}</div></> : <span className="small muted">Not on the program</span>}</td>
                <td>{r.day1 ? <Badge tone="ok">Done</Badge> : <Badge>Open</Badge>}</td>
                <td>{r.final ? <Badge tone="ok">Passed</Badge> : <Badge>Open</Badge>}</td>
                {r.mods.map((v, i) => <td key={i} className="small">{v}%</td>)}
                <td className="small muted">{day(r.active)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
