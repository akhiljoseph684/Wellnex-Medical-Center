import { Component, HostListener, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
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
import { DAYS_OF_WEEK, DayOfWeek, ImageRef } from '../../models/models';

export type SettingsTab = 'business' | 'hours' | 'about' | 'social';

function dayHoursValidator(group: AbstractControl): ValidationErrors | null {
  const isOpen = group.get('isOpen')?.value;
  if (!isOpen) return null;

  const start = group.get('startTime')?.value;
  const end = group.get('endTime')?.value;

  if (!start || !end) {
    return { missingTime: 'Opening and closing times are required when open.' };
  }
  if (end <= start) {
    return { invalidRange: 'Closing time must be later than opening time.' };
  }
  return null;
}

@Component({
  selector: 'app-website-settings',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, ImageUploadComponent],
  templateUrl: './website-settings.component.html',
  styleUrl: './website-settings.component.scss'
})
export class WebsiteSettingsComponent implements OnInit {
  private api = inject(AdminApiService);
  private fb = inject(FormBuilder);
  private toast = inject(ToastService);
  private route = inject(ActivatedRoute);

  readonly days = DAYS_OF_WEEK;
  activeTab = signal<SettingsTab>('business');
  loading = signal<boolean>(true);
  savingSection = signal<SettingsTab | null>(null);

  logoImage = signal<ImageRef>({ url: '', publicId: '' });
  heroBannerImage = signal<ImageRef>({ url: '', publicId: '' });
  aboutImages = signal<ImageRef[]>([]);
  mediaDirty = signal<boolean>(false);

  businessForm: FormGroup = this.fb.group({
    businessName: ['', Validators.required],
    tagline: [''],
    phoneNumber: [''],
    whatsappNumber: [''],
    email: ['', [Validators.email]],
    address: [''],
    googleMapsUrl: [''],
    googleMapsEmbedUrl: [''],
    instagramUrl: [''],
    timezone: [{ value: 'Asia/Kolkata', disabled: true }]
  });

  hoursForm: FormGroup = this.fb.group(
    DAYS_OF_WEEK.reduce((acc, day) => {
      acc[day] = this.fb.group(
        {
          isOpen: [true],
          startTime: ['08:00'],
          endTime: [day === 'sunday' ? '13:00' : '21:00']
        },
        { validators: dayHoursValidator }
      );
      return acc;
    }, {} as Record<DayOfWeek, FormGroup>)
  );

  aboutForm: FormGroup = this.fb.group({
    introduction: [''],
    vision: [''],
    mission: [''],
    approach: ['']
  });

  socialForm: FormGroup = this.fb.group({
    facebook: [''],
    instagram: [''],
    youtube: [''],
    linkedin: ['']
  });

  ngOnInit(): void {
    this.route.queryParamMap.subscribe((params) => {
      const tab = params.get('tab') as SettingsTab | null;
      if (tab && ['business', 'hours', 'about', 'social'].includes(tab)) {
        this.activeTab.set(tab);
      }
    });

    this.loadSettings();
  }

  @HostListener('window:beforeunload', ['$event'])
  handleBeforeUnload(event: BeforeUnloadEvent): void {
    if (this.hasUnsavedChanges()) {
      event.preventDefault();
    }
  }

  hasUnsavedChanges(): boolean {
    return (
      this.businessForm.dirty ||
      this.hoursForm.dirty ||
      this.aboutForm.dirty ||
      this.socialForm.dirty ||
      this.mediaDirty()
    );
  }

  setTab(tab: SettingsTab): void {
    this.activeTab.set(tab);
  }

  loadSettings(): void {
    this.loading.set(true);
    this.api.getSettings().subscribe({
      next: (res) => {
        const s = res.data;
        if (s) {
          this.businessForm.patchValue({
            businessName: s.businessName || '',
            tagline: s.tagline || '',
            phoneNumber: s.phoneNumber || '',
            whatsappNumber: s.whatsappNumber || '',
            email: s.email || '',
            address: s.address || '',
            googleMapsUrl: s.googleMapsUrl || '',
            googleMapsEmbedUrl: s.googleMapsEmbedUrl || '',
            instagramUrl: s.instagramUrl || '',
            timezone: s.timezone || 'Asia/Kolkata'
          });
          this.logoImage.set(s.logo || { url: '', publicId: '' });
          this.heroBannerImage.set(s.heroBanner || { url: '', publicId: '' });

          for (const day of this.days) {
            const d = s.operatingHours?.[day];
            const grp = this.hoursForm.get(day) as FormGroup;
            if (d && grp) {
              grp.patchValue({
                isOpen: d.isOpen,
                startTime: d.startTime || '08:00',
                endTime: d.endTime || '21:00'
              });
              this.syncDayControls(day, d.isOpen);
            }
          }

          this.aboutForm.patchValue({
            introduction: s.about?.introduction || '',
            vision: s.about?.vision || '',
            mission: s.about?.mission || '',
            approach: s.about?.approach || ''
          });
          this.aboutImages.set(s.about?.images || []);

          this.socialForm.patchValue({
            facebook: s.socialLinks?.facebook || '',
            instagram: s.socialLinks?.instagram || s.instagramUrl || '',
            youtube: s.socialLinks?.youtube || '',
            linkedin: s.socialLinks?.linkedin || ''
          });

          this.markAllPristine();
        }
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.toast.error(err?.error?.message || 'Failed to load website settings.');
      }
    });
  }

  onDayOpenToggle(day: DayOfWeek): void {
    const grp = this.hoursForm.get(day) as FormGroup;
    const isOpen = grp.get('isOpen')?.value;
    this.syncDayControls(day, Boolean(isOpen));
  }

  private syncDayControls(day: DayOfWeek, isOpen: boolean): void {
    const grp = this.hoursForm.get(day) as FormGroup;
    const startCtrl = grp.get('startTime');
    const endCtrl = grp.get('endTime');
    if (isOpen) {
      startCtrl?.enable({ emitEvent: false });
      endCtrl?.enable({ emitEvent: false });
      if (!startCtrl?.value) startCtrl?.setValue('08:00');
      if (!endCtrl?.value) endCtrl?.setValue('21:00');
    } else {
      startCtrl?.disable({ emitEvent: false });
      endCtrl?.disable({ emitEvent: false });
    }
    grp.updateValueAndValidity();
  }

  onLogoChanged(img: ImageRef): void {
    this.logoImage.set(img);
    this.mediaDirty.set(true);
  }

  onBannerChanged(img: ImageRef): void {
    this.heroBannerImage.set(img);
    this.mediaDirty.set(true);
  }

  onAboutImagesChanged(imgs: ImageRef[]): void {
    this.aboutImages.set(imgs);
    this.mediaDirty.set(true);
  }

  onEmbedInputBlur(): void {
    const raw: string = this.businessForm.get('googleMapsEmbedUrl')?.value || '';
    if (!raw.trim()) return;
    // If admin pastes the full <iframe> embed HTML snippet, extract src="..." cleanly
    const iframeMatch = raw.match(/src=["']([^"']+)["']/i);
    if (iframeMatch && iframeMatch[1]) {
      this.businessForm.patchValue({ googleMapsEmbedUrl: iframeMatch[1].trim() });
    }
  }

  saveBusinessInfo(): void {
    if (this.businessForm.invalid) {
      this.businessForm.markAllAsTouched();
      this.toast.error('Please fix validation errors in Business Information.');
      return;
    }

    this.savingSection.set('business');
    const raw = this.businessForm.getRawValue();
    const payload = {
      ...raw,
      logo: this.logoImage(),
      heroBanner: this.heroBannerImage()
    };

    this.api.updateSettingsSection('business', payload).subscribe({
      next: () => {
        this.savingSection.set(null);
        this.businessForm.markAsPristine();
        this.mediaDirty.set(false);
        this.toast.success('Business information saved successfully.');
      },
      error: (err) => {
        this.savingSection.set(null);
        this.toast.error(err?.error?.errors?.[0]?.message || err?.error?.message || 'Failed to save business info.');
      }
    });
  }

  saveOperatingHours(): void {
    if (this.hoursForm.invalid) {
      this.hoursForm.markAllAsTouched();
      this.toast.error('Verify that every open day has an end time later than start time.');
      return;
    }

    this.savingSection.set('hours');
    const operatingHours = this.hoursForm.getRawValue();

    this.api.updateSettingsSection('hours', { operatingHours }).subscribe({
      next: () => {
        this.savingSection.set(null);
        this.hoursForm.markAsPristine();
        this.toast.success('Weekly operating hours saved (Asia/Kolkata).');
      },
      error: (err) => {
        this.savingSection.set(null);
        this.toast.error(err?.error?.errors?.[0]?.message || err?.error?.message || 'Failed to save operating hours.');
      }
    });
  }

  saveAboutSection(): void {
    this.savingSection.set('about');
    const about = {
      ...this.aboutForm.value,
      images: this.aboutImages()
    };

    this.api.updateSettingsSection('about', { about }).subscribe({
      next: () => {
        this.savingSection.set(null);
        this.aboutForm.markAsPristine();
        this.mediaDirty.set(false);
        this.toast.success('About section updated successfully.');
      },
      error: (err) => {
        this.savingSection.set(null);
        this.toast.error(err?.error?.message || 'Failed to update About content.');
      }
    });
  }

  saveSocialLinks(): void {
    this.savingSection.set('social');
    const socialLinks = this.socialForm.value;

    this.api.updateSettingsSection('social', { socialLinks }).subscribe({
      next: () => {
        this.savingSection.set(null);
        this.socialForm.markAsPristine();
        this.toast.success('Social links updated successfully.');
      },
      error: (err) => {
        this.savingSection.set(null);
        this.toast.error(err?.error?.errors?.[0]?.message || err?.error?.message || 'Failed to update social links.');
      }
    });
  }

  private markAllPristine(): void {
    this.businessForm.markAsPristine();
    this.hoursForm.markAsPristine();
    this.aboutForm.markAsPristine();
    this.socialForm.markAsPristine();
    this.mediaDirty.set(false);
  }
}
