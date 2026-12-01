import { useEffect, useState } from 'react';
import { useAuth } from '../lib/auth';
import { actions, useProgress } from '../lib/store';
import { SF_LABEL } from '../lib/sfProgram';
import type { SfLevel } from '../../shared/progress';
import { Badge, Card, PageHead, Progress } from '../ui';

interface Row {
  id: string; name: string; me: boolean; program: 'sf' | 'academy'; academy: { final: boolean; day1: boolean; assignments: number; exercises: number }; level: SfLevel | null; pct: Record<SfLevel, number>;
  recent: { id: string; title: string; at: number }[]; count: number; at: number;
}
const LEVELS: SfLevel[] = ['associate', 'fde', 'senior'];
const rank = (r: Row) => (r.level ? LEVELS.indexOf(r.level) + 2 : r.academy.final ? 1 : 0);
const shortDate = (t: number) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

/** The program wall. Learners opt in; only a name, their level and their milestones are ever shown. */
export function WallPage() {
  const p = useProgress();
  const auth = useAuth();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (auth.status !== 'user') return;
    // Reload after the learner changes their choice, once it has had time to save to the account.
    const t = setTimeout(() => {
      fetch('/api/wall', { credentials: 'same-origin' })
        .then(async (r) => { const j = await r.json(); if (!r.ok) throw new Error(j.error || 'Failed'); setRows(j.learners); setErr(''); })
        .catch((e) => setErr(e.message));
    }, rows ? 1800 : 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auth.status, p.profile.share]);

  const sorted = [...(rows ?? [])].sort((a, b) => rank(b) - rank(a) || b.count - a.count || b.at - a.at);

  return (
    <>
      <PageHead kicker="Learners" title="Program wall">Who is learning with you, in the Salesforce FDE program and the Claude academy, and what they have finished. Only people who chose to appear are listed.</PageHead>
      <Card>
        <div className="row spread" style={{ gap: 12 }}>
          <div style={{ flex: 1, minWidth: 220 }}>
            <b>{p.profile.share ? 'You are on the wall' : 'You are not on the wall'}</b>
            <div className="small muted">We show your name, your program and what you have finished. No email, no scores, no hours.</div>
          </div>
          <label className="row" style={{ gap: 8 }}>
            <input type="checkbox" checked={!!p.profile.share} onChange={(e) => actions.setShare(e.target.checked)} />
            <span>Show me on the wall</span>
          </label>
        </div>
      </Card>
      <div style={{ height: 16 }} />
      {err && <p className="muted">{err}</p>}
      {!rows && !err && <p className="muted">Loading...</p>}
      {rows && sorted.length === 0 && <Card><p style={{ margin: 0 }}>Nobody is on the wall yet. Be the first: turn on the switch above.</p></Card>}
      <div className="wallgrid">
        {sorted.map((r) => (
          <Card key={r.id} className={r.me ? 'wallme' : ''}>
            <div className="row spread" style={{ alignItems: 'flex-start' }}>
              <div><b>{r.name}</b>{r.me && <> <Badge tone="accent">You</Badge></>}</div>
              {r.program === 'sf'
                ? (r.level ? <Badge tone="ok">{SF_LABEL[r.level]} complete</Badge> : <Badge>In progress</Badge>)
                : (r.academy.final ? <Badge tone="ok">Final passed</Badge> : <Badge>In progress</Badge>)}
            </div>
            <div className="small muted" style={{ margin: '2px 0 8px' }}>{r.program === 'sf' ? 'Salesforce FDE program' : 'Claude academy'}</div>
            {r.program === 'sf' ? (
              <div style={{ margin: '0 0 6px' }}>
                {LEVELS.map((l) => <div key={l} className="wallbar"><span className="small">{SF_LABEL[l]}</span><Progress value={r.pct[l]} tone={r.pct[l] === 100 ? 'ok' : undefined} /><span className="small muted">{r.pct[l]}%</span></div>)}
              </div>
            ) : (
              <div className="small" style={{ margin: '0 0 6px' }}>
                <div>{r.academy.day1 ? '✓' : '○'} Day 1 proof</div>
                <div>{r.academy.final ? '✓' : '○'} Final assessment</div>
                <div className="muted">{r.academy.assignments} assignment{r.academy.assignments === 1 ? '' : 's'}, {r.academy.exercises} exercise{r.academy.exercises === 1 ? '' : 's'} done</div>
              </div>
            )}
            {r.recent.length > 0
              ? <div className="small">{r.recent.map((m) => <div key={m.id}>⭐ {m.title} <span className="muted">{shortDate(m.at)}</span></div>)}</div>
              : r.program === 'sf' ? <div className="small muted">First milestone coming up.</div> : null}
          </Card>
        ))}
      </div>
    </>
  );
}
