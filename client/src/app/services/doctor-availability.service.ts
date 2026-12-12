import { Injectable, OnDestroy, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Subscription, interval } from 'rxjs';
import { ApiService } from './api.service';
import { Doctor } from '../models/models';

@Injectable({
  providedIn: 'root'
})
export class DoctorAvailabilityService implements OnDestroy {
  private api = inject(ApiService);
  private platformId = inject(PLATFORM_ID);

  doctors = signal<Doctor[]>([]);
  loading = signal<boolean>(true);
  private loadedOnce = false;
  private sub?: Subscription;
  private visibilityListener?: () => void;

  constructor() {
    if (isPlatformBrowser(this.platformId)) {
      // Auto-refresh availability every 60s so transitions at opening/closing times reflect automatically
      this.sub = interval(60000).subscribe(() => {
        if (document.visibilityState === 'visible' && this.loadedOnce) {
          this.refresh(false);
        }
      });

      this.visibilityListener = () => {
        if (document.visibilityState === 'visible' && this.loadedOnce) {
          this.refresh(false);
        }
      };
      document.addEventListener('visibilitychange', this.visibilityListener);
    }
  }

  loadOnce(): void {
    if (this.loadedOnce) return;
    this.loadedOnce = true;
    this.refresh(true);
  }

  refresh(showLoader = true): void {
    this.loadedOnce = true;
    if (showLoader && this.doctors().length === 0) {
      this.loading.set(true);
    }
    this.api.getDoctorsPaginated({ page: 1, limit: 12 }).subscribe((res) => {
      this.doctors.set(res.data);
      this.loading.set(false);
    });
  }

  getDoctorBySlug(slug: string) {
    return this.api.getDoctorBySlug(slug);
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
    if (this.visibilityListener && typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.visibilityListener);
    }
  }
}
