import { Injectable, signal, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { catchError, finalize, map, shareReplay, tap } from 'rxjs/operators';
import { environment } from '../../environments/environment';
import { AdminUser, ApiResponse, AuthResponse } from '../models/models';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);
  private base = `${environment.apiUrl}/admin/auth`;

  currentUser = signal<AdminUser | null>(null);
  isAuthenticated = signal<boolean>(false);
  sessionInitialized = signal<boolean>(false);

  private refreshInFlight$: Observable<boolean> | null = null;

  /**
   * Restores persistent HTTP-only cookie session on application boot/browser refresh.
   * Never touches localStorage.
   */
  restoreSession(): Promise<void> {
    return new Promise((resolve) => {
      this.http
        .get<ApiResponse<{ admin: AdminUser }>>(`${this.base}/me`, { withCredentials: true })
        .pipe(
          tap((res) => {
            if (res.success && res.data?.admin) {
              this.currentUser.set(res.data.admin);
              this.isAuthenticated.set(true);
            }
          }),
          catchError(() => {
            // Try refreshing once using the 90-day HTTP-only refresh cookie
            return this.refreshSession().pipe(
              catchError(() => {
                this.clearState();
                return of(false);
              })
            );
          })
        )
        .subscribe({
          next: () => {
            this.sessionInitialized.set(true);
            resolve();
          },
          error: () => {
            this.clearState();
            this.sessionInitialized.set(true);
            resolve();
          }
        });
    });
  }

  login(credentials: { email: string; password: string }): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${this.base}/login`, credentials, { withCredentials: true })
      .pipe(
        tap((res) => {
          if (res.success && res.data?.admin) {
            this.currentUser.set(res.data.admin);
            this.isAuthenticated.set(true);
          }
        })
      );
  }

  /**
   * Single-flight refresh call preventing parallel token rotation races across simultaneous requests.
   */
  refreshSession(): Observable<boolean> {
    if (this.refreshInFlight$) {
      return this.refreshInFlight$;
    }

    this.refreshInFlight$ = this.http
      .post<AuthResponse>(`${this.base}/refresh`, {}, { withCredentials: true })
      .pipe(
        map((res) => {
          if (res.success && res.data?.admin) {
            this.currentUser.set(res.data.admin);
            this.isAuthenticated.set(true);
            return true;
          }
          return false;
        }),
        catchError((err) => {
          this.clearState();
          return throwError(() => err);
        }),
        finalize(() => {
          this.refreshInFlight$ = null;
        }),
        shareReplay(1)
      );

    return this.refreshInFlight$;
  }

  fetchProfile(): Observable<ApiResponse<{ admin: AdminUser }>> {
    return this.http
      .get<ApiResponse<{ admin: AdminUser }>>(`${this.base}/me`, { withCredentials: true })
      .pipe(
        tap((res) => {
          if (res.success && res.data?.admin) {
            this.currentUser.set(res.data.admin);
          }
        })
      );
  }

  updateProfile(name: string): Observable<ApiResponse<{ admin: AdminUser }>> {
    return this.http
      .put<ApiResponse<{ admin: AdminUser }>>(`${this.base}/profile`, { name }, { withCredentials: true })
      .pipe(
        tap((res) => {
          if (res.success && res.data?.admin) {
            this.currentUser.set(res.data.admin);
          }
        })
      );
  }

  changePassword(payload: {
    currentPassword: string;
    newPassword: string;
    confirmPassword: string;
  }): Observable<ApiResponse<any>> {
    return this.http.put<ApiResponse<any>>(`${this.base}/change-password`, payload, { withCredentials: true });
  }

  logout(): void {
    this.http
      .post(`${this.base}/logout`, {}, { withCredentials: true })
      .pipe(catchError(() => of(null)))
      .subscribe(() => {
        this.clearState();
        this.router.navigate(['/login']);
      });
  }

  forceLogoutToLogin(): void {
    this.clearState();
    this.router.navigate(['/login']);
  }

  private clearState(): void {
    this.currentUser.set(null);
    this.isAuthenticated.set(false);
  }
}
