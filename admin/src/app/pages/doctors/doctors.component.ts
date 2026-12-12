import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subject, Subscription } from 'rxjs';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { AdminApiService } from '../../services/admin-api.service';
import { ToastService } from '../../services/toast.service';
import { ViewportService } from '../../services/viewport.service';
import { DoctorFormComponent } from '../doctor-form/doctor-form.component';
import { ConfirmDialogComponent } from '../../shared/confirm-dialog/confirm-dialog.component';
import { PaginationComponent } from '../../shared/pagination/pagination.component';
import { DAYS_OF_WEEK, Doctor, PaginationMeta, WeeklyConsultationSchedule } from '../../models/models';

@Component({
  selector: 'app-doctors',
  standalone: true,
  imports: [CommonModule, DoctorFormComponent, ConfirmDialogComponent, PaginationComponent],
  templateUrl: './doctors.component.html',
  styleUrl: './doctors.component.scss'
})
export class DoctorsComponent implements OnInit, OnDestroy {
  private api = inject(AdminApiService);
  private toast = inject(ToastService);
  viewport = inject(ViewportService);

  doctors = signal<Doctor[]>([]);
  pagination = signal<PaginationMeta>({
    currentPage: 1,
    limit: 12,
    totalItems: 0,
    totalPages: 0,
    hasNextPage: false,
    hasPreviousPage: false
  });
  loading = signal<boolean>(true);
  searchQuery = signal<string>('');
  publishFilter = signal<'' | 'true' | 'false'>('');
  currentPage = signal<number>(1);

  formOpen = signal<boolean>(false);
  editingDoctor = signal<Doctor | null>(null);

  confirmTarget = signal<Doctor | null>(null);
  deleting = signal<boolean>(false);

  private searchSubject = new Subject<string>();
  private searchSub?: Subscription;

  ngOnInit(): void {
    this.searchSub = this.searchSubject
      .pipe(debounceTime(280), distinctUntilChanged())
      .subscribe((term) => {
        this.searchQuery.set(term);
        this.currentPage.set(1);
        this.loadDoctors(1);
      });

    this.loadDoctors(1);
  }

  loadDoctors(page = this.currentPage()): void {
    this.loading.set(true);
    this.api
      .getDoctors({
        page,
        limit: 12,
        search: this.searchQuery(),
        isPublished: this.publishFilter()
      })
      .subscribe({
        next: (res) => {
          this.doctors.set(res.data || []);
          const meta = res.pagination || {
            currentPage: page,
            limit: 12,
            totalItems: (res.data || []).length,
            totalPages: (res.data || []).length > 0 ? 1 : 0,
            hasNextPage: false,
            hasPreviousPage: false
          };
          this.pagination.set(meta);
          this.currentPage.set(meta.currentPage);
          this.loading.set(false);
        },
        error: (err) => {
          this.loading.set(false);
          this.toast.error(err?.error?.message || 'Failed to load doctors.');
        }
      });
  }

  onSearch(event: Event): void {
    const val = (event.target as HTMLInputElement).value;
    this.searchSubject.next(val);
  }

  onPublishFilterChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value as '' | 'true' | 'false';
    this.publishFilter.set(val);
    this.currentPage.set(1);
    this.loadDoctors(1);
  }

  onPageChange(page: number): void {
    this.currentPage.set(page);
    this.loadDoctors(page);
  }

  openCreate(): void {
    this.editingDoctor.set(null);
    this.formOpen.set(true);
  }

  openEdit(doc: Doctor): void {
    this.editingDoctor.set(doc);
    this.formOpen.set(true);
  }

  onSaved(): void {
    const wasEditing = Boolean(this.editingDoctor());
    this.formOpen.set(false);
    const targetPage = wasEditing ? this.currentPage() : 1;
    this.loadDoctors(targetPage);
  }

  confirmDelete(doc: Doctor): void {
    this.confirmTarget.set(doc);
  }

  executeDelete(): void {
    const target = this.confirmTarget();
    if (!target) return;
    this.deleting.set(true);

    this.api.deleteDoctor(target._id).subscribe({
      next: () => {
        this.deleting.set(false);
        this.confirmTarget.set(null);
        this.toast.success(`Removed ${target.name} and linked availability records.`);
        this.loadDoctors(this.currentPage());
      },
      error: (err) => {
        this.deleting.set(false);
        this.toast.error(err?.error?.message || 'Failed to delete doctor.');
      }
    });
  }

  formatScheduleSummary(schedule?: WeeklyConsultationSchedule): string {
    if (!schedule) return 'Schedule not configured';
    const openDays = DAYS_OF_WEEK.filter((d) => schedule[d]?.isAvailable);
    if (openDays.length === 0) return 'No consultation days configured';
    if (openDays.length === 7) return 'Monday – Sunday';
    return openDays.map((d) => d.charAt(0).toUpperCase() + d.slice(1)).join(', ');
  }

  ngOnDestroy(): void {
    this.searchSub?.unsubscribe();
  }
}
