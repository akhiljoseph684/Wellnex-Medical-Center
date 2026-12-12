import { Component, OnDestroy, OnInit, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Subscription, interval } from 'rxjs';
import { ApiService } from '../../services/api.service';
import { SettingsService } from '../../services/settings.service';
import { DoctorAvailabilityService } from '../../services/doctor-availability.service';
import { MetaService } from '../../services/meta.service';
import { AnalyticsService } from '../../services/analytics.service';
import { AvailabilityBadgeComponent } from '../../shared/availability-badge/availability-badge.component';
import { LoadingStateComponent } from '../../shared/loading-state/loading-state.component';
import { Doctor } from '../../models/models';
import {
  formatDoctorScheduleSummary,
  getDoctorScheduleRows,
  optimizeCloudinaryUrl
} from '../../utils/schedule.utils';

@Component({
  selector: 'app-doctor-detail',
  standalone: true,
  imports: [CommonModule, RouterLink, AvailabilityBadgeComponent, LoadingStateComponent],
  templateUrl: './doctor-detail.component.html',
  styleUrl: './doctor-detail.component.scss'
})
export class DoctorDetailComponent implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private platformId = inject(PLATFORM_ID);
  api = inject(ApiService);
  private settingsService = inject(SettingsService);
  private doctorService = inject(DoctorAvailabilityService);
  private meta = inject(MetaService);
  analytics = inject(AnalyticsService);

  doctor = signal<Doctor | null>(null);
  settings = this.settingsService.settings;
  loading = signal<boolean>(true);
  private refreshSub?: Subscription;

  scheduleRows = computed(() => getDoctorScheduleRows(this.doctor()?.consultationSchedule));
  scheduleSummary = computed(() => formatDoctorScheduleSummary(this.doctor()?.consultationSchedule));

  ngOnInit(): void {
    const slug = this.route.snapshot.paramMap.get('slug');
    this.settingsService.loadOnce();

    if (!slug) {
      this.loading.set(false);
      return;
    }

    this.fetchDoctor(slug, true);

    if (isPlatformBrowser(this.platformId)) {
      this.refreshSub = interval(60000).subscribe(() => {
        if (document.visibilityState === 'visible') {
          this.fetchDoctor(slug, false);
        }
      });
    }
  }

  private fetchDoctor(slug: string, updateSeo: boolean): void {
    this.doctorService.getDoctorBySlug(slug).subscribe((doc) => {
      this.doctor.set(doc);
      this.loading.set(false);
      if (!doc || !updateSeo) return;

      this.meta.updateTags({
        title: `${doc.name} - ${doc.specialization}`,
        description: `Consult with ${doc.name} (${doc.qualifications}), ${doc.specialization} at Wellnex Medical Center. Schedule: ${formatDoctorScheduleSummary(doc.consultationSchedule)}.`,
        canonicalUrl: `https://www.wellnexmedicalcenter.in/doctors/${doc.slug}`,
        image: doc.image?.url || undefined,
        schema: {
          '@context': 'https://schema.org',
          '@type': 'Physician',
          name: doc.name,
          medicalSpecialty: doc.specialization,
          description: doc.description || doc.qualifications,
          worksFor: {
            '@type': 'MedicalClinic',
            name: 'Wellnex Medical Center',
            url: 'https://www.wellnexmedicalcenter.in'
          }
        }
      });
      this.analytics.trackDoctorView(doc.name, doc.specialization);
    });
  }

  getPhotoUrl(url?: string): string {
    return optimizeCloudinaryUrl(url, 700);
  }

  ngOnDestroy(): void {
    this.refreshSub?.unsubscribe();
  }
}
