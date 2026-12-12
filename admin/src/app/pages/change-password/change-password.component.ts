import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  AbstractControl,
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators
} from '@angular/forms';
import { AuthService } from '../../services/auth.service';
import { ToastService } from '../../services/toast.service';

function passwordMatchValidator(group: AbstractControl): ValidationErrors | null {
  const newPw = group.get('newPassword')?.value;
  const confirmPw = group.get('confirmPassword')?.value;
  if (!newPw || !confirmPw) return null;
  return newPw === confirmPw ? null : { mismatch: true };
}

@Component({
  selector: 'app-change-password',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './change-password.component.html',
  styleUrl: './change-password.component.scss'
})
export class ChangePasswordComponent {
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private toast = inject(ToastService);

  showCurrent = signal<boolean>(false);
  showNew = signal<boolean>(false);
  showConfirm = signal<boolean>(false);
  saving = signal<boolean>(false);

  form: FormGroup = this.fb.group(
    {
      currentPassword: ['', [Validators.required]],
      newPassword: ['', [Validators.required, Validators.minLength(8)]],
      confirmPassword: ['', [Validators.required]]
    },
    { validators: passwordMatchValidator }
  );

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const { currentPassword, newPassword, confirmPassword } = this.form.value;
    if (currentPassword === newPassword) {
      this.toast.error('New password must differ from current password.');
      return;
    }

    this.saving.set(true);
    this.auth.changePassword({ currentPassword, newPassword, confirmPassword }).subscribe({
      next: (res) => {
        this.saving.set(false);
        this.form.reset();
        this.showCurrent.set(false);
        this.showNew.set(false);
        this.showConfirm.set(false);
        this.toast.success(res.message || 'Password updated and other active sessions revoked.');
      },
      error: (err) => {
        this.saving.set(false);
        const msg = err?.error?.errors?.[0]?.message || err?.error?.message || 'Could not update password.';
        this.toast.error(msg);
      }
    });
  }
}
