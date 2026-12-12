import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Input,
  OnDestroy,
  PLATFORM_ID,
  ViewChild,
  computed,
  inject,
  signal
} from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { SafeResourceUrl } from '@angular/platform-browser';
import { InstagramReel } from '../../models/models';
import { InstagramService } from '../../services/instagram.service';
import { optimizeCloudinaryUrl } from '../../utils/schedule.utils';

@Component({
  selector: 'app-reel-card',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './reel-card.component.html',
  styleUrl: './reel-card.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ReelCardComponent implements AfterViewInit, OnDestroy {
  @Input({ required: true }) reel!: InstagramReel;

  instagramService = inject(InstagramService);
  private platformId = inject(PLATFORM_ID);
  private hostEl = inject(ElementRef<HTMLElement>);

  @ViewChild('reelVideo') reelVideoRef?: ElementRef<HTMLVideoElement>;

  isLoadingMedia = signal<boolean>(true);
  hasLoadError = signal<boolean>(false);
  isCurrentlyPlaying = signal<boolean>(false);
  private userPaused = false;
  private observer?: IntersectionObserver;

  isMuted = computed(() => this.instagramService.isMuted(this.reel._id));

  get embedSrc(): SafeResourceUrl | null {
    if (this.reel.videoUrl?.url) return null;
    return this.instagramService.getEmbedUrl(this.reel.instagramUrl);
  }

  get coverImageUrl(): string {
    return optimizeCloudinaryUrl(this.reel.thumbnail, 600);
  }

  ngAfterViewInit(): void {
    if (!isPlatformBrowser(this.platformId)) return;

    const videoEl = this.reelVideoRef?.nativeElement;
    if (videoEl) {
      this.instagramService.registerVideo(this.reel._id, videoEl);
      if (videoEl.readyState >= 2) {
        this.isLoadingMedia.set(false);
      }

      if (typeof IntersectionObserver !== 'undefined') {
        this.observer = new IntersectionObserver(
          (entries) => {
            const entry = entries[0];
            if (!entry) return;

            const inView = entry.isIntersecting && entry.intersectionRatio >= 0.45;
            if (!inView) {
              this.instagramService.pauseFromViewport(this.reel._id);
              return;
            }

            const eligible = !this.userPaused && !this.hasLoadError();
            this.instagramService.reportVisibility(this.reel._id, true, eligible);

            // Start muted single-active auto-preview only if section is visible and no other reel is playing
            if (
              eligible &&
              videoEl.paused &&
              this.instagramService.sectionInViewport() &&
              this.instagramService.activePlayingId() === null
            ) {
              void this.instagramService.requestPlay(this.reel._id);
            }
          },
          { threshold: [0.1, 0.45] }
        );
        this.observer.observe(this.hostEl.nativeElement);
      }
    } else if (!this.embedSrc) {
      this.isLoadingMedia.set(false);
    }
  }

  togglePlayback(): void {
    const videoEl = this.reelVideoRef?.nativeElement;
    if (!videoEl || this.hasLoadError()) return;

    if (videoEl.paused) {
      this.userPaused = false;
      this.instagramService.reportVisibility(this.reel._id, true, true);
      void this.instagramService.requestPlay(this.reel._id);
    } else {
      this.userPaused = true;
      this.instagramService.reportVisibility(this.reel._id, true, false);
      this.instagramService.pauseReel(this.reel._id);
    }
  }

  toggleMute(event: Event): void {
    event.stopPropagation();
    event.preventDefault();
    const videoEl = this.reelVideoRef?.nativeElement;
    this.instagramService.toggleMute(this.reel, videoEl);
  }

  retryVideoLoad(event: Event): void {
    event.stopPropagation();
    const videoEl = this.reelVideoRef?.nativeElement;
    if (!videoEl) return;
    this.hasLoadError.set(false);
    this.isLoadingMedia.set(true);
    this.userPaused = false;
    videoEl.load();
    void this.instagramService.requestPlay(this.reel._id);
  }

  onLoadStart(): void {
    if (!this.hasLoadError()) {
      this.isLoadingMedia.set(true);
    }
  }

  onMediaReady(): void {
    this.isLoadingMedia.set(false);
    this.hasLoadError.set(false);
  }

  onWaiting(): void {
    this.isLoadingMedia.set(true);
  }

  onPlay(): void {
    this.isLoadingMedia.set(false);
    this.instagramService.onElementPlay(this.reel._id);
    this.isCurrentlyPlaying.set(this.instagramService.activePlayingId() === this.reel._id);
  }

  onPause(): void {
    this.isCurrentlyPlaying.set(false);
    this.instagramService.onElementPause(this.reel._id);
  }

  onVolumeChange(): void {
    const videoEl = this.reelVideoRef?.nativeElement;
    if (videoEl) {
      this.instagramService.syncMutedFromElement(this.reel._id, videoEl.muted);
    }
  }

  onVideoError(): void {
    this.isLoadingMedia.set(false);
    this.isCurrentlyPlaying.set(false);
    this.hasLoadError.set(true);
    this.instagramService.onElementPause(this.reel._id);
  }

  onEmbedLoaded(): void {
    this.isLoadingMedia.set(false);
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
    this.instagramService.reportVisibility(this.reel._id, false, false);
    this.instagramService.unregisterVideo(this.reel._id, this.reelVideoRef?.nativeElement);
  }
}
