import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { environment } from '../../environments/environment';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const isApiRequest = req.url.startsWith(environment.apiUrl);

  // Only attach credentials to our backend API, never to external Cloudinary uploads
  const modifiedReq = isApiRequest ? req.clone({ withCredentials: true }) : req;

  return next(modifiedReq).pipe(
    catchError((error: HttpErrorResponse) => {
      const isAuthEndpoint =
        req.url.includes('/admin/auth/login') ||
        req.url.includes('/admin/auth/refresh') ||
        req.url.includes('/admin/auth/logout');

      if (isApiRequest && error.status === 401 && !isAuthEndpoint) {
        return authService.refreshSession().pipe(
          switchMap((refreshed) => {
            if (refreshed) {
              return next(req.clone({ withCredentials: true }));
            }
            authService.forceLogoutToLogin();
            return throwError(() => error);
          }),
          catchError((refreshErr) => {
            authService.forceLogoutToLogin();
            return throwError(() => refreshErr);
          })
        );
      }

      return throwError(() => error);
    })
  );
};
