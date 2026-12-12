import { Component, OnDestroy, OnInit, PLATFORM_ID, inject, signal } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Subject, Subscription, interval } from 'rxjs';
import { debounceTime, distinctUntilChanged, map } from 'rxjs/operators';
import { ApiService } from '../../services/api.service';
import { SettingsService } from '../../services/settings.service';
import { MetaService } from '../../services/meta.service';
import { AnalyticsService } from '../../services/analytics.service';
import { AvailabilityBadgeComponent } from '../../shared/availability-badge/availability-badge.component';
import { LoadingStateComponent } from '../../shared/loading-state/loading-state.component';
import { EmptyStateComponent } from '../../shared/empty-state/empty-state.component';
import { PaginationComponent } from '../../shared/pagination/pagination.component';
import { Doctor, PaginationMeta, WeeklyConsultationSchedule } from '../../models/models';
import { formatDoctorScheduleSummary, optimizeCloudinaryUrl } from '../../utils/schedule.utils';

@Component({
  selector: 'app-doctors',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    FormsModule,
    AvailabilityBadgeComponent,
    LoadingStateComponent,
    EmptyStateComponent,
    PaginationComponent
  ],
  templateUrl: './doctors.component.html',
  styleUrl: './doctors.component.scss'
})
export class DoctorsComponent implements OnInit, OnDestroy {
  api = inject(ApiService);
  private settingsService = inject(SettingsService);
  private meta = inject(MetaService);
  analytics = inject(AnalyticsService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private platformId = inject(PLATFORM_ID);

  doctors = signal<Doctor[]>([]);
  specialties = signal<string[]>([]);
  pagination = signal<PaginationMeta>({
    currentPage: 1,
    limit: 12,
    totalItems: 0,
    totalPages: 0,
    hasNextPage: false,
    hasPreviousPage: false
  });
  loading = signal<boolean>(true);
  settings = this.settingsService.settings;

  searchQuery = signal<string>('');
  selectedSpecialty = signal<string>('All');
  currentPage = signal<number>(1);

  private searchSubject = new Subject<string>();
  private routeSub?: Subscription;
  private searchSub?: Subscription;
  private pollSub?: Subscription;
  private visibilityListener?: () => void;

  ngOnInit(): void {
    this.meta.updateTags({
      title: 'Our Specialist Doctors',
      description: 'Meet consulting doctors at Wellnex Medical Center, inspect weekly consultation schedules, and view live daily availability.',
      canonicalUrl: 'https://www.wellnexmedicalcenter.in/doctors'
    });

    this.settingsService.loadOnce();

    this.searchSub = this.searchSubject
      .pipe(debounceTime(300), distinctUntilChanged())
      .subscribe((term) => {
        this.navigateWithFilters({ search: term, page: 1 });
      });

    this.routeSub = this.route.queryParams
      .pipe(
        map((params) => {
          const parsedPage = Number(params['page']);
          return {
            page: Number.isInteger(parsedPage) && parsedPage >= 1 ? parsedPage : 1,
            search: typeof params['search'] === 'string' ? params['search'] : '',
            specialization:
              typeof params['specialization'] === 'string' && params['specialization']
                ? params['specialization']
                : 'All'
          };
        }),
        distinctUntilChanged(
          (a, b) => a.page === b.page && a.search === b.search && a.specialization === b.specialization
        )
      )
      .subscribe((q) => {
        this.currentPage.set(q.page);
        this.searchQuery.set(q.search);
        this.selectedSpecialty.set(q.specialization);
        this.fetchDoctors(true);
      });

    if (isPlatformBrowser(this.platformId)) {
      this.pollSub = interval(60000).subscribe(() => {
        if (document.visibilityState === 'visible') {
          this.fetchDoctors(false);
        }
      });

      this.visibilityListener = () => {
        if (document.visibilityState === 'visible') {
          this.fetchDoctors(false);
        }
      };
      document.addEventListener('visibilitychange', this.visibilityListener);
    }
  }

  private fetchDoctors(showLoader: boolean): void {
    if (showLoader) {
      this.loading.set(true);
    }

    this.api
      .getDoctorsPaginated({
        page: this.currentPage(),
        limit: 12,
        search: this.searchQuery(),
        specialization: this.selectedSpecialty()
      })
      .subscribe((res) => {
        this.doctors.set(res.data);
        this.pagination.set(res.pagination);
        this.currentPage.set(res.pagination.currentPage);
        if (res.filters?.specializations) {
          this.specialties.set(res.filters.specializations);
        }
        this.loading.set(false);
      });
  }

  private navigateWithFilters(overrides: {
    page?: number;
    search?: string;
    specialization?: string;
  }): void {
    const page = overrides.page ?? this.currentPage();
    const search = overrides.search !== undefined ? overrides.search : this.searchQuery();
    const spec = overrides.specialization !== undefined ? overrides.specialization : this.selectedSpecialty();

    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        page: page > 1 ? page : null,
        search: search.trim() ? search.trim() : null,
        specialization: spec && spec !== 'All' ? spec : null
      }
    });
  }

  setSpecialty(spec: string): void {
    this.navigateWithFilters({ specialization: spec, page: 1 });
  }

  filterDoctors(value?: string): void {
    const next = value ?? '';
    this.searchQuery.set(next);
    this.searchSubject.next(next);
  }

  onPageChange(page: number): void {
    this.navigateWithFilters({ page });
    if (isPlatformBrowser(this.platformId)) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  resetFilters(): void {
    this.searchQuery.set('');
    this.selectedSpecialty.set('All');
    this.navigateWithFilters({ search: '', specialization: 'All', page: 1 });
  }

  getScheduleLabel(sched: WeeklyConsultationSchedule): string {
    return formatDoctorScheduleSummary(sched);
  }

  getPhotoUrl(url?: string): string {
    return optimizeCloudinaryUrl(url, 500);
  }

  ngOnDestroy(): void {
    this.routeSub?.unsubscribe();
    this.searchSub?.unsubscribe();
    this.pollSub?.unsubscribe();
    if (this.visibilityListener && typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.visibilityListener);
    }
  }
}
