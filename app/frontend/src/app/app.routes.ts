import { Routes } from '@angular/router';
import { Shell } from './layout/shell/shell';
import { Login } from './pages/login/login';
import { Dashboard } from './pages/dashboard/dashboard';
import { Home } from './pages/home/home';
import { DataUpload } from './pages/data-upload/data-upload';
import { People } from './pages/people/people';
import { Promotions } from './pages/promotions/promotions';
import { Transactions } from './pages/transactions/transactions';
import { Transfers } from './pages/transfers/transfers';
import { Reports } from './pages/reports/reports';
import { PromotionTrends } from './pages/reports/promotion-trends/promotion-trends';
import { QuarterlyItemPerformance } from './pages/reports/quarterly-item-performance/quarterly-item-performance';
import { ItemPopularityByAge } from './pages/reports/item-popularity-by-age/item-popularity-by-age';
import { TransferActivity } from './pages/reports/transfer-activity/transfer-activity';
import { BestSellerByStore } from './pages/reports/best-seller-by-store/best-seller-by-store';
import { Fraud } from './pages/fraud/fraud';
import { Settings } from './pages/settings/settings';
import { authGuard } from './guards/auth.guard';
import { adminGuard } from './guards/admin.guard';

export const routes: Routes = [
  { path: 'login', component: Login },
  {
    path: '',
    component: Shell,
    canActivate: [authGuard],
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      { path: 'dashboard',  component: Dashboard },
      { path: 'users',      component: Home,       canActivate: [adminGuard] },
      { path: 'people',     component: People },
      { path: 'promotions', component: Promotions },
      { path: 'transactions', component: Transactions },
      { path: 'transfers',  component: Transfers },
      { path: 'reports',    component: Reports },
      { path: 'reports/promotion-trends',          component: PromotionTrends },
      { path: 'reports/quarterly-item-performance', component: QuarterlyItemPerformance },
      { path: 'reports/item-popularity-by-age',    component: ItemPopularityByAge },
      { path: 'reports/transfer-activity',         component: TransferActivity },
      { path: 'reports/best-seller-by-store',      component: BestSellerByStore },
      { path: 'fraud',       component: Fraud,      canActivate: [adminGuard] },
      { path: 'data-upload', component: DataUpload, canActivate: [adminGuard] },
      { path: 'settings',    component: Settings,   canActivate: [adminGuard] },
    ]
  },
  { path: '**', redirectTo: '' }
];
