import { Component, ElementRef, OnDestroy, OnInit, PLATFORM_ID, computed, effect, inject, signal, viewChild } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { Subscription } from 'rxjs';
import { distinctUntilChanged, map } from 'rxjs/operators';
import { ApiService } from '../../services/api.service';
import { SettingsService } from '../../services/settings.service';
import { BusinessHoursService } from '../../services/business-hours.service';
import { DoctorAvailabilityService } from '../../services/doctor-availability.service';
import { InstagramService } from '../../services/instagram.service';
import { MetaService } from '../../services/meta.service';
import { AnalyticsService } from '../../services/analytics.service';
import { AvailabilityBadgeComponent } from '../../shared/availability-badge/availability-badge.component';
import { ReelCardComponent } from '../../shared/reel-card/reel-card.component';
import { PaginationComponent } from '../../shared/pagination/pagination.component';
import {
  LabPackage,
  MedicalService,
  PaginationMeta,
  WeeklyConsultationSchedule
} from '../../models/models';
import {
  formatDoctorScheduleSummary,
  isValidGoogleMapsEmbedUrl,
  optimizeCloudinaryUrl
} from '../../utils/schedule.utils';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, RouterLink, AvailabilityBadgeComponent, ReelCardComponent, PaginationComponent],
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss'
})
export class HomeComponent implements OnInit, OnDestroy {
  api = inject(ApiService);
  private settingsService = inject(SettingsService);
  businessHours = inject(BusinessHoursService);
  private doctorService = inject(DoctorAvailabilityService);
  instagramService = inject(InstagramService);
  private meta = inject(MetaService);
  analytics = inject(AnalyticsService);
  private sanitizer = inject(DomSanitizer);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private platformId = inject(PLATFORM_ID);

  settings = this.settingsService.settings;
  businessStatus = this.businessHours.status;
  doctors = this.doctorService.doctors;
  reels = this.instagramService.reels;

  services = signal<MedicalService[]>([]);
  servicesPagination = signal<PaginationMeta>({
    currentPage: 1,
    limit: 12,
    totalItems: 0,
    totalPages: 0,
    hasNextPage: false,
    hasPreviousPage: false
  });
  servicesLoading = signal<boolean>(true);
  labPackages = signal<LabPackage[]>([]);

  reelsSectionRef = viewChild<ElementRef<HTMLElement>>('reelsSection');
  private routeSub?: Subscription;
  private sectionObserver?: IntersectionObserver;

  constructor() {
    effect(() => {
      if (!isPlatformBrowser(this.platformId) || typeof IntersectionObserver === 'undefined') return;
      const sectionEl = this.reelsSectionRef()?.nativeElement;
      this.sectionObserver?.disconnect();
      if (!sectionEl) return;

      this.sectionObserver = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (!entry) return;
          this.instagramService.setSectionInViewport(entry.isIntersecting);
        },
        { threshold: 0.05 }
      );
      this.sectionObserver.observe(sectionEl);
    });
  }

  safeMapUrl = computed<SafeResourceUrl | null>(() => {
    const embedUrl = this.settings()?.googleMapsEmbedUrl;
    if (!embedUrl || !isValidGoogleMapsEmbedUrl(embedUrl)) return null;
    return this.sanitizer.bypassSecurityTrustResourceUrl(embedUrl.trim());
  });

  ngOnInit(): void {
    this.meta.updateTags({
      title: 'Quality Healthcare, Diagnostics & Specialists',
      description:
        'Wellnex Medical Center offers specialist OP consultations, diagnostic laboratory packages, clinical support, ECG, and pharmacy services.',
      canonicalUrl: 'https://www.wellnexmedicalcenter.in/',
      schema: {
        '@context': 'https://schema.org',
        '@type': 'MedicalClinic',
        name: 'Wellnex Medical Center',
        url: 'https://www.wellnexmedicalcenter.in',
        medicalSpecialty: ['PrimaryCare', 'Cardiology', 'Pediatrics', 'PathologyLaboratory']
      }
    });

    this.settingsService.loadOnce();
    this.doctorService.loadOnce();
    this.instagramService.loadOnce();

    this.routeSub = this.route.queryParams
      .pipe(
        map((params) => {
          const parsed = Number(params['servicesPage']);
          return Number.isInteger(parsed) && parsed >= 1 ? parsed : 1;
        }),
        distinctUntilChanged()
      )
      .subscribe((page) => {
        this.loadServicesPage(page);
      });

    this.api.getLabPackagesPaginated({ page: 1, limit: 3 }).subscribe((res) => this.labPackages.set(res.data));
  }

  private loadServicesPage(page: number): void {
    this.servicesLoading.set(this.services().length === 0);
    this.api.getServicesPaginated({ page, limit: 12 }).subscribe((res) => {
      this.services.set(res.data);
      this.servicesPagination.set(res.pagination);
      this.servicesLoading.set(false);
    });
  }

  onServicesPageChange(page: number): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { servicesPage: page > 1 ? page : null },
      queryParamsHandling: 'merge'
    });

    if (isPlatformBrowser(this.platformId)) {
      document.getElementById('services-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  ngOnDestroy(): void {
    this.routeSub?.unsubscribe();
    this.sectionObserver?.disconnect();
    this.instagramService.pauseAll();
  }

  getScheduleLabel(sched: WeeklyConsultationSchedule): string {
    return formatDoctorScheduleSummary(sched);
  }

  getOptimizedImage(url?: string, width = 600): string {
    return optimizeCloudinaryUrl(url, width);
  }

  getPackagePriceLabel(pkg: LabPackage): string {
    return `${pkg.offerPrice ?? pkg.price}`;
  }

  getDiscountPercent(pkg: LabPackage): number {
    if (pkg.discountPercent) return pkg.discountPercent;
    if (pkg.offerPrice !== null && pkg.offerPrice !== undefined && pkg.price > 0 && pkg.offerPrice < pkg.price) {
      return Math.round(((pkg.price - pkg.offerPrice) / pkg.price) * 100);
    }
    return 0;
  }
}
