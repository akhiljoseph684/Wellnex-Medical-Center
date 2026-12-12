import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { map, shareReplay, catchError } from 'rxjs/operators';
import { environment } from '../../environments/environment';
import {
  ApiResponse,
  BusinessSettings,
  Doctor,
  InstagramReel,
  LabPackage,
  MedicalService,
  PaginatedResult,
  PaginationMeta
} from '../models/models';

const EMPTY_PAGINATION: PaginationMeta = {
  currentPage: 1,
  limit: 12,
  totalItems: 0,
  totalPages: 0,
  hasNextPage: false,
  hasPreviousPage: false
};

@Injectable({
  providedIn: 'root'
})
export class ApiService {
  private http = inject(HttpClient);
  private baseUrl = environment.apiUrl;

  private settingsCache$?: Observable<BusinessSettings>;

  getSettings(): Observable<BusinessSettings> {
    if (!this.settingsCache$) {
      this.settingsCache$ = this.http
        .get<ApiResponse<BusinessSettings>>(`${this.baseUrl}/settings`)
        .pipe(
          map((res) => res.data),
          shareReplay(1),
          catchError(() => of(this.getEmptyFallbackSettings()))
        );
    }
    return this.settingsCache$;
  }

  getDoctorsPaginated(options: {
    page?: number;
    limit?: number;
    search?: string;
    specialization?: string;
    date?: string;
  } = {}): Observable<PaginatedResult<Doctor>> {
    let params = new HttpParams()
      .set('page', String(options.page ?? 1))
      .set('limit', String(options.limit ?? 12));
    if (options.search?.trim()) {
      params = params.set('search', options.search.trim());
    }
    if (options.specialization && options.specialization !== 'All') {
      params = params.set('specialization', options.specialization);
    }
    if (options.date) {
      params = params.set('date', options.date);
    }

    return this.http.get<ApiResponse<Doctor[]>>(`${this.baseUrl}/doctors`, { params }).pipe(
      map((res) => ({
        data: res.data || [],
        pagination: res.pagination || { ...EMPTY_PAGINATION, limit: options.limit ?? 12 },
        filters: res.filters
      })),
      catchError(() => of({ data: [], pagination: { ...EMPTY_PAGINATION, limit: options.limit ?? 12 } }))
    );
  }

  getDoctors(date?: string): Observable<Doctor[]> {
    return this.getDoctorsPaginated({ page: 1, limit: 12, date }).pipe(map((res) => res.data));
  }

  getDoctorBySlug(slug: string): Observable<Doctor | null> {
    return this.http.get<ApiResponse<Doctor>>(`${this.baseUrl}/doctors/${encodeURIComponent(slug)}`).pipe(
      map((res) => res.data),
      catchError(() => of(null))
    );
  }

  getServicesPaginated(options: {
    page?: number;
    limit?: number;
    search?: string;
  } = {}): Observable<PaginatedResult<MedicalService>> {
    let params = new HttpParams()
      .set('page', String(options.page ?? 1))
      .set('limit', String(options.limit ?? 12));
    if (options.search?.trim()) {
      params = params.set('search', options.search.trim());
    }

    return this.http.get<ApiResponse<MedicalService[]>>(`${this.baseUrl}/services`, { params }).pipe(
      map((res) => ({
        data: res.data || [],
        pagination: res.pagination || { ...EMPTY_PAGINATION, limit: options.limit ?? 12 }
      })),
      catchError(() => of({ data: [], pagination: { ...EMPTY_PAGINATION, limit: options.limit ?? 12 } }))
    );
  }

  getServices(): Observable<MedicalService[]> {
    return this.getServicesPaginated({ page: 1, limit: 12 }).pipe(map((res) => res.data));
  }

  getLabPackagesPaginated(options: {
    page?: number;
    limit?: number;
    search?: string;
  } = {}): Observable<PaginatedResult<LabPackage>> {
    let params = new HttpParams()
      .set('page', String(options.page ?? 1))
      .set('limit', String(options.limit ?? 12));
    if (options.search?.trim()) {
      params = params.set('search', options.search.trim());
    }

    return this.http.get<ApiResponse<LabPackage[]>>(`${this.baseUrl}/lab-packages`, { params }).pipe(
      map((res) => ({
        data: res.data || [],
        pagination: res.pagination || { ...EMPTY_PAGINATION, limit: options.limit ?? 12 }
      })),
      catchError(() => of({ data: [], pagination: { ...EMPTY_PAGINATION, limit: options.limit ?? 12 } }))
    );
  }

  getLabPackages(): Observable<LabPackage[]> {
    return this.getLabPackagesPaginated({ page: 1, limit: 12 }).pipe(map((res) => res.data));
  }

  getInstagramReels(): Observable<InstagramReel[]> {
    return this.http.get<ApiResponse<InstagramReel[]>>(`${this.baseUrl}/instagram-reels`).pipe(
      map((res) => res.data || []),
      catchError(() => of([]))
    );
  }

  formatWhatsAppUrl(phone: string, text: string): string {
    if (!phone) return '';
    const cleanNumber = phone.replace(/[^0-9]/g, '');
    if (!cleanNumber) return '';
    return `https://wa.me/${cleanNumber}?text=${encodeURIComponent(text)}`;
  }

  formatPhoneUrl(phone: string): string {
    if (!phone) return '';
    const cleanNumber = phone.replace(/[^0-9+]/g, '');
    return cleanNumber ? `tel:${cleanNumber}` : '';
  }

  private getEmptyFallbackSettings(): BusinessSettings {
    return {
      businessName: 'Wellnex Medical Center',
      tagline: 'Compassionate Care, Advanced Medicine',
      timezone: 'Asia/Kolkata',
      phoneNumber: '',
      whatsappNumber: '',
      email: '',
      address: '',
      googleMapsUrl: '',
      googleMapsEmbedUrl: '',
      instagramUrl: '',
      operatingHours: {
        monday: { isOpen: false, startTime: '', endTime: '' },
        tuesday: { isOpen: false, startTime: '', endTime: '' },
        wednesday: { isOpen: false, startTime: '', endTime: '' },
        thursday: { isOpen: false, startTime: '', endTime: '' },
        friday: { isOpen: false, startTime: '', endTime: '' },
        saturday: { isOpen: false, startTime: '', endTime: '' },
        sunday: { isOpen: false, startTime: '', endTime: '' }
      },
      about: {
        introduction: '',
        vision: '',
        mission: '',
        approach: '',
        images: []
      },
      socialLinks: {
        facebook: '',
        instagram: '',
        youtube: '',
        linkedin: ''
      }
    };
  }
}
