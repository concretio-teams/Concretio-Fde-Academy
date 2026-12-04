import { Fragment, memo, useState } from 'react';
import { roleOf, useAuth } from '../lib/auth';
import { href } from '../lib/router';
import { PAGES } from '../lib/search';
import { nextAction, overall } from '../lib/stats';
import { actions, streak, useProgress } from '../lib/store';
import { Icon, type IconName } from '../ui/icons';
import { modKey, setSearchOpen } from './SearchPalette';
import { TreeButton } from './Tree';
import { ProfileMenu } from './ProfileMenu';
import { useMenuCourses } from '../pages/Courses';
import { isFdeRoute } from '../lib/fde';

const BASE = import.meta.env.BASE_URL;
export const LOGO_FULL = `${BASE}brand/concretio-logo-white.webp`;
export const LOGO_MARK = `${BASE}brand/concretio-balloon.webp`;

const ICON: Record<string, IconName> = {
  '': 'home', fde: 'grid', start: 'flag', journey: 'route', salesforce: 'award', wall: 'flag', tiers: 'award', setup: 'pencil', path: 'list', resources: 'book', glossary: 'list',
  playground: 'play', knowledge: 'help', assignments: 'pencil', final: 'award', progress: 'chart',
};

// Same pages as search, grouped the way a learner thinks: learn it, practice it, prove it.
const SECTIONS: [string, string[]][] = [
  ['Learn', ['start', 'fde', 'journey', 'salesforce', 'wall', 'tiers', 'path', 'resources', 'glossary', 'setup']],
  ['Practice', ['playground', 'knowledge', 'assignments']],
  ['Prove', ['final', 'progress']],
];
// What a first-time visitor sees. Everything else is one click away under "More pages".
const CORE = new Set(['start', 'fde', 'journey', 'resources', 'glossary', 'playground']);
const MORE_KEY = 'cca-nav-more';
const labelOf = (k: string) => PAGES.find((p) => p[0] === k)?.[1] ?? k;

interface Props {
  active: string; // key of the highlighted page, updates immediately on click
  /** Second part of the route, for example the course link in #/courses/onboarding. */
  activeSub?: string;
  open: boolean; // mobile drawer
  collapsed: boolean;
  /** The sidebar is unlocked (collapsed to a rail) but open for now because the pointer is over it. */
  peeking?: boolean;
  onToggleCollapsed: () => void;
  onPeek?: (on: boolean) => void;
  onHelp: () => void;
}

function SidebarView({ active, activeSub, open, collapsed, peeking = false, onToggleCollapsed, onPeek, onHelp }: Props) {
  const p = useProgress();
  const auth = useAuth();
  const o = overall(p);
  const st = streak(p.days);
  const next = nextAction(p);
  const dark = p.theme === 'dark';
  const [more, setMore] = useState(() => { try { return localStorage.getItem(MORE_KEY) === '1'; } catch { return false; } });
  const toggleMore = () => setMore((m) => { const n = !m; try { localStorage.setItem(MORE_KEY, n ? '1' : '0'); } catch { /* ignore */ } return n; });
  const career = p.profile.goal === 'career';
  const visible = (k: string) => {
    if (k === 'start') return !started || active === 'start';
    if (k === 'setup') return auth.status === 'user' && (more || active === 'setup');
    if (k === 'salesforce') return !!p.profile.sf || p.profile.all || active === 'salesforce';
    if (k === 'wall') return !!p.profile.sf || more || active === 'wall';
    if (k === 'tiers') return career || more || active === 'tiers';
    return CORE.has(k) || more || active === k;
  };
  // "Start here" is for the first visit only. Once a level is picked or a lesson opened it only adds noise.
  const inFde = isFdeRoute(active);
  const listed = useMenuCourses(auth.status === 'user');
  const courses = listed.length ? listed : [{ id: 'fde', slug: 'fde', title: 'FDE Program', builtin: true }];
  const started = !!p.track || Object.keys(p.lessonsViewed).length > 0 || o.done > 0;
  return (
    <aside className={`sidebar ${open ? 'open' : ''}`} aria-label="Main navigation" onMouseEnter={() => onPeek?.(true)} onMouseLeave={() => onPeek?.(false)}>
      <div className="brand">
        <a href="#/" className="brandlink" aria-label="Concretio Academy, home">
          <img className="logo-full" src={LOGO_FULL} alt="Concretio" height={26} />
          <img className="logo-mark" src={LOGO_MARK} alt="Concretio" width={30} height={30} />
        </a>
        <button className="iconbtn collapse-btn" onClick={onToggleCollapsed}
          aria-label={collapsed || peeking ? 'Lock the sidebar open' : 'Unlock: collapse the sidebar, open it on hover'}
          title={collapsed || peeking ? 'Lock the sidebar open ([)' : 'Collapse; it opens when you hover ([)'}>
          <Icon name={collapsed || peeking ? 'chevronsRight' : 'chevronsLeft'} />
        </button>
      </div>
      <div className="product lbl">Concretio Academy</div>

      <button className="searchbtn" onClick={() => setSearchOpen(true)} title={`Search (${modKey} K)`}>
        <Icon name="search" /><span className="lbl">Search</span><kbd className="lbl">{modKey} K</kbd>
      </button>

      {inFde && (
        <>
          <a className="continue" href={next.href} title={`${next.label}: ${next.why}`}>
            <span className="lbl"><small>{next.verb}</small><b>{next.target}</b></span>
            <Icon name="arrow" />
          </a>
          <TreeButton />
        </>
      )}

      <nav className="nav" aria-label="Pages">
        <div className="navgroup">
          <a href="#/" className={active === '' ? 'active' : ''} title="Home: all your courses" aria-current={active === '' ? 'page' : undefined}>
            <Icon name="home" /><span className="lbl">Home</span>
          </a>
        </div>
        <div className="navgroup">
          <div className="navhead lbl">My courses</div>
          {courses.map((c) => {
            const on = c.builtin ? inFde : active === 'courses' && activeSub === c.slug;
            return (
              <Fragment key={c.id}>
              <a href={c.builtin ? '#/fde' : href('courses', c.slug)} className={`${on ? 'incourse' : ''}${on && !c.builtin ? ' active' : ''}`} title={c.title} aria-current={on && !c.builtin ? 'page' : undefined}>
                <Icon name={c.builtin ? 'award' : 'book'} /><span className="lbl">{c.builtin ? 'FDE Program' : shortTitle(c.title)}</span>
              </a>
            {c.builtin && inFde && <div className="fdenav">
        {SECTIONS.map(([title, keys]) => ({ title, keys: keys.filter(visible) })).filter((s) => s.keys.length > 0).map(({ title, keys }) => (
          <div key={title} className="navgroup">
            <div className="navhead lbl">{title}</div>
            {keys.map((k) => (
              <a key={k} href={k ? href(k) : '#/'} className={active === k ? 'active' : ''} title={labelOf(k)} aria-current={active === k ? 'page' : undefined}>
                <Icon name={ICON[k] ?? 'list'} /><span className="lbl">{labelOf(k)}</span>
              </a>
            ))}
          </div>
        ))}
        <button type="button" className="morebtn" onClick={toggleMore} aria-expanded={more} title={more ? 'Show fewer pages' : 'Show every page'}>
          <Icon name="list" /><span className="lbl">{more ? 'Show fewer pages' : 'More pages'}</span>
        </button>
        </div>}
              </Fragment>
            );
          })}
        </div>
        {roleOf(auth.user) === 'admin' && (
          <div className="navgroup">
            <div className="navhead lbl">Admin</div>
            <a href="#/users" className={active === 'users' ? 'active' : ''} title="Members, roles, invites and teams" aria-current={active === 'users' ? 'page' : undefined}>
              <Icon name="users" /><span className="lbl">Members and roles</span>
            </a>
            <a href="#/activity" className={active === 'activity' ? 'active' : ''} title="Who changed what" aria-current={active === 'activity' ? 'page' : undefined}>
              <Icon name="list" /><span className="lbl">Activity log</span>
            </a>
          </div>
        )}
        {roleOf(auth.user) === 'admin' && (
          <div className="navgroup">
            <div className="navhead lbl">Manage</div>
            <a href="#/admin" className={active === 'admin' ? 'active' : ''} title="Progress of every learner" aria-current={active === 'admin' ? 'page' : undefined}>
              <Icon name="chart" /><span className="lbl">Cohort overview</span>
            </a>
          </div>
        )}
        {roleOf(auth.user) === 'manager' && (
          <div className="navgroup">
            <div className="navhead lbl">Manage</div>
            <a href="#/admin" className={active === 'admin' ? 'active' : ''} title="Progress of your direct reports" aria-current={active === 'admin' ? 'page' : undefined}>
              <Icon name="chart" /><span className="lbl">My team</span>
            </a>
          </div>
        )}
      </nav>

      <div className="side-foot">
        {inFde && <div className="sideprogress lbl">
          <div className="sp-row"><span>{o.pct}% complete</span><span>{st.current} day streak</span></div>
          <div className="sp-bar" role="progressbar" aria-valuenow={o.pct} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${o.pct}%` }} /></div>
        </div>}
        {auth.status === 'user' && auth.user ? (
          <ProfileMenu onHelp={onHelp} />
        ) : (
          <a className="account" href="#/login" title="Sign in to save progress across devices">
            <span className="avatar"><Icon name="login" size={16} /></span>
            <span className="lbl"><b>Sign in</b><small>{auth.status === 'unavailable' ? 'Server offline, saving locally' : 'Save progress to your account'}</small></span>
          </a>
        )}
        {/* Signed-in people get the theme and shortcuts in the profile menu; guests have no menu, so they keep these. */}
        {!(auth.status === 'user' && auth.user) && (
          <div className="footbtns">
            <button className="iconbtn" onClick={() => actions.setTheme(dark ? 'light' : 'dark')} title={dark ? 'Switch to light theme' : 'Switch to dark theme'} aria-label="Toggle theme">
              <Icon name={dark ? 'sun' : 'moon'} />
            </button>
            <button className="iconbtn" onClick={onHelp} title="Keyboard shortcuts (?)" aria-label="Keyboard shortcuts">
              <Icon name="keyboard" />
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}

// The menu has little room: "Onboarding: your first week at Concretio" shows as "Onboarding".
const shortTitle = (t: string) => t.split(':')[0]!.trim();

// Re-render only when navigation or progress actually changes, not when the page content does.
export const Sidebar = memo(SidebarView);
