import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { PaginationMeta } from '../../models/models';

export type PageToken = number | 'ellipsis';

@Component({
  selector: 'app-pagination',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './pagination.component.html',
  styleUrl: './pagination.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PaginationComponent {
  private metaSignal = signal<PaginationMeta>({
    currentPage: 1,
    limit: 12,
    totalItems: 0,
    totalPages: 0,
    hasNextPage: false,
    hasPreviousPage: false
  });

  @Input({ required: true })
  set pagination(value: PaginationMeta | null | undefined) {
    if (value) {
      this.metaSignal.set(value);
    }
  }

  @Input() itemLabel = 'records';
  @Output() pageChange = new EventEmitter<number>();

  meta = this.metaSignal.asReadonly();

  rangeStart = computed(() => {
    const m = this.meta();
    if (m.totalItems === 0) return 0;
    return (m.currentPage - 1) * m.limit + 1;
  });

  rangeEnd = computed(() => {
    const m = this.meta();
    if (m.totalItems === 0) return 0;
    return Math.min(m.currentPage * m.limit, m.totalItems);
  });

  pages = computed<PageToken[]>(() => {
    const { totalPages, currentPage } = this.meta();
    if (totalPages <= 1) return totalPages === 1 ? [1] : [];

    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }

    const result: PageToken[] = [1];
    const start = Math.max(2, currentPage - 1);
    const end = Math.min(totalPages - 1, currentPage + 1);

    if (start > 2) result.push('ellipsis');
    for (let p = start; p <= end; p++) result.push(p);
    if (end < totalPages - 1) result.push('ellipsis');

    result.push(totalPages);
    return result;
  });

  goToPage(page: number): void {
    const m = this.meta();
    if (page < 1 || page > m.totalPages || page === m.currentPage) return;
    this.pageChange.emit(page);
  }
}
