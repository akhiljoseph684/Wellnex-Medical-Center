import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './guards/auth.guard';
import { unsavedChangesGuard } from './guards/unsaved-changes.guard';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./pages/login/login.component').then((m) => m.LoginComponent),
    title: 'Sign In - Wellnex Admin'
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./components/layout/layout.component').then((m) => m.LayoutComponent),
    children: [
      {
        path: '',
        redirectTo: 'dashboard',
        pathMatch: 'full'
      },
      {
        path: 'dashboard',
        loadComponent: () => import('./pages/dashboard/dashboard.component').then((m) => m.DashboardComponent),
        title: 'Overview - Wellnex Admin'
      },
      {
        path: 'doctors',
        loadComponent: () => import('./pages/doctors/doctors.component').then((m) => m.DoctorsComponent),
        title: 'Doctors - Wellnex Admin'
      },
      {
        path: 'availability',
        loadComponent: () => import('./pages/availability/availability.component').then((m) => m.AvailabilityComponent),
        title: 'Doctor Availability - Wellnex Admin'
      },
      {
        path: 'lab-packages',
        loadComponent: () => import('./pages/lab-packages/lab-packages.component').then((m) => m.LabPackagesComponent),
        title: 'Laboratory Packages - Wellnex Admin'
      },
      {
        path: 'services',
        loadComponent: () => import('./pages/services/services.component').then((m) => m.ServicesComponent),
        title: 'Services - Wellnex Admin'
      },
      {
        path: 'reels',
        loadComponent: () => import('./pages/reels/reels.component').then((m) => m.ReelsComponent),
        title: 'Instagram Reels - Wellnex Admin'
      },
      {
        path: 'settings',
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () =>
          import('./pages/website-settings/website-settings.component').then((m) => m.WebsiteSettingsComponent),
        title: 'Website Settings - Wellnex Admin'
      },
      {
        path: 'profile',
        loadComponent: () => import('./pages/profile/profile.component').then((m) => m.ProfileComponent),
        title: 'Admin Profile - Wellnex Admin'
      },
      {
        path: 'change-password',
        loadComponent: () =>
          import('./pages/change-password/change-password.component').then((m) => m.ChangePasswordComponent),
        title: 'Change Password - Wellnex Admin'
      }
    ]
  },
  {
    path: '**',
    redirectTo: 'dashboard'
  }
];
