import { Component, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../services/api.service';
import { SettingsService } from '../../services/settings.service';
import { BusinessHoursService } from '../../services/business-hours.service';
import { AnalyticsService } from '../../services/analytics.service';

@Component({
  selector: 'app-footer',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './footer.component.html',
  styleUrl: './footer.component.scss'
})
export class FooterComponent {
  api = inject(ApiService);
  private settingsService = inject(SettingsService);
  businessHours = inject(BusinessHoursService);
  analytics = inject(AnalyticsService);

  settings = this.settingsService.settings;
  businessStatus = this.businessHours.status;
  hoursRows = this.businessHours.hoursRows;
  currentYear = new Date().getFullYear();

  hasSocialLinks = computed(() => {
    const s = this.settings();
    if (!s) return false;
    return Boolean(
      s.socialLinks?.facebook ||
      s.socialLinks?.instagram ||
      s.instagramUrl ||
      s.socialLinks?.youtube ||
      s.socialLinks?.linkedin
    );
  });

  constructor() {
    this.settingsService.loadOnce();
  }
}
