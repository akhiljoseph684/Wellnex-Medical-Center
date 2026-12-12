import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AvailabilityStatus } from '../../models/models';

@Component({
  selector: 'app-availability-badge',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './availability-badge.component.html',
  styleUrl: './availability-badge.component.scss'
})
export class AvailabilityBadgeComponent {
  @Input() status: AvailabilityStatus = 'AVAILABLE';
  @Input() session?: string;

  get badgeClass(): string {
    switch (this.status) {
      case 'AVAILABLE':
        return 'badge-green';
      case 'ON_LEAVE':
        return 'badge-red';
      case 'HALF_DAY':
        return 'badge-orange';
      default:
        return 'badge-grey';
    }
  }

  get label(): string {
    if (this.status === 'HALF_DAY' && this.session) {
      return `Half Day (${this.session.charAt(0) + this.session.slice(1).toLowerCase()})`;
    }
    return this.status.replace('_', ' ').toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
  }
}
