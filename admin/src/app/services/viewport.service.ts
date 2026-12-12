import { Injectable, OnDestroy, signal } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class ViewportService implements OnDestroy {
  isDesktop = signal<boolean>(true);
  private mediaQuery: MediaQueryList | null = null;
  private listener: ((e: MediaQueryListEvent) => void) | null = null;

  constructor() {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      this.mediaQuery = window.matchMedia('(min-width: 901px)');
      this.isDesktop.set(this.mediaQuery.matches);
      this.listener = (e: MediaQueryListEvent) => this.isDesktop.set(e.matches);
      this.mediaQuery.addEventListener('change', this.listener);
    }
  }

  ngOnDestroy(): void {
    if (this.mediaQuery && this.listener) {
      this.mediaQuery.removeEventListener('change', this.listener);
    }
  }
}
