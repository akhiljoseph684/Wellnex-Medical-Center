import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../services/auth.service';
import { ToastService } from '../../services/toast.service';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './profile.component.html',
  styleUrl: './profile.component.scss'
})
export class ProfileComponent implements OnInit {
  auth = inject(AuthService);
  private fb = inject(FormBuilder);
  private toast = inject(ToastService);

  savingProfile = signal<boolean>(false);

  profileForm: FormGroup = this.fb.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    email: [{ value: '', disabled: true }]
  });

  ngOnInit(): void {
    const user = this.auth.currentUser();
    if (user) {
      this.profileForm.patchValue({ name: user.name, email: user.email });
    }
    this.auth.fetchProfile().subscribe({
      next: (res) => {
        if (res.data?.admin) {
          this.profileForm.patchValue({ name: res.data.admin.name, email: res.data.admin.email });
        }
      }
    });
  }

  saveProfile(): void {
    if (this.profileForm.invalid) return;
    this.savingProfile.set(true);
    this.auth.updateProfile(this.profileForm.get('name')?.value).subscribe({
      next: () => {
        this.savingProfile.set(false);
        this.toast.success('Admin profile updated.');
      },
      error: (err) => {
        this.savingProfile.set(false);
        this.toast.error(err?.error?.message || 'Could not update profile.');
      }
    });
  }
}
