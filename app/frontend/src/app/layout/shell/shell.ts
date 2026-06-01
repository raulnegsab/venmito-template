import { Component, computed } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../services/auth';

const ALL_NAV = [
  { label: 'Dashboard',   route: '/dashboard',   icon: 'grid' },
  { label: 'Users',       route: '/users',        icon: 'users',  adminOnly: true },
  { label: 'People',      route: '/people',       icon: 'person' },
  { label: 'Promotions',  route: '/promotions',   icon: 'promotions' },
  { label: 'Transactions', route: '/transactions', icon: 'transactions' },
  { label: 'Transfers',   route: '/transfers',    icon: 'transfers' },
  { label: 'Reports',     route: '/reports',      icon: 'reports' },
  { label: 'Fraud & Risk', route: '/fraud',       icon: 'fraud',   adminOnly: true },
  { label: 'Data Upload', route: '/data-upload',  icon: 'upload',  adminOnly: true },
  { label: 'Settings',    route: '/settings',     icon: 'settings', adminOnly: true },
];

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
})
export class Shell {
  constructor(readonly auth: AuthService) {}

  readonly navItems = computed(() =>
    ALL_NAV.filter(item => !item.adminOnly || this.auth.isAdmin())
  );

  readonly userInitials = computed(() => {
    const name = this.auth.user()?.name ?? '';
    return name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
  });
}
