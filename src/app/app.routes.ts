import { Routes } from '@angular/router';
import { signedIn, signedOut } from './core/auth.guard';

export const routes: Routes = [
  { path: '', pathMatch: 'full', loadComponent: () => import('./public/public-page.component').then(m => m.PublicPageComponent) },
  { path: 'r/s/:token', loadComponent: () => import('./public/receipt-page.component').then(m => m.ReceiptPageComponent) },
  { path: 'r/:data', loadComponent: () => import('./public/receipt-page.component').then(m => m.ReceiptPageComponent) },
  { path: 'donor/:id', loadComponent: () => import('./public/donor-page.component').then(m => m.DonorPageComponent) },
  { path: 'news', loadComponent: () => import('./public/news-list-page.component').then(m => m.NewsListPageComponent), pathMatch: 'full' },
  { path: 'news/:id', loadComponent: () => import('./public/news-page.component').then(m => m.NewsPageComponent) },
  { path: 'founder/:id', loadComponent: () => import('./public/founder-page.component').then(m => m.FounderPageComponent) },
  { path: 'credits', loadComponent: () => import('./public/credits-page.component').then(m => m.CreditsPageComponent) },
  { path: 'privacy', loadComponent: () => import('./public/privacy-page.component').then(m => m.PrivacyPageComponent) },
  { path: 'admin/login', canActivate: [signedOut], loadComponent: () => import('./admin/login.component').then(m => m.LoginComponent) },
  // one route for everything under /admin, so the portal is not rebuilt when the section changes
  { matcher: url => url[0]?.path === 'admin' ? { consumed: url } : null, canActivate: [signedIn], loadComponent: () => import('./admin/admin-page.component').then(m => m.AdminPageComponent) },
  { path: '**', redirectTo: '' },
];
