import type { ComponentType, SVGProps } from 'react';
import { HistoryIcon, HomeIcon, SettingsIcon, TrendsIcon } from './icons';

export interface NavItem {
  to: string;
  /** Short label for the navigation. */
  label: string;
  /** Heading shown in the header on this page. */
  title: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
}

/**
 * The main sections, in the order of the wireframes. There is no "Log" tab: logging starts from
 * the dashboard's Quick Add buttons.
 */
export const navItems: readonly NavItem[] = [
  { to: '/', label: 'Home', title: 'WellTrack', icon: HomeIcon },
  { to: '/history', label: 'History', title: 'History', icon: HistoryIcon },
  { to: '/trends', label: 'Trends', title: 'Trends', icon: TrendsIcon },
  { to: '/settings', label: 'Settings', title: 'Settings', icon: SettingsIcon },
];

/**
 * Finds the section a path belongs to, so that e.g. /settings/symptoms counts as Settings.
 * @param pathname - The current path
 * @returns The matching section, or undefined
 */
export function findNavItem(pathname: string): NavItem | undefined {
  return navItems.find(({ to }) =>
    to === '/' ? pathname === '/' : pathname === to || pathname.startsWith(`${to}/`),
  );
}
