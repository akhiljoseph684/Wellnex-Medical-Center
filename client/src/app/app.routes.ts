import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./pages/home/home.component').then((m) => m.HomeComponent),
    title: 'Wellnex Medical Center - Quality Healthcare in Your Community'
  },
  {
    path: 'about',
    loadComponent: () => import('./pages/about/about.component').then((m) => m.AboutComponent),
    title: 'About Us - Wellnex Medical Center'
  },
  {
    path: 'doctors',
    loadComponent: () => import('./pages/doctors/doctors.component').then((m) => m.DoctorsComponent),
    title: 'Our Doctors - Wellnex Medical Center'
  },
  {
    path: 'doctors/:slug',
    loadComponent: () =>
      import('./pages/doctor-detail/doctor-detail.component').then((m) => m.DoctorDetailComponent),
    title: 'Doctor Profile - Wellnex Medical Center'
  },
  {
    path: 'lab-packages',
    loadComponent: () =>
      import('./pages/lab-packages/lab-packages.component').then((m) => m.LabPackagesComponent),
    title: 'Laboratory Health Packages - Wellnex Medical Center'
  },
  {
    path: 'contact',
    loadComponent: () => import('./pages/contact/contact.component').then((m) => m.ContactComponent),
    title: 'Contact & Location - Wellnex Medical Center'
  },
  {
    path: '**',
    redirectTo: ''
  }
];
