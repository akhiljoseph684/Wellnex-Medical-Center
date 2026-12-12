import { Component, EventEmitter, Input, OnInit, Output, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { firstValueFrom } from 'rxjs';
import { AdminApiService } from '../../services/admin-api.service';
import { ToastService } from '../../services/toast.service';
import { ImageRef } from '../../models/models';

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

@Component({
  selector: 'app-image-upload',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './image-upload.component.html',
  styleUrl: './image-upload.component.scss'
})
export class ImageUploadComponent implements OnInit {
  private api = inject(AdminApiService);
  private toast = inject(ToastService);

  @Input() label = 'Upload Image';
  @Input() folder = 'wellnex';
  @Input() multiple = false;
  @Input() value: ImageRef | null = null;
  @Input() values: ImageRef[] = [];

  @Output() valueChange = new EventEmitter<ImageRef>();
  @Output() valuesChange = new EventEmitter<ImageRef[]>();

  cloudinaryConfigured = signal<boolean | null>(null);
  configError = signal<string | null>(null);
  validationError = signal<string | null>(null);
  pendingPreviewUrl = signal<string | null>(null);
  pendingFile = signal<File | null>(null);
  uploading = signal<boolean>(false);

  ngOnInit(): void {
    this.api.getUploadStatus().subscribe({
      next: (res) => {
        const configured = Boolean(res.data?.configured);
        this.cloudinaryConfigured.set(configured);
        if (!configured) {
          this.configError.set(
            'Cloudinary upload credentials are not configured on the server. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in server .env to enable uploads.'
          );
        }
      },
      error: () => {
        this.cloudinaryConfigured.set(false);
        this.configError.set('Unable to verify Cloudinary configuration from server.');
      }
    });
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const files = input.files;
    if (!files || files.length === 0) return;

    this.validationError.set(null);

    if (this.multiple) {
      const validFiles: File[] = [];
      for (let i = 0; i < files.length; i++) {
        const err = this.validateFile(files[i]);
        if (err) {
          this.validationError.set(err);
          input.value = '';
          return;
        }
        validFiles.push(files[i]);
      }
      this.uploadMultipleFiles(validFiles);
      input.value = '';
      return;
    }

    const file = files[0];
    const err = this.validateFile(file);
    if (err) {
      this.validationError.set(err);
      input.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      this.pendingPreviewUrl.set(reader.result as string);
      this.pendingFile.set(file);
    };
    reader.readAsDataURL(file);
    input.value = '';
  }

  private validateFile(file: File): string | null {
    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      return `Unsupported file type "${file.type || 'unknown'}". Allowed formats: JPG, JPEG, PNG, WebP.`;
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      const mb = (file.size / (1024 * 1024)).toFixed(2);
      return `File size (${mb} MB) exceeds the 5 MB limit.`;
    }
    return null;
  }

  async uploadPendingSingle(): Promise<void> {
    const file = this.pendingFile();
    if (!file) return;

    this.uploading.set(true);
    this.validationError.set(null);

    try {
      const sigRes = await firstValueFrom(this.api.getUploadSignature(this.folder));
      const cloudRes = await firstValueFrom(this.api.uploadToCloudinary(file, sigRes.data));
      const uploaded: ImageRef = {
        url: cloudRes.secure_url,
        publicId: cloudRes.public_id
      };

      // Clean up replaced Cloudinary asset if applicable
      if (this.value?.publicId) {
        this.api.deleteCloudinaryAsset(this.value.publicId).subscribe({ error: () => {} });
      }

      this.value = uploaded;
      this.valueChange.emit(uploaded);
      this.cancelPending();
      this.toast.success('Image uploaded to Cloudinary.');
    } catch (err: any) {
      const msg =
        err?.error?.message ||
        err?.message ||
        'Image upload failed. Verify Cloudinary credentials.';
      this.validationError.set(msg);
      this.toast.error(msg);
    } finally {
      this.uploading.set(false);
    }
  }

  private async uploadMultipleFiles(files: File[]): Promise<void> {
    this.uploading.set(true);
    this.validationError.set(null);

    try {
      const sigRes = await firstValueFrom(this.api.getUploadSignature(this.folder));
      const nextList = [...(this.values || [])];

      for (const file of files) {
        const cloudRes = await firstValueFrom(this.api.uploadToCloudinary(file, sigRes.data));
        nextList.push({ url: cloudRes.secure_url, publicId: cloudRes.public_id });
      }

      this.values = nextList;
      this.valuesChange.emit(nextList);
      this.toast.success(`Uploaded ${files.length} image(s) to Cloudinary.`);
    } catch (err: any) {
      const msg =
        err?.error?.message ||
        err?.message ||
        'One or more uploads failed. Verify Cloudinary credentials.';
      this.validationError.set(msg);
      this.toast.error(msg);
    } finally {
      this.uploading.set(false);
    }
  }

  cancelPending(): void {
    this.pendingPreviewUrl.set(null);
    this.pendingFile.set(null);
  }

  removeSingle(): void {
    if (this.value?.publicId) {
      this.api.deleteCloudinaryAsset(this.value.publicId).subscribe({ error: () => {} });
    }
    const empty: ImageRef = { url: '', publicId: '' };
    this.value = empty;
    this.valueChange.emit(empty);
  }

  removeAt(index: number): void {
    const target = this.values[index];
    if (target?.publicId) {
      this.api.deleteCloudinaryAsset(target.publicId).subscribe({ error: () => {} });
    }
    const updated = this.values.filter((_, i) => i !== index);
    this.values = updated;
    this.valuesChange.emit(updated);
  }

  moveImage(index: number, delta: -1 | 1): void {
    const target = index + delta;
    if (target < 0 || target >= this.values.length) return;
    const copy = [...this.values];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    this.values = copy;
    this.valuesChange.emit(copy);
  }

  getResponsiveUrl(url: string): string {
    if (!url) return '';
    if (url.includes('res.cloudinary.com') && url.includes('/upload/')) {
      return url.replace('/upload/', '/upload/f_auto,q_auto,w_600/');
    }
    return url;
  }
}
