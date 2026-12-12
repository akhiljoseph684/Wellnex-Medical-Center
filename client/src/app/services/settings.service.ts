import { Injectable, inject, signal } from '@angular/core';
import { ApiService } from './api.service';
import { BusinessSettings } from '../models/models';

@Injectable({
  providedIn: 'root'
})
export class SettingsService {
  private api = inject(ApiService);
  settings = signal<BusinessSettings | null>(null);
  private loaded = false;

  loadOnce(): void {
    if (this.loaded) return;
    this.loaded = true;
    this.api.getSettings().subscribe((s) => this.settings.set(s));
  }
}
