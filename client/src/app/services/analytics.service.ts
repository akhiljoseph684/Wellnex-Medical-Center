import { Injectable, inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Router, NavigationEnd } from '@angular/router';
import { filter } from 'rxjs/operators';
import { environment } from '../../environments/environment';

declare global {
  interface Window {
    dataLayer: any[];
    gtag?: (...args: any[]) => void;
  }
}

@Injectable({
  providedIn: 'root'
})
export class AnalyticsService {
  private router = inject(Router);
  private platformId = inject(PLATFORM_ID);
  private isBrowser = isPlatformBrowser(this.platformId);
  private measurementId = environment.gaMeasurementId;

  init(): void {
    if (!this.isBrowser || !this.measurementId) return;

    // Load gtag.js script dynamically
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${this.measurementId}`;
    document.head.appendChild(script);

    window.dataLayer = window.dataLayer || [];
    window.gtag = function () {
      window.dataLayer.push(arguments);
    };

    window.gtag('js', new Date());
    window.gtag('config', this.measurementId, {
      send_page_view: false // Managed manually via Angular router to prevent duplicates
    });

    // Track Angular router navigation
    this.router.events
      .pipe(filter(event => event instanceof NavigationEnd))
      .subscribe((event: any) => {
        this.trackPageView(event.urlAfterRedirects);
      });
  }

  trackPageView(url: string): void {
    if (!this.isBrowser || !window.gtag || !this.measurementId) return;
    window.gtag('event', 'page_view', {
      page_path: url,
      page_title: document.title,
      send_to: this.measurementId
    });
  }

  trackEvent(eventName: string, params: Record<string, any> = {}): void {
    if (!this.isBrowser || !window.gtag) return;
    window.gtag('event', eventName, params);
  }

  trackWhatsAppClick(source: string, detail?: string): void {
    this.trackEvent('whatsapp_click', {
      source,
      detail: detail || 'General Enquiry'
    });
  }

  trackPhoneClick(source: string): void {
    this.trackEvent('phone_call_click', {
      source
    });
  }

  trackDoctorView(doctorName: string, specialization: string): void {
    this.trackEvent('doctor_profile_view', {
      doctor_name: doctorName,
      specialization
    });
  }

  trackPackageView(packageName: string, price?: string): void {
    this.trackEvent('lab_package_view', {
      package_name: packageName,
      price: price || 'N/A'
    });
  }

  trackDirectionsClick(): void {
    this.trackEvent('google_maps_directions_click', {
      location: 'Wellnex Medical Center'
    });
  }
}
