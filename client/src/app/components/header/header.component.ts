
import {
  AfterViewInit,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  PLATFORM_ID,
  ViewChild,
  inject,
  signal
} from '@angular/core';

import { CommonModule, isPlatformBrowser } from '@angular/common';

import {
  Router,
  RouterLink,
  RouterLinkActive,
  NavigationEnd
} from '@angular/router';

import { filter } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { ApiService } from '../../services/api.service';
import { SettingsService } from '../../services/settings.service';
import { BusinessHoursService } from '../../services/business-hours.service';
import { AnalyticsService } from '../../services/analytics.service';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive],
  templateUrl: './header.component.html',
  styleUrl: './header.component.scss'
})
export class HeaderComponent implements AfterViewInit, OnDestroy {

  // Services
  api = inject(ApiService);
  settingsService = inject(SettingsService);
  businessHours = inject(BusinessHoursService);
  analytics = inject(AnalyticsService);

  private router = inject(Router);
  private platformId = inject(PLATFORM_ID);

  // Header reference
  @ViewChild('headerChrome') headerChrome?: ElementRef<HTMLElement>;

  // Signals
  settings = this.settingsService.settings;
  businessStatus = this.businessHours.status;
  menuOpen = signal<boolean>(false);

  // Resize observer
  private resizeObserver?: ResizeObserver;

  constructor() {
    this.settingsService.loadOnce();

    this.router.events
      .pipe(
        filter(
          (event): event is NavigationEnd =>
            event instanceof NavigationEnd
        ),
        takeUntilDestroyed()
      )
      .subscribe(() => {
        this.closeMenu();
      });
  }

  ngAfterViewInit(): void {
    if (!isPlatformBrowser(this.platformId)) return;

    const chromeEl = this.headerChrome?.nativeElement;
    if (!chromeEl) return;

    const updateHeaderOffset = () => {
      const height = Math.ceil(chromeEl.getBoundingClientRect().height);

      if (height > 0) {
        document.documentElement.style.setProperty(
          '--header-height',
          `${height}px`
        );
      }
    };

    updateHeaderOffset();

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => updateHeaderOffset());
      this.resizeObserver.observe(chromeEl);
    }
  }

  // Close navigation when Escape is pressed
  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.menuOpen()) {
      this.closeMenu();
    }
  }

  // Toggle mobile navigation
  toggleMenu(): void {
    this.menuOpen.update((v) => !v);
  }

  // Close mobile navigation
  closeMenu(): void {
    this.menuOpen.set(false);
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
  }
}
