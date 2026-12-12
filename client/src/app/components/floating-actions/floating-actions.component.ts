import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ApiService } from '../../services/api.service';
import { AnalyticsService } from '../../services/analytics.service';
import { BusinessSettings } from '../../models/models';

@Component({
  selector: 'app-floating-actions',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './floating-actions.component.html',
  styleUrl: './floating-actions.component.scss'
})
export class FloatingActionsComponent {
  api = inject(ApiService);
  analytics = inject(AnalyticsService);
  settings = signal<BusinessSettings | null>(null);

  constructor() {
    this.api.getSettings().subscribe((s) => this.settings.set(s));
  }
}
