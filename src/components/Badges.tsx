import { ALL_BADGES, earnedMilestones } from '../../shared/milestones';
import { href } from '../lib/router';
import type { Progress } from '../lib/store';

/** The Salesforce badge shelf: earned badges are lit, the rest are shown so the learner can see what is next. */
export function SfBadges({ p }: { p: Progress }) {
  const got = new Map(earnedMilestones(p).map((e) => [e.def.id, e.at]));
  return (
    <div className="sfbadges">
      {ALL_BADGES.map((b) => {
        const at = got.get(b.id);
        const inner = (
          <>
            <span className="sfbicon" aria-hidden>{at ? (b.kind !== 'badge' ? '🏆' : '⭐') : '🔒'}</span>
            <span className="sfbtext"><b>{b.title}</b><small>{at ? `Earned ${new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}` : b.desc}</small></span>
          </>
        );
        return b.cert && at
          ? <a key={b.id} className="sfbadge got" href={href('certificate', b.cert)} title="Open certificate">{inner}</a>
          : <div key={b.id} className={`sfbadge${at ? ' got' : ''}`}>{inner}</div>;
      })}
    </div>
  );
}
