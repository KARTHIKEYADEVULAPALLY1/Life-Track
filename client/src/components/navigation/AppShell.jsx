import { NavLink, Outlet } from 'react-router-dom';

import styles from './AppShell.module.css';
import { AttendanceIcon, HabitsIcon, RemindersIcon, SettingsIcon, TodayIcon } from './NavIcons.jsx';

// Same items, same order, on every screen size (DESIGN.md section 7).
// Attendance will be hidden without the Student profile once auth exists.
const navItems = [
  { to: '/', label: 'Today', icon: TodayIcon },
  { to: '/habits', label: 'Habits', icon: HabitsIcon },
  { to: '/reminders', label: 'Reminders', icon: RemindersIcon },
  { to: '/attendance', label: 'Attendance', icon: AttendanceIcon },
  { to: '/settings', label: 'Settings', icon: SettingsIcon },
];

function navItemClass({ isActive }) {
  return isActive ? `${styles.navItem} ${styles.navItemActive}` : styles.navItem;
}

// The frame around every signed-in page: bottom nav on phones and tablets,
// sidebar on desktop. The page itself is rendered where <Outlet /> is.
export default function AppShell() {
  return (
    <div className={styles.shell}>
      <a href="#main" className={styles.skipLink}>
        Skip to content
      </a>

      <nav className={styles.nav} aria-label="Main">
        <p className={styles.appName}>LifeTrack</p>
        <ul className={styles.navList}>
          {navItems.map((item) => (
            <li key={item.to} className={styles.navListItem}>
              <NavLink to={item.to} end={item.to === '/'} className={navItemClass}>
                <item.icon />
                <span>{item.label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <main id="main" className={styles.main}>
        <Outlet />
      </main>
    </div>
  );
}
