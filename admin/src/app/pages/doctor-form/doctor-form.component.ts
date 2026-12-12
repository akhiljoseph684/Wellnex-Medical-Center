import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  AbstractControl,
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators
} from '@angular/forms';
import { AdminApiService } from '../../services/admin-api.service';
import { ToastService } from '../../services/toast.service';
import { ImageUploadComponent } from '../../shared/image-upload/image-upload.component';
import { DAYS_OF_WEEK, DayOfWeek, Doctor, ImageRef } from '../../models/models';

export type SchedulePreset =
  | 'EVERY_DAY'
  | 'MON_WED'
  | 'MON_FRI'
  | 'MON_SAT'
  | 'SAT_SUN'
  | 'CUSTOM';

function dayAvailabilityValidator(group: AbstractControl): ValidationErrors | null {
  const isAvailable = group.get('isAvailable')?.value;
  if (!isAvailable) return null;

  const start = group.get('startTime')?.value;
  const end = group.get('endTime')?.value;
  if (!start || !end) {
    return { missingTime: 'Start and end time are required when available.' };
  }
  if (end <= start) {
    return { invalidRange: 'End time must be later than start time.' };
  }
  return null;
}

@Component({
  selector: 'app-doctor-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, ImageUploadComponent],
  templateUrl: './doctor-form.component.html',
  styleUrl: './doctor-form.component.scss'
})
export class DoctorFormComponent implements OnChanges {
  private fb = inject(FormBuilder);
  private api = inject(AdminApiService);
  private toast = inject(ToastService);

  @Input() doctor: Doctor | null = null;
  @Output() saved = new EventEmitter<void>();
  @Output() cancelled = new EventEmitter<void>();

  readonly days = DAYS_OF_WEEK;
  saving = signal<boolean>(false);
  selectedPreset = signal<SchedulePreset>('MON_SAT');
  presetStart = signal<string>('09:00');
  presetEnd = signal<string>('17:00');
  doctorImage = signal<ImageRef>({ url: '', publicId: '' });

  form: FormGroup = this.fb.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    specialization: ['', [Validators.required, Validators.minLength(2)]],
    qualifications: ['', [Validators.required, Validators.minLength(2)]],
    experience: [''],
    registrationNumber: [''],
    whatsappNumber: [''],
    description: [''],
    isPublished: [true],
    consultationSchedule: this.fb.group(
      DAYS_OF_WEEK.reduce((acc, day) => {
        const avail = day !== 'sunday';
        acc[day] = this.fb.group(
          {
            isAvailable: [avail],
            startTime: [avail ? '09:00' : ''],
            endTime: [avail ? '17:00' : '']
          },
          { validators: dayAvailabilityValidator }
        );
        return acc;
      }, {} as Record<DayOfWeek, FormGroup>)
    )
  });

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['doctor']) {
      this.populateForm();
    }
  }

  private populateForm(): void {
    const doc = this.doctor;
    if (!doc) {
      this.form.reset({
        name: '',
        specialization: '',
        qualifications: '',
        experience: '',
        registrationNumber: '',
        whatsappNumber: '',
        description: '',
        isPublished: true
      });
      this.doctorImage.set({ url: '', publicId: '' });
      this.applyPreset('MON_SAT');
      return;
    }

    this.form.patchValue({
      name: doc.name,
      specialization: doc.specialization,
      qualifications: doc.qualifications,
      experience: doc.experience || '',
      registrationNumber: doc.registrationNumber || '',
      whatsappNumber: doc.whatsappNumber || '',
      description: doc.description || '',
      isPublished: doc.isPublished
    });

    this.doctorImage.set(doc.image || { url: '', publicId: '' });

    for (const day of this.days) {
      const grp = this.getDayGroup(day);
      const sched = doc.consultationSchedule?.[day];
      if (sched) {
        grp.patchValue({
          isAvailable: sched.isAvailable,
          startTime: sched.startTime || (sched.isAvailable ? '09:00' : ''),
          endTime: sched.endTime || (sched.isAvailable ? '17:00' : '')
        });
        this.syncDayControls(day, Boolean(sched.isAvailable));
      }
    }
    this.selectedPreset.set('CUSTOM');
  }

  getDayGroup(day: DayOfWeek): FormGroup {
    return this.form.get(`consultationSchedule.${day}`) as FormGroup;
  }

  applyPreset(preset: SchedulePreset): void {
    this.selectedPreset.set(preset);
    if (preset === 'CUSTOM') return;

    const presetDaysMap: Record<Exclude<SchedulePreset, 'CUSTOM'>, DayOfWeek[]> = {
      EVERY_DAY: [...DAYS_OF_WEEK],
      MON_WED: ['monday', 'tuesday', 'wednesday'],
      MON_FRI: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'],
      MON_SAT: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'],
      SAT_SUN: ['saturday', 'sunday']
    };

    const enabledDays = presetDaysMap[preset];
    const start = this.presetStart();
    const end = this.presetEnd();

    for (const day of this.days) {
      const isAvail = enabledDays.includes(day);
      const grp = this.getDayGroup(day);
      grp.patchValue({
        isAvailable: isAvail,
        startTime: isAvail ? start : '',
        endTime: isAvail ? end : ''
      });
      this.syncDayControls(day, isAvail);
    }
  }

  updatePresetTimes(start: string, end: string): void {
    this.presetStart.set(start);
    this.presetEnd.set(end);
    if (this.selectedPreset() !== 'CUSTOM') {
      this.applyPreset(this.selectedPreset());
    }
  }

  onDayToggle(day: DayOfWeek): void {
    this.selectedPreset.set('CUSTOM');
    const grp = this.getDayGroup(day);
    const isAvail = Boolean(grp.get('isAvailable')?.value);
    this.syncDayControls(day, isAvail);
  }

  private syncDayControls(day: DayOfWeek, isAvailable: boolean): void {
    const grp = this.getDayGroup(day);
    const startCtrl = grp.get('startTime');
    const endCtrl = grp.get('endTime');
    if (isAvailable) {
      startCtrl?.enable({ emitEvent: false });
      endCtrl?.enable({ emitEvent: false });
      if (!startCtrl?.value) startCtrl?.setValue(this.presetStart());
      if (!endCtrl?.value) endCtrl?.setValue(this.presetEnd());
    } else {
      startCtrl?.disable({ emitEvent: false });
      endCtrl?.disable({ emitEvent: false });
    }
    grp.updateValueAndValidity();
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.toast.error('Please verify doctor details and ensure end time is after start time on available days.');
      return;
    }

    this.saving.set(true);
    const raw = this.form.getRawValue();
    const payload = {
      ...raw,
      image: this.doctorImage()
    };

    const req = this.doctor
      ? this.api.updateDoctor(this.doctor._id, payload)
      : this.api.createDoctor(payload);

    req.subscribe({
      next: () => {
        this.saving.set(false);
        this.toast.success(this.doctor ? 'Doctor profile updated.' : 'Doctor added successfully.');
        this.saved.emit();
      },
      error: (err) => {
        this.saving.set(false);
        this.toast.error(err?.error?.errors?.[0]?.message || err?.error?.message || 'Failed to save doctor.');
      }
    });
  }
}
