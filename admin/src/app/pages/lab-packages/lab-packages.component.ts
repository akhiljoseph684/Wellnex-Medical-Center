import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  AbstractControl,
  FormBuilder,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  ValidationErrors,
  Validators
} from '@angular/forms';
import { Subject, Subscription } from 'rxjs';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { AdminApiService } from '../../services/admin-api.service';
import { ToastService } from '../../services/toast.service';
import { ViewportService } from '../../services/viewport.service';
import { ImageUploadComponent } from '../../shared/image-upload/image-upload.component';
import { ConfirmDialogComponent } from '../../shared/confirm-dialog/confirm-dialog.component';
import { PaginationComponent } from '../../shared/pagination/pagination.component';
import { ImageRef, LabPackage, PaginationMeta } from '../../models/models';

function packagePriceValidator(group: AbstractControl): ValidationErrors | null {
  const price = Number(group.get('price')?.value);
  const offerRaw = group.get('offerPrice')?.value;
  if (offerRaw === null || offerRaw === '' || offerRaw === undefined) return null;
  const offer = Number(offerRaw);
  if (!Number.isNaN(price) && !Number.isNaN(offer) && offer > price) {
    return { offerExceedsPrice: 'Offer price cannot exceed original price.' };
  }
  return null;
}

@Component({
  selector: 'app-lab-packages',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
    ImageUploadComponent,
    ConfirmDialogComponent,
    PaginationComponent
  ],
  templateUrl: './lab-packages.component.html',
  styleUrl: './lab-packages.component.scss'
})
export class LabPackagesComponent implements OnInit, OnDestroy {
  private api = inject(AdminApiService);
  private fb = inject(FormBuilder);
  private toast = inject(ToastService);
  viewport = inject(ViewportService);

  packages = signal<LabPackage[]>([]);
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

  packageImage = signal<ImageRef>({ url: '', publicId: '' });
  testsList = signal<string[]>([]);
  newTestInput = '';

  confirmTarget = signal<LabPackage | null>(null);
  deleting = signal<boolean>(false);

  private searchSubject = new Subject<string>();
  private searchSub?: Subscription;

  form: FormGroup = this.fb.group(
    {
      name: ['', [Validators.required, Validators.minLength(2)]],
      description: [''],
      price: [0, [Validators.required, Validators.min(0)]],
      offerPrice: [null, [Validators.min(0)]],
      isPublished: [true]
    },
    { validators: packagePriceValidator }
  );

  ngOnInit(): void {
    this.searchSub = this.searchSubject
      .pipe(debounceTime(280), distinctUntilChanged())
      .subscribe((term) => {
        this.searchQuery.set(term);
        this.currentPage.set(1);
        this.loadPackages(1);
      });

    this.loadPackages(1);
  }

  loadPackages(page = this.currentPage()): void {
    this.loading.set(true);
    this.api
      .getPackages({
        page,
        limit: 12,
        search: this.searchQuery(),
        isPublished: this.publishFilter()
      })
      .subscribe({
        next: (res) => {
          this.packages.set(res.data || []);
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
          this.toast.error(err?.error?.message || 'Failed to load lab packages.');
        }
      });
  }

  onSearch(event: Event): void {
    this.searchSubject.next((event.target as HTMLInputElement).value);
  }

  onPublishFilterChange(event: Event): void {
    this.publishFilter.set((event.target as HTMLSelectElement).value as '' | 'true' | 'false');
    this.currentPage.set(1);
    this.loadPackages(1);
  }

  onPageChange(page: number): void {
    this.currentPage.set(page);
    this.loadPackages(page);
  }

  openCreate(): void {
    this.editingId.set(null);
    this.form.reset({
      name: '',
      description: '',
      price: 499,
      offerPrice: null,
      isPublished: true
    });
    this.testsList.set([]);
    this.newTestInput = '';
    this.packageImage.set({ url: '', publicId: '' });
    this.modalOpen.set(true);
  }

  openEdit(pkg: LabPackage): void {
    this.editingId.set(pkg._id);
    this.form.patchValue({
      name: pkg.name,
      description: pkg.description || '',
      price: pkg.price,
      offerPrice: pkg.offerPrice ?? null,
      isPublished: pkg.isPublished
    });
    this.testsList.set([...(pkg.tests || [])]);
    this.newTestInput = '';
    this.packageImage.set(pkg.image || { url: '', publicId: '' });
    this.modalOpen.set(true);
  }

  addTestPoint(): void {
    const trimmed = this.newTestInput.trim();
    if (!trimmed) return;
    this.testsList.update((list) => [...list, trimmed]);
    this.newTestInput = '';
  }

  removeTestPoint(index: number): void {
    this.testsList.update((list) => list.filter((_, i) => i !== index));
  }

  computeDiscount(price: number, offerPrice?: number | null): number {
    if (offerPrice === null || offerPrice === undefined || price <= 0 || offerPrice >= price) return 0;
    return Math.round(((price - offerPrice) / price) * 100);
  }

  togglePublish(pkg: LabPackage): void {
    this.api
      .updatePackage(pkg._id, {
        name: pkg.name,
        description: pkg.description,
        price: pkg.price,
        offerPrice: pkg.offerPrice ?? null,
        tests: pkg.tests,
        image: pkg.image,
        isPublished: !pkg.isPublished
      })
      .subscribe({
        next: () => {
          this.toast.success(`Package ${!pkg.isPublished ? 'published' : 'unpublished'}.`);
          this.loadPackages(this.currentPage());
        },
        error: (err) => this.toast.error(err?.error?.message || 'Failed to update status.')
      });
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.toast.error('Please verify package name and pricing rules.');
      return;
    }

    if (this.testsList().length === 0) {
      this.toast.error('At least one included test point is required.');
      return;
    }

    this.saving.set(true);
    const val = this.form.value;
    const payload = {
      name: val.name,
      description: val.description || '',
      price: Number(val.price),
      offerPrice: val.offerPrice !== null && val.offerPrice !== '' ? Number(val.offerPrice) : null,
      tests: this.testsList(),
      image: this.packageImage(),
      isPublished: Boolean(val.isPublished)
    };

    const isEditing = Boolean(this.editingId());
    const req = isEditing
      ? this.api.updatePackage(this.editingId()!, payload)
      : this.api.createPackage(payload);

    req.subscribe({
      next: () => {
        this.saving.set(false);
        this.modalOpen.set(false);
        this.toast.success(isEditing ? 'Package updated.' : 'Package created.');
        this.loadPackages(isEditing ? this.currentPage() : 1);
      },
      error: (err) => {
        this.saving.set(false);
        this.toast.error(err?.error?.errors?.[0]?.message || err?.error?.message || 'Failed to save package.');
      }
    });
  }

  executeDelete(): void {
    const target = this.confirmTarget();
    if (!target) return;
    this.deleting.set(true);

    this.api.deletePackage(target._id).subscribe({
      next: () => {
        this.deleting.set(false);
        this.confirmTarget.set(null);
        this.toast.success(`Deleted "${target.name}".`);
        this.loadPackages(this.currentPage());
      },
      error: (err) => {
        this.deleting.set(false);
        this.toast.error(err?.error?.message || 'Failed to delete package.');
      }
    });
  }

  ngOnDestroy(): void {
    this.searchSub?.unsubscribe();
  }
}
