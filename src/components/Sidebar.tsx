import { memo } from 'react';
import { roleOf, useAuth, type Role } from '../lib/auth';
import { href } from '../lib/router';
import { actions, useProgress } from '../lib/store';
import { Icon, type IconName } from '../ui/icons';
import { modKey, setSearchOpen } from './SearchPalette';
import { ProfileMenu } from './ProfileMenu';
import { useMenuCourses } from '../pages/Courses';
import { isFdeRoute } from '../lib/fde';

const BASE = import.meta.env.BASE_URL;
export const LOGO_FULL = `${BASE}brand/concretio-logo-white.webp`;
export const LOGO_MARK = `${BASE}brand/concretio-balloon.webp`;

interface Props {
  active: string; // first part of the route, updates immediately on click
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

type Link = { to: string; label: string; icon: IconName; title: string; on: boolean };

// The menu is the same on every page. A course never expands inside it: the FDE Program has its own bar on its pages.
// What changes is the role: a learner sees Home and courses, a manager adds the team, an admin adds the admin pages.
function linksFor(role: Role, active: string, sub?: string): { home: Link[]; manage: Link[] } {
  const home: Link[] = [{ to: '#/', label: 'Home', icon: 'home', title: role === 'admin' ? 'Admin dashboard' : role === 'manager' ? 'Team dashboard' : 'Home: your courses', on: active === '' }];
  home.push({ to: '#/insights', label: 'Insights', icon: 'chart', title: role === 'learner' ? 'Your time, streak and quiz results' : role === 'manager' ? 'Your insights and your team' : 'Your insights and the whole organisation', on: active === 'insights' });
  if (role !== 'learner') home.push({ to: '#/courses', label: 'My learning', icon: 'book', title: 'Your own courses and progress', on: active === 'courses' && !sub });
  const manage: Link[] = [];
  if (role === 'admin') manage.push({ to: '#/team', label: 'Teams', icon: 'users', title: 'Every team: attention list and progress by course', on: active === 'team' });
  if (role !== 'learner') manage.push({ to: '#/due', label: 'Due dates', icon: 'calendar', title: role === 'admin' ? 'Set when a course should be finished, with reminders' : 'Set when your team should finish a course, with reminders', on: active === 'due' });
  if (role !== 'learner') manage.push({ to: '#/admin', label: 'FDE detail', icon: 'chart', title: role === 'admin' ? 'FDE Program progress of every learner' : 'FDE Program progress of your direct reports', on: active === 'admin' });
  if (role === 'admin') {
    manage.push({ to: '#/build', label: 'Course builder', icon: 'layers', title: 'Create, edit, publish and archive courses', on: active === 'build' });
    manage.push({ to: '#/certificates', label: 'Certificates', icon: 'award', title: 'Every certificate issued, with revoke', on: active === 'certificates' });
    manage.push({ to: '#/users', label: 'Members and roles', icon: 'pencil', title: 'Members, roles, invites and teams', on: active === 'users' });
    manage.push({ to: '#/activity', label: 'Activity log', icon: 'list', title: 'Who changed what', on: active === 'activity' });
  }
  return { home, manage };
}

function SidebarView({ active, activeSub, open, collapsed, peeking = false, onToggleCollapsed, onPeek, onHelp }: Props) {
  const p = useProgress();
  const auth = useAuth();
  const dark = p.theme === 'dark';
  const role = roleOf(auth.user);
  const signedIn = auth.status === 'user' && !!auth.user;
  const inFde = isFdeRoute(active);
  const listed = useMenuCourses(signedIn);
  const courses = listed.length ? listed : [{ id: 'fde', slug: 'fde', title: 'FDE Program', builtin: true }];
  const { home, manage } = linksFor(role, active, activeSub);
  const link = (l: Link) => (
    <a key={l.to} href={l.to} className={l.on ? 'active' : ''} title={l.title} aria-current={l.on ? 'page' : undefined}>
      <Icon name={l.icon} /><span className="lbl">{l.label}</span>
    </a>
  );
  return (
    <aside className={`sidebar ${open ? 'open' : ''}`} aria-label="Main navigation" onMouseEnter={() => onPeek?.(true)} onMouseLeave={() => onPeek?.(false)}>
      <div className="brand">
        <a href="#/" className="brandlink" aria-label="Concretio Academy, home">
          <img className="logo-full" src={LOGO_FULL} alt="Concretio" height={24} />
          <img className="logo-mark" src={LOGO_MARK} alt="Concretio" width={28} height={28} />
        </a>
        <button className="iconbtn collapse-btn" onClick={onToggleCollapsed}
          aria-label={collapsed || peeking ? 'Lock the sidebar open' : 'Unlock: collapse the sidebar, open it on hover'}
          title={collapsed || peeking ? 'Lock the sidebar open ([)' : 'Collapse; it opens when you hover ([)'}>
          <Icon name={collapsed || peeking ? 'chevronsRight' : 'chevronsLeft'} />
        </button>
      </div>
      <div className="product lbl">Academy</div>

      <button className="searchbtn" onClick={() => setSearchOpen(true)} title={`Search (${modKey} K)`}>
        <Icon name="search" /><span className="lbl">Search</span><kbd className="lbl">{modKey} K</kbd>
      </button>

      <nav className="nav" aria-label="Pages">
        <div className="navgroup">{home.map(link)}</div>
        <div className="navgroup">
          <div className="navhead lbl">Courses</div>
          {courses.map((c) => {
            const on = c.builtin ? inFde : active === 'courses' && activeSub === c.slug;
            return (
              <a key={c.id} href={c.builtin ? '#/fde' : href('courses', c.slug)} className={on ? 'active' : ''} title={c.title} aria-current={on ? 'page' : undefined}>
                <Icon name={c.builtin ? 'award' : 'book'} /><span className="lbl">{c.builtin ? 'FDE Program' : shortTitle(c.title)}</span>
              </a>
            );
          })}
        </div>
        {manage.length > 0 && (
          <div className="navgroup">
            <div className="navhead lbl">{role === 'admin' ? 'Manage' : 'My team'}</div>
            {manage.map(link)}
          </div>
        )}
      </nav>

      <div className="side-foot">
        {signedIn ? (
          <ProfileMenu onHelp={onHelp} />
        ) : (
          <>
            <a className="account" href="#/login" title="Sign in to save progress across devices">
              <span className="avatar"><Icon name="login" size={16} /></span>
              <span className="lbl"><b>Sign in</b><small>{auth.status === 'unavailable' ? 'Server offline, saving locally' : 'Save progress to your account'}</small></span>
            </a>
            {/* Signed-in people get the theme and shortcuts in the profile menu; guests have no menu, so they keep these. */}
            <div className="footbtns">
              <button className="iconbtn" onClick={() => actions.setTheme(dark ? 'light' : 'dark')} title={dark ? 'Switch to light theme' : 'Switch to dark theme'} aria-label="Toggle theme">
                <Icon name={dark ? 'sun' : 'moon'} />
              </button>
              <button className="iconbtn" onClick={onHelp} title="Keyboard shortcuts (?)" aria-label="Keyboard shortcuts">
                <Icon name="keyboard" />
              </button>
            </div>
          </>
        )}
      </div>
    </aside>
  );
}

// The menu has little room: "Onboarding: your first week at Concretio" shows as "Onboarding".
const shortTitle = (t: string) => t.split(':')[0]!.trim();

// Re-render only when navigation or progress actually changes, not when the page content does.
export const Sidebar = memo(SidebarView);
