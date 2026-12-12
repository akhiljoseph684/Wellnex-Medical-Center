import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { environment } from '../../environments/environment';
import {
  ApiResponse,
  BusinessSettings,
  CloudinarySignature,
  DashboardStats,
  Doctor,
  DoctorAvailability,
  InstagramReel,
  LabPackage,
  MedicalService
} from '../models/models';

export interface AdminListQuery {
  page?: number;
  limit?: number;
  search?: string;
  isPublished?: '' | 'true' | 'false';
}

function buildAdminListParams(query?: AdminListQuery | string): HttpParams {
  let params = new HttpParams();
  if (typeof query === 'string') {
    if (query.trim()) params = params.set('search', query.trim());
    return params;
  }
  const page = query?.page ?? 1;
  const limit = query?.limit ?? 12;
  params = params.set('page', String(page)).set('limit', String(limit));
  if (query?.search?.trim()) {
    params = params.set('search', query.search.trim());
  }
  if (query?.isPublished === 'true' || query?.isPublished === 'false') {
    params = params.set('isPublished', query.isPublished);
  }
  return params;
}

@Injectable({
  providedIn: 'root'
})
export class AdminApiService {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/admin`;

  // Shared reactive state for Website Settings
  settingsState = signal<BusinessSettings | null>(null);

  // Dashboard Stats
  getDashboardStats(): Observable<ApiResponse<DashboardStats>> {
    return this.http.get<ApiResponse<DashboardStats>>(`${this.base}/dashboard`);
  }

  // Doctors
  getDoctors(query?: AdminListQuery | string): Observable<ApiResponse<Doctor[]>> {
    return this.http.get<ApiResponse<Doctor[]>>(`${this.base}/doctors`, {
      params: buildAdminListParams(query)
    });
  }

  getDoctor(id: string): Observable<ApiResponse<Doctor>> {
    return this.http.get<ApiResponse<Doctor>>(`${this.base}/doctors/${id}`);
  }

  createDoctor(data: Partial<Doctor>): Observable<ApiResponse<Doctor>> {
    return this.http.post<ApiResponse<Doctor>>(`${this.base}/doctors`, data);
  }

  updateDoctor(id: string, data: Partial<Doctor>): Observable<ApiResponse<Doctor>> {
    return this.http.put<ApiResponse<Doctor>>(`${this.base}/doctors/${id}`, data);
  }

  deleteDoctor(id: string): Observable<ApiResponse<any>> {
    return this.http.delete<ApiResponse<any>>(`${this.base}/doctors/${id}`);
  }

  // Doctor Availability
  getAvailabilityRecords(doctorId?: string): Observable<ApiResponse<DoctorAvailability[]>> {
    const query = doctorId ? `?doctorId=${encodeURIComponent(doctorId)}` : '';
    return this.http.get<ApiResponse<DoctorAvailability[]>>(`${this.base}/availability${query}`);
  }

  createAvailability(data: {
    doctorId: string;
    startDate: string;
    endDate: string;
    status: 'AVAILABLE' | 'ON_LEAVE' | 'HALF_DAY' | 'UNAVAILABLE';
    session?: 'MORNING' | 'AFTERNOON' | 'CUSTOM';
    startTime?: string;
    endTime?: string;
    note?: string;
  }): Observable<ApiResponse<DoctorAvailability>> {
    return this.http.post<ApiResponse<DoctorAvailability>>(
      `${this.base}/doctors/${data.doctorId}/availability`,
      data
    );
  }

  updateAvailability(id: string, data: any): Observable<ApiResponse<DoctorAvailability>> {
    return this.http.put<ApiResponse<DoctorAvailability>>(`${this.base}/availability/${id}`, data);
  }

  deleteAvailability(id: string): Observable<ApiResponse<any>> {
    return this.http.delete<ApiResponse<any>>(`${this.base}/availability/${id}`);
  }

  // Services
  getServices(query?: AdminListQuery): Observable<ApiResponse<MedicalService[]>> {
    return this.http.get<ApiResponse<MedicalService[]>>(`${this.base}/services`, {
      params: buildAdminListParams(query)
    });
  }

  createService(data: Partial<MedicalService>): Observable<ApiResponse<MedicalService>> {
    return this.http.post<ApiResponse<MedicalService>>(`${this.base}/services`, data);
  }

  updateService(id: string, data: Partial<MedicalService>): Observable<ApiResponse<MedicalService>> {
    return this.http.put<ApiResponse<MedicalService>>(`${this.base}/services/${id}`, data);
  }

  toggleServicePublish(id: string): Observable<ApiResponse<MedicalService>> {
    return this.http.patch<ApiResponse<MedicalService>>(`${this.base}/services/${id}/toggle-publish`, {});
  }

  deleteService(id: string): Observable<ApiResponse<any>> {
    return this.http.delete<ApiResponse<any>>(`${this.base}/services/${id}`);
  }

  // Lab Packages
  getPackages(query?: AdminListQuery): Observable<ApiResponse<LabPackage[]>> {
    return this.http.get<ApiResponse<LabPackage[]>>(`${this.base}/lab-packages`, {
      params: buildAdminListParams(query)
    });
  }

  createPackage(data: Partial<LabPackage>): Observable<ApiResponse<LabPackage>> {
    return this.http.post<ApiResponse<LabPackage>>(`${this.base}/lab-packages`, data);
  }

  updatePackage(id: string, data: Partial<LabPackage>): Observable<ApiResponse<LabPackage>> {
    return this.http.put<ApiResponse<LabPackage>>(`${this.base}/lab-packages/${id}`, data);
  }

  deletePackage(id: string): Observable<ApiResponse<any>> {
    return this.http.delete<ApiResponse<any>>(`${this.base}/lab-packages/${id}`);
  }

  // Instagram Reels
  getReels(): Observable<ApiResponse<InstagramReel[]>> {
    return this.http.get<ApiResponse<InstagramReel[]>>(`${this.base}/instagram-reels`);
  }

  createReel(data: Partial<InstagramReel>): Observable<ApiResponse<InstagramReel>> {
    return this.http.post<ApiResponse<InstagramReel>>(`${this.base}/instagram-reels`, data);
  }

  updateReel(id: string, data: Partial<InstagramReel>): Observable<ApiResponse<InstagramReel>> {
    return this.http.put<ApiResponse<InstagramReel>>(`${this.base}/instagram-reels/${id}`, data);
  }

  deleteReel(id: string): Observable<ApiResponse<any>> {
    return this.http.delete<ApiResponse<any>>(`${this.base}/instagram-reels/${id}`);
  }

  // Business Settings
  getSettings(): Observable<ApiResponse<BusinessSettings>> {
    return this.http.get<ApiResponse<BusinessSettings>>(`${this.base}/settings`).pipe(
      tap((res) => {
        if (res.success && res.data) {
          this.settingsState.set(res.data);
        }
      })
    );
  }

  updateSettings(data: Partial<BusinessSettings>): Observable<ApiResponse<BusinessSettings>> {
    return this.http.put<ApiResponse<BusinessSettings>>(`${this.base}/settings`, data).pipe(
      tap((res) => {
        if (res.success && res.data) {
          this.settingsState.set(res.data);
        }
      })
    );
  }

  updateSettingsSection(
    section: 'business' | 'hours' | 'about' | 'social',
    payload: any
  ): Observable<ApiResponse<BusinessSettings>> {
    return this.http.patch<ApiResponse<BusinessSettings>>(`${this.base}/settings/${section}`, payload).pipe(
      tap((res) => {
        if (res.success && res.data) {
          this.settingsState.set(res.data);
        }
      })
    );
  }

  // Cloudinary Signed Uploads
  getUploadStatus(): Observable<ApiResponse<{ configured: boolean }>> {
    return this.http.get<ApiResponse<{ configured: boolean }>>(`${this.base}/media/status`);
  }

  getUploadSignature(folder: string): Observable<ApiResponse<CloudinarySignature>> {
    return this.http.get<ApiResponse<CloudinarySignature>>(
      `${this.base}/media/signature?folder=${encodeURIComponent(folder)}`
    );
  }

  uploadToCloudinary(file: File, sig: CloudinarySignature): Observable<{ secure_url: string; public_id: string }> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('api_key', sig.apiKey);
    formData.append('timestamp', String(sig.timestamp));
    formData.append('signature', sig.signature);
    formData.append('folder', sig.folder);

    return this.http.post<{ secure_url: string; public_id: string }>(
      `https://api.cloudinary.com/v1_1/${sig.cloudName}/image/upload`,
      formData
    );
  }

  deleteCloudinaryAsset(publicId: string): Observable<ApiResponse<any>> {
    return this.http.post<ApiResponse<any>>(`${this.base}/media/delete`, { publicId });
  }
}
