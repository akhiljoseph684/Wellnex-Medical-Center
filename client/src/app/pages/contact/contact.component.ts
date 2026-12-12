import { Component, OnInit, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { ApiService } from '../../services/api.service';
import { SettingsService } from '../../services/settings.service';
import { BusinessHoursService } from '../../services/business-hours.service';
import { MetaService } from '../../services/meta.service';
import { AnalyticsService } from '../../services/analytics.service';
import { isValidGoogleMapsEmbedUrl } from '../../utils/schedule.utils';

@Component({
  selector: 'app-contact',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './contact.component.html',
  styleUrl: './contact.component.scss'
})
export class ContactComponent implements OnInit {
  api = inject(ApiService);
  private settingsService = inject(SettingsService);
  businessHours = inject(BusinessHoursService);
  private meta = inject(MetaService);
  analytics = inject(AnalyticsService);
  private sanitizer = inject(DomSanitizer);

  settings = this.settingsService.settings;
  businessStatus = this.businessHours.status;
  hoursRows = this.businessHours.hoursRows;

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

  safeMapUrl = computed<SafeResourceUrl | null>(() => {
    const embedUrl = this.settings()?.googleMapsEmbedUrl;
    if (!embedUrl || !isValidGoogleMapsEmbedUrl(embedUrl)) {
      return null;
    }
    return this.sanitizer.bypassSecurityTrustResourceUrl(embedUrl.trim());
  });

  ngOnInit(): void {
    this.meta.updateTags({
      title: 'Contact & Location Details',
      description: 'Find Wellnex Medical Center phone numbers, WhatsApp desk, address, 7-day operating hours (IST), and Google Maps location.',
      canonicalUrl: 'https://www.wellnexmedicalcenter.in/contact'
    });

    this.settingsService.loadOnce();
  }
}
