import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DoctorComputedStatus } from '../../models/models';

@Component({
  selector: 'app-availability-badge',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './availability-badge.component.html',
  styleUrl: './availability-badge.component.scss'
})
export class AvailabilityBadgeComponent {
  @Input() availability?: DoctorComputedStatus;
}
