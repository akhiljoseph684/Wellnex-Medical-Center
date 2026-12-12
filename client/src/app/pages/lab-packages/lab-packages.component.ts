import { Component, OnDestroy, OnInit, PLATFORM_ID, inject, signal } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Subject, Subscription } from 'rxjs';
import { debounceTime, distinctUntilChanged, map } from 'rxjs/operators';
import { ApiService } from '../../services/api.service';
import { MetaService } from '../../services/meta.service';
import { AnalyticsService } from '../../services/analytics.service';
import { LoadingStateComponent } from '../../shared/loading-state/loading-state.component';
import { EmptyStateComponent } from '../../shared/empty-state/empty-state.component';
import { PaginationComponent } from '../../shared/pagination/pagination.component';
import { BusinessSettings, LabPackage, PaginationMeta } from '../../models/models';
import { optimizeCloudinaryUrl } from '../../utils/schedule.utils';

@Component({
  selector: 'app-lab-packages',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule, LoadingStateComponent, EmptyStateComponent, PaginationComponent],
  templateUrl: './lab-packages.component.html',
  styleUrl: './lab-packages.component.scss'
})
export class LabPackagesComponent implements OnInit, OnDestroy {
  api = inject(ApiService);
  private meta = inject(MetaService);
  analytics = inject(AnalyticsService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private platformId = inject(PLATFORM_ID);

  packages = signal<LabPackage[]>([]);
  pagination = signal<PaginationMeta>({
    currentPage: 1,
    limit: 12,
    totalItems: 0,
    totalPages: 0,
    hasNextPage: false,
    hasPreviousPage: false
  });
  settings = signal<BusinessSettings | null>(null);
  loading = signal<boolean>(true);

  searchQuery = signal<string>('');
  currentPage = signal<number>(1);

  private searchSubject = new Subject<string>();
  private routeSub?: Subscription;
  private searchSub?: Subscription;

  ngOnInit(): void {
    this.meta.updateTags({
      title: 'Laboratory Health Packages',
      description: 'Explore preventive health checkup packages, diagnostic profiles, and pricing at Wellnex Medical Center.',
      canonicalUrl: 'https://www.wellnexmedicalcenter.in/lab-packages'
    });

    this.api.getSettings().subscribe((s) => this.settings.set(s));

    this.searchSub = this.searchSubject
      .pipe(debounceTime(300), distinctUntilChanged())
      .subscribe((term) => {
        this.navigateWithQuery({ search: term, page: 1 });
      });

    this.routeSub = this.route.queryParams
      .pipe(
        map((params) => {
          const parsedPage = Number(params['page']);
          return {
            page: Number.isInteger(parsedPage) && parsedPage >= 1 ? parsedPage : 1,
            search: typeof params['search'] === 'string' ? params['search'] : ''
          };
        }),
        distinctUntilChanged((a, b) => a.page === b.page && a.search === b.search)
      )
      .subscribe((q) => {
        this.currentPage.set(q.page);
        this.searchQuery.set(q.search);
        this.fetchPackages();
      });
  }

  private fetchPackages(): void {
    this.loading.set(true);
    this.api
      .getLabPackagesPaginated({
        page: this.currentPage(),
        limit: 12,
        search: this.searchQuery()
      })
      .subscribe((res) => {
        this.packages.set(res.data);
        this.pagination.set(res.pagination);
        this.currentPage.set(res.pagination.currentPage);
        this.loading.set(false);
      });
  }

  private navigateWithQuery(overrides: { page?: number; search?: string }): void {
    const page = overrides.page ?? this.currentPage();
    const search = overrides.search !== undefined ? overrides.search : this.searchQuery();
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        page: page > 1 ? page : null,
        search: search.trim() ? search.trim() : null
      }
    });
  }

  onSearchChange(val: string): void {
    this.searchQuery.set(val);
    this.searchSubject.next(val);
  }

  onPageChange(page: number): void {
    this.navigateWithQuery({ page });
    if (isPlatformBrowser(this.platformId)) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  resetSearch(): void {
    this.searchQuery.set('');
    this.navigateWithQuery({ search: '', page: 1 });
  }

  getDiscountPercent(pkg: LabPackage): number {
    if (pkg.discountPercent) return pkg.discountPercent;
    if (pkg.offerPrice !== null && pkg.offerPrice !== undefined && pkg.price > 0 && pkg.offerPrice < pkg.price) {
      return Math.round(((pkg.price - pkg.offerPrice) / pkg.price) * 100);
    }
    return 0;
  }

  getImageUrl(url?: string): string {
    return optimizeCloudinaryUrl(url, 700);
  }

  ngOnDestroy(): void {
    this.routeSub?.unsubscribe();
    this.searchSub?.unsubscribe();
  }
}
