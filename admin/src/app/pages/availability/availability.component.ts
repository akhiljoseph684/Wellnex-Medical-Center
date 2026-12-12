import { Component, OnInit, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { AdminApiService } from '../../services/admin-api.service';
import { ToastService } from '../../services/toast.service';
import { ViewportService } from '../../services/viewport.service';
import { AvailabilityBadgeComponent } from '../../shared/availability-badge/availability-badge.component';
import { ConfirmDialogComponent } from '../../shared/confirm-dialog/confirm-dialog.component';
import { Doctor, DoctorAvailability } from '../../models/models';

@Component({
  selector: 'app-availability',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, AvailabilityBadgeComponent, ConfirmDialogComponent],
  templateUrl: './availability.component.html',
  styleUrl: './availability.component.scss'
})
export class AvailabilityComponent implements OnInit {
  private api = inject(AdminApiService);
  private fb = inject(FormBuilder);
  private toast = inject(ToastService);
  viewport = inject(ViewportService);

  doctors = signal<Doctor[]>([]);
  records = signal<DoctorAvailability[]>([]);
  filteredRecords = signal<DoctorAvailability[]>([]);
  loading = signal<boolean>(true);
  selectedDoctorFilter = signal<string>('');

  modalOpen = signal<boolean>(false);
  editingId = signal<string | null>(null);
  saving = signal<boolean>(false);

  confirmTarget = signal<DoctorAvailability | null>(null);
  deleting = signal<boolean>(false);

  availabilityForm: FormGroup = this.fb.group({
    doctorId: ['', Validators.required],
    status: ['ON_LEAVE', Validators.required],
    session: ['MORNING'],
    startDate: [this.todayIST(), Validators.required],
    endDate: [this.todayIST(), Validators.required],
    startTime: [''],
    endTime: [''],
    note: ['']
  });

  ngOnInit(): void {
    this.loadData();
  }

  private todayIST(): string {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(new Date());
  }

  loadData(): void {
    this.loading.set(true);
    this.api.getDoctors({ page: 1, limit: 100 }).subscribe({
      next: (res) => this.doctors.set(res.data || [])
    });

    this.api.getAvailabilityRecords().subscribe({
      next: (res) => {
        this.records.set(res.data || []);
        this.applyFilter();
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.toast.error(err?.error?.message || 'Failed to load availability overrides.');
      }
    });
  }

  filterByDoctor(event: Event): void {
    this.selectedDoctorFilter.set((event.target as HTMLSelectElement).value);
    this.applyFilter();
  }

  private applyFilter(): void {
    const id = this.selectedDoctorFilter();
    if (!id) {
      this.filteredRecords.set(this.records());
    } else {
      this.filteredRecords.set(
        this.records().filter((r) => {
          const docId = typeof r.doctorId === 'object' ? r.doctorId._id : r.doctorId;
          return docId === id;
        })
      );
    }
  }

  openCreate(): void {
    const today = this.todayIST();
    this.editingId.set(null);
    this.availabilityForm.get('doctorId')?.enable();
    this.availabilityForm.reset({
      doctorId: '',
      status: 'ON_LEAVE',
      session: 'MORNING',
      startDate: today,
      endDate: today,
      startTime: '',
      endTime: '',
      note: ''
    });
    this.modalOpen.set(true);
  }

  openEdit(record: DoctorAvailability): void {
    const docId = typeof record.doctorId === 'object' ? record.doctorId._id : record.doctorId;
    this.editingId.set(record._id);
    this.availabilityForm.patchValue({
      doctorId: docId,
      status: record.status,
      session: record.session || 'MORNING',
      startDate: record.startDate,
      endDate: record.endDate,
      startTime: record.startTime || '',
      endTime: record.endTime || '',
      note: record.note || ''
    });
    this.availabilityForm.get('doctorId')?.disable();
    this.modalOpen.set(true);
  }

  save(): void {
    if (this.availabilityForm.invalid) return;
    const raw = this.availabilityForm.getRawValue();
    if (raw.endDate < raw.startDate) {
      this.toast.error('End date must be on or after start date.');
      return;
    }

    this.saving.set(true);
    const payload: any = {
      doctorId: raw.doctorId,
      status: raw.status,
      startDate: raw.startDate,
      endDate: raw.endDate,
      session: raw.status === 'HALF_DAY' ? raw.session : undefined,
      startTime: raw.status === 'HALF_DAY' ? raw.startTime : '',
      endTime: raw.status === 'HALF_DAY' ? raw.endTime : '',
      note: raw.note || ''
    };

    const req = this.editingId()
      ? this.api.updateAvailability(this.editingId()!, payload)
      : this.api.createAvailability(payload);

    req.subscribe({
      next: () => {
        this.saving.set(false);
        this.modalOpen.set(false);
        this.toast.success(this.editingId() ? 'Availability updated.' : 'Availability override saved.');
        this.loadData();
      },
      error: (err) => {
        this.saving.set(false);
        this.toast.error(err?.error?.message || 'Conflicting date range or invalid availability entry.');
      }
    });
  }

  confirmDelete(record: DoctorAvailability): void {
    this.confirmTarget.set(record);
  }

  executeDelete(): void {
    const target = this.confirmTarget();
    if (!target) return;
    this.deleting.set(true);

    this.api.deleteAvailability(target._id).subscribe({
      next: () => {
        this.deleting.set(false);
        this.confirmTarget.set(null);
        this.toast.success('Override removed. Regular weekly consultation schedule resumed.');
        this.loadData();
      },
      error: (err) => {
        this.deleting.set(false);
        this.toast.error(err?.error?.message || 'Failed to delete override.');
      }
    });
  }

  getDoctorName(doc: DoctorAvailability['doctorId']): string {
    if (doc && typeof doc === 'object' && doc.name) return doc.name;
    const found = this.doctors().find((d) => d._id === doc);
    return found ? found.name : 'Doctor';
  }
}
