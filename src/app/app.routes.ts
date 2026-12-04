import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', loadComponent: () => import('./public/public-page.component').then(m => m.PublicPageComponent) },
  { path: 'donor/:id', loadComponent: () => import('./public/donor-page.component').then(m => m.DonorPageComponent) },
  { path: 'admin', loadComponent: () => import('./admin/admin-page.component').then(m => m.AdminPageComponent) },
  { path: '**', redirectTo: '' },
];
