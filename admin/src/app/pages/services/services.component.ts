import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Subject, Subscription } from 'rxjs';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { AdminApiService } from '../../services/admin-api.service';
import { ToastService } from '../../services/toast.service';
import { ViewportService } from '../../services/viewport.service';
import { ImageUploadComponent } from '../../shared/image-upload/image-upload.component';
import { ConfirmDialogComponent } from '../../shared/confirm-dialog/confirm-dialog.component';
import { PaginationComponent } from '../../shared/pagination/pagination.component';
import { ImageRef, MedicalService, PaginationMeta } from '../../models/models';

@Component({
  selector: 'app-services',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    ImageUploadComponent,
    ConfirmDialogComponent,
    PaginationComponent
  ],
  templateUrl: './services.component.html',
  styleUrl: './services.component.scss'
})
export class ServicesComponent implements OnInit, OnDestroy {
  private api = inject(AdminApiService);
  private fb = inject(FormBuilder);
  private toast = inject(ToastService);
  viewport = inject(ViewportService);

  services = signal<MedicalService[]>([]);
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

  modalOpen = signal<boolean>(false);
  editingId = signal<string | null>(null);
  saving = signal<boolean>(false);
  serviceImage = signal<ImageRef>({ url: '', publicId: '' });

  confirmTarget = signal<MedicalService | null>(null);
  deleting = signal<boolean>(false);

  private searchSubject = new Subject<string>();
  private searchSub?: Subscription;

  readonly iconOptions = [
    { value: 'stethoscope', label: 'Stethoscope (OP Consultation)' },
    { value: 'pill', label: 'Medicine / Pharmacy' },
    { value: 'flask', label: 'Laboratory Flask' },
    { value: 'heart-pulse', label: 'Heart / ECG' },
    { value: 'bed', label: 'Observation Bed' },
    { value: 'shield-plus', label: 'Procedure Room' },
    { value: 'clipboard-check', label: 'Clinical Pharmacist' },
    { value: 'book-open', label: 'Drug Information' }
  ];

  form: FormGroup = this.fb.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    description: ['', [Validators.required, Validators.minLength(5)]],
    icon: ['stethoscope'],
    isPublished: [true]
  });

  ngOnInit(): void {
    this.searchSub = this.searchSubject
      .pipe(debounceTime(280), distinctUntilChanged())
      .subscribe((term) => {
        this.searchQuery.set(term);
        this.currentPage.set(1);
        this.loadServices(1);
      });

    this.loadServices(1);
  }

  loadServices(page = this.currentPage()): void {
    this.loading.set(true);
    this.api
      .getServices({
        page,
        limit: 12,
        search: this.searchQuery(),
        isPublished: this.publishFilter()
      })
      .subscribe({
        next: (res) => {
          this.services.set(res.data || []);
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
          this.toast.error(err?.error?.message || 'Failed to load services.');
        }
      });
  }

  onSearch(event: Event): void {
    this.searchSubject.next((event.target as HTMLInputElement).value);
  }

  onPublishFilterChange(event: Event): void {
    this.publishFilter.set((event.target as HTMLSelectElement).value as '' | 'true' | 'false');
    this.currentPage.set(1);
    this.loadServices(1);
  }

  onPageChange(page: number): void {
    this.currentPage.set(page);
    this.loadServices(page);
  }

  openCreate(): void {
    this.editingId.set(null);
    this.form.reset({
      name: '',
      description: '',
      icon: 'stethoscope',
      isPublished: true
    });
    this.serviceImage.set({ url: '', publicId: '' });
    this.modalOpen.set(true);
  }

  openEdit(svc: MedicalService): void {
    this.editingId.set(svc._id);
    this.form.patchValue({
      name: svc.name,
      description: svc.description,
      icon: svc.icon || 'stethoscope',
      isPublished: svc.isPublished
    });
    this.serviceImage.set(svc.image || { url: '', publicId: '' });
    this.modalOpen.set(true);
  }

  togglePublish(svc: MedicalService): void {
    this.api.toggleServicePublish(svc._id).subscribe({
      next: (res) => {
        this.toast.success(res.message || 'Service visibility updated.');
        this.loadServices(this.currentPage());
      },
      error: (err) => this.toast.error(err?.error?.message || 'Failed to toggle publish state.')
    });
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.saving.set(true);
    const payload = {
      ...this.form.value,
      image: this.serviceImage()
    };

    const isEditing = Boolean(this.editingId());
    const req = isEditing
      ? this.api.updateService(this.editingId()!, payload)
      : this.api.createService(payload);

    req.subscribe({
      next: () => {
        this.saving.set(false);
        this.modalOpen.set(false);
        this.toast.success(isEditing ? 'Service updated.' : 'Service created.');
        this.loadServices(isEditing ? this.currentPage() : 1);
      },
      error: (err) => {
        this.saving.set(false);
        this.toast.error(err?.error?.message || 'Failed to save service.');
      }
    });
  }

  executeDelete(): void {
    const target = this.confirmTarget();
    if (!target) return;
    this.deleting.set(true);

    this.api.deleteService(target._id).subscribe({
      next: () => {
        this.deleting.set(false);
        this.confirmTarget.set(null);
        this.toast.success(`Deleted "${target.name}".`);
        this.loadServices(this.currentPage());
      },
      error: (err) => {
        this.deleting.set(false);
        this.toast.error(err?.error?.message || 'Failed to delete service.');
      }
    });
  }

  ngOnDestroy(): void {
    this.searchSub?.unsubscribe();
  }
}
