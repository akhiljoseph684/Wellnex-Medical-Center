import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { AdminApiService } from '../../services/admin-api.service';
import { ToastService } from '../../services/toast.service';
import { ImageUploadComponent } from '../../shared/image-upload/image-upload.component';
import { ConfirmDialogComponent } from '../../shared/confirm-dialog/confirm-dialog.component';
import { ImageRef, InstagramReel } from '../../models/models';

@Component({
  selector: 'app-reels',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, ImageUploadComponent, ConfirmDialogComponent],
  templateUrl: './reels.component.html',
  styleUrl: './reels.component.scss'
})
export class ReelsComponent implements OnInit {
  private api = inject(AdminApiService);
  private fb = inject(FormBuilder);
  private toast = inject(ToastService);

  reels = signal<InstagramReel[]>([]);
  loading = signal<boolean>(true);
  modalOpen = signal<boolean>(false);
  editingId = signal<string | null>(null);
  saving = signal<boolean>(false);
  thumbImage = signal<ImageRef>({ url: '', publicId: '' });

  confirmTarget = signal<InstagramReel | null>(null);
  deleting = signal<boolean>(false);

  form: FormGroup = this.fb.group({
    instagramUrl: [
      '',
      [Validators.required, Validators.pattern(/https?:\/\/(www\.)?instagram\.com\/(reel|p)\/[A-Za-z0-9_-]+/i)]
    ],
    title: [''],
    caption: [''],
    videoStreamUrl: [''],
    isPublished: [true]
  });

  ngOnInit(): void {
    this.loadReels();
  }

  loadReels(): void {
    this.loading.set(true);
    this.api.getReels().subscribe({
      next: (res) => {
        this.reels.set(res.data || []);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.toast.error(err?.error?.message || 'Failed to load Instagram reels.');
      }
    });
  }

  openCreate(): void {
    this.editingId.set(null);
    this.form.reset({
      instagramUrl: '',
      title: '',
      caption: '',
      videoStreamUrl: '',
      isPublished: true
    });
    this.thumbImage.set({ url: '', publicId: '' });
    this.modalOpen.set(true);
  }

  openEdit(reel: InstagramReel): void {
    this.editingId.set(reel._id);
    this.form.patchValue({
      instagramUrl: reel.instagramUrl,
      title: reel.title || '',
      caption: reel.caption || '',
      videoStreamUrl: reel.videoUrl?.url || '',
      isPublished: reel.isPublished
    });
    this.thumbImage.set({ url: reel.thumbnail || '', publicId: '' });
    this.modalOpen.set(true);
  }

  togglePublish(reel: InstagramReel): void {
    this.api
      .updateReel(reel._id, {
        instagramUrl: reel.instagramUrl,
        title: reel.title,
        caption: reel.caption,
        thumbnail: reel.thumbnail,
        videoUrl: reel.videoUrl,
        isPublished: !reel.isPublished
      })
      .subscribe({
        next: () => {
          this.toast.success(`Reel ${!reel.isPublished ? 'published' : 'unpublished'}.`);
          this.loadReels();
        },
        error: (err) => this.toast.error(err?.error?.message || 'Failed to update status.')
      });
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.saving.set(true);
    const val = this.form.value;
    const payload = {
      instagramUrl: val.instagramUrl,
      title: val.title,
      caption: val.caption,
      isPublished: val.isPublished,
      thumbnail: this.thumbImage().url || '',
      videoUrl: val.videoStreamUrl ? { url: val.videoStreamUrl.trim(), publicId: '' } : { url: '', publicId: '' }
    };

    const req = this.editingId()
      ? this.api.updateReel(this.editingId()!, payload)
      : this.api.createReel(payload);

    req.subscribe({
      next: () => {
        this.saving.set(false);
        this.modalOpen.set(false);
        this.toast.success(this.editingId() ? 'Reel updated.' : 'Reel added.');
        this.loadReels();
      },
      error: (err) => {
        this.saving.set(false);
        this.toast.error(err?.error?.errors?.[0]?.message || err?.error?.message || 'Failed to save reel.');
      }
    });
  }

  executeDelete(): void {
    const target = this.confirmTarget();
    if (!target) return;
    this.deleting.set(true);

    this.api.deleteReel(target._id).subscribe({
      next: () => {
        this.deleting.set(false);
        this.confirmTarget.set(null);
        this.toast.success('Instagram reel removed.');
        this.loadReels();
      },
      error: (err) => {
        this.deleting.set(false);
        this.toast.error(err?.error?.message || 'Failed to delete reel.');
      }
    });
  }
}
