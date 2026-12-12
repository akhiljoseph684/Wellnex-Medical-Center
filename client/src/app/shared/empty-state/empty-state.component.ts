import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-empty-state',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './empty-state.component.html',
  styleUrl: './empty-state.component.scss'
})
export class EmptyStateComponent {
  @Input() title = 'No Information Found';
  @Input() description = 'Please check back soon or contact our medical center helpdesk.';
  @Input() actionLabel = '';
  @Output() action = new EventEmitter<void>();
}
