import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../services/api.service';
import { MetaService } from '../../services/meta.service';
import { BusinessSettings } from '../../models/models';
import { optimizeCloudinaryUrl } from '../../utils/schedule.utils';

@Component({
  selector: 'app-about',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './about.component.html',
  styleUrl: './about.component.scss'
})
export class AboutComponent implements OnInit {
  private api = inject(ApiService);
  private meta = inject(MetaService);

  settings = signal<BusinessSettings | null>(null);

  ngOnInit(): void {
    this.meta.updateTags({
      title: 'About Us',
      description: 'Learn about Wellnex Medical Center vision, mission, clinical approach, and patient care facilities.',
      canonicalUrl: 'https://www.wellnexmedicalcenter.in/about'
    });

    this.api.getSettings().subscribe((s) => this.settings.set(s));
  }

  getOptimizedImage(url: string): string {
    return optimizeCloudinaryUrl(url, 800);
  }
}
