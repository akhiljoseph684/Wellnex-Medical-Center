import { Injectable, inject } from '@angular/core';
import { Title, Meta } from '@angular/platform-browser';
import { DOCUMENT } from '@angular/common';
import { environment } from '../../environments/environment';

export interface PageMetadata {
  title: string;
  description: string;
  canonicalUrl?: string;
  image?: string;
  type?: string;
  schema?: any;
}

@Injectable({
  providedIn: 'root'
})
export class MetaService {
  private titleService = inject(Title);
  private metaService = inject(Meta);
  private document = inject(DOCUMENT);

  private siteName = 'Wellnex Medical Center';

  updateTags(tags: PageMetadata): void {
    const fullTitle = `${tags.title} | ${this.siteName}`;
    this.titleService.setTitle(fullTitle);

    // Meta Description
    this.metaService.updateTag({ name: 'description', content: tags.description });

    // Open Graph
    this.metaService.updateTag({ property: 'og:title', content: fullTitle });
    this.metaService.updateTag({ property: 'og:description', content: tags.description });
    this.metaService.updateTag({ property: 'og:site_name', content: this.siteName });
    this.metaService.updateTag({ property: 'og:type', content: tags.type || 'website' });

    const canonical = tags.canonicalUrl || environment.publicUrl;
    this.metaService.updateTag({ property: 'og:url', content: canonical });

    if (tags.image) {
      this.metaService.updateTag({ property: 'og:image', content: tags.image });
    }

    // Twitter Card
    this.metaService.updateTag({ name: 'twitter:card', content: 'summary_large_image' });
    this.metaService.updateTag({ name: 'twitter:title', content: fullTitle });
    this.metaService.updateTag({ name: 'twitter:description', content: tags.description });
    if (tags.image) {
      this.metaService.updateTag({ name: 'twitter:image', content: tags.image });
    }

    // Canonical link tag
    this.updateCanonicalUrl(canonical);

    // Schema.org Structured Data
    if (tags.schema) {
      this.setStructuredData(tags.schema);
    }
  }

  private updateCanonicalUrl(url: string): void {
    let link: HTMLLinkElement | null = this.document.querySelector('link[rel="canonical"]');
    if (!link) {
      link = this.document.createElement('link');
      link.setAttribute('rel', 'canonical');
      this.document.head.appendChild(link);
    }
    link.setAttribute('href', url);
  }

  setStructuredData(schema: any): void {
    const scriptId = 'wellnex-schema-jsonld';
    let script = this.document.getElementById(scriptId) as HTMLScriptElement;

    if (!script) {
      script = this.document.createElement('script');
      script.id = scriptId;
      script.type = 'application/ld+json';
      this.document.head.appendChild(script);
    }

    script.textContent = JSON.stringify(schema);
  }
}
