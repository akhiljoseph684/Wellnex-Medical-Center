import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { App } from './app';
import { ChangePasswordComponent } from './pages/change-password/change-password.component';
import { PaginationComponent } from './shared/pagination/pagination.component';
import { ToastService } from './services/toast.service';
import { AuthService } from './services/auth.service';

describe('Wellnex Admin App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App, ChangePasswordComponent, PaginationComponent],
      providers: [provideRouter([]), provideHttpClient(), ToastService, AuthService]
    }).compileComponents();
  });

  it('should create the admin root shell', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    expect(fixture.componentInstance).toBeTruthy();
    expect((fixture.nativeElement as HTMLElement).querySelector('router-outlet')).toBeTruthy();
  });

  it('keeps ChangePasswordComponent fields hidden by default and toggles individually', () => {
    const fixture = TestBed.createComponent(ChangePasswordComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    expect(comp.showCurrent()).toBe(false);
    expect(comp.showNew()).toBe(false);
    expect(comp.showConfirm()).toBe(false);

    comp.showNew.set(true);
    expect(comp.showCurrent()).toBe(false);
    expect(comp.showNew()).toBe(true);
    expect(comp.showConfirm()).toBe(false);

    comp.form.patchValue({
      currentPassword: 'OldPassword123',
      newPassword: 'NewPassword123!',
      confirmPassword: 'MismatchPassword'
    });
    expect(comp.form.errors?.['mismatch']).toBe(true);
  });

  it('renders admin pagination summary and smart page numbers up to 12 per page', () => {
    const fixture = TestBed.createComponent(PaginationComponent);
    const comp = fixture.componentInstance;
    comp.pagination = {
      currentPage: 1,
      limit: 12,
      totalItems: 35,
      totalPages: 3,
      hasNextPage: true,
      hasPreviousPage: false
    };
    fixture.detectChanges();

    expect(comp.rangeStart()).toBe(1);
    expect(comp.rangeEnd()).toBe(12);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Showing 1–12 of 35');
  });
});
