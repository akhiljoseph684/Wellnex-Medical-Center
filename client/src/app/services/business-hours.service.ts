import { Injectable, OnDestroy, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Subscription, interval } from 'rxjs';
import { SettingsService } from './settings.service';
import {
  BusinessStatusResult,
  computeBusinessStatus,
  getOperatingHoursRows
} from '../utils/schedule.utils';

@Injectable({
  providedIn: 'root'
})
export class BusinessHoursService implements OnDestroy {
  private settingsService = inject(SettingsService);
  private platformId = inject(PLATFORM_ID);

  now = signal<Date>(new Date());
  private tickerSub?: Subscription;

  status = computed<BusinessStatusResult>(() =>
    computeBusinessStatus(this.settingsService.settings()?.operatingHours, this.now())
  );

  hoursRows = computed(() =>
    getOperatingHoursRows(this.settingsService.settings()?.operatingHours, this.now())
  );

  constructor() {
    this.settingsService.loadOnce();

    if (isPlatformBrowser(this.platformId)) {
      // Single shared lightweight ticker updates status smoothly at minute boundaries
      this.tickerSub = interval(30000).subscribe(() => {
        this.now.set(new Date());
      });
    }
  }

  ngOnDestroy(): void {
    this.tickerSub?.unsubscribe();
  }
}
