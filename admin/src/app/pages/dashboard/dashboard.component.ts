import { Component, OnInit, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { AdminApiService } from '../../services/admin-api.service';
import { ViewportService } from '../../services/viewport.service';
import { AvailabilityBadgeComponent } from '../../shared/availability-badge/availability-badge.component';
import { DashboardStats, DoctorAvailability } from '../../models/models';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterModule, AvailabilityBadgeComponent],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss'
})
export class DashboardComponent implements OnInit {
  private api = inject(AdminApiService);
  viewport = inject(ViewportService);

  stats = signal<DashboardStats | null>(null);
  recentAvailability = signal<DoctorAvailability[]>([]);
  loadingStats = signal<boolean>(true);
  loadingAvailability = signal<boolean>(true);

  ngOnInit(): void {
    this.api.getDashboardStats().subscribe({
      next: (res) => {
        this.stats.set(res.data);
        this.loadingStats.set(false);
      },
      error: () => this.loadingStats.set(false)
    });

    this.api.getAvailabilityRecords().subscribe({
      next: (res) => {
        this.recentAvailability.set((res.data || []).slice(0, 6));
        this.loadingAvailability.set(false);
      },
      error: () => this.loadingAvailability.set(false)
    });
  }

  getDoctorName(doc: DoctorAvailability['doctorId']): string {
    if (doc && typeof doc === 'object') return doc.name;
    return 'Doctor';
  }
}
