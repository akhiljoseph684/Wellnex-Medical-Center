import { Injectable, OnDestroy, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { Observable } from 'rxjs';
import { shareReplay, tap } from 'rxjs/operators';
import { ApiService } from './api.service';
import { InstagramReel } from '../models/models';

@Injectable({
  providedIn: 'root'
})
export class InstagramService implements OnDestroy {
  private api = inject(ApiService);
  private sanitizer = inject(DomSanitizer);
  private platformId = inject(PLATFORM_ID);

  reels = signal<InstagramReel[]>([]);
  loading = signal<boolean>(false);

  // Track which reel is currently playing (single active playback guarantee)
  activePlayingId = signal<string | null>(null);
  sectionInViewport = signal<boolean>(true);

  // Store per-reel muted state (all reels default to true / muted)
  private mutedMap = signal<Record<string, boolean>>({});

  private videoElements = new Map<string, HTMLVideoElement>();
  private embedUrlCache = new Map<string, SafeResourceUrl | null>();
  private cancelledPlayIds = new Set<string>();
  private visibleAutoplayCandidates = new Set<string>();
  private playGeneration = 0;
  private inFlight$?: Observable<InstagramReel[]>;
  private loaded = false;
  private visibilityListener?: () => void;

  constructor() {
    if (isPlatformBrowser(this.platformId) && typeof document !== 'undefined') {
      this.visibilityListener = () => {
        if (document.visibilityState === 'hidden') {
          this.pauseAll();
        }
      };
      document.addEventListener('visibilitychange', this.visibilityListener);
    }
  }

  /**
   * Loads published reels once without periodic polling or duplicate concurrent requests.
   */
  loadOnce(): void {
    if (this.loaded || this.inFlight$) return;
    this.loading.set(this.reels().length === 0);

    this.inFlight$ = this.api.getInstagramReels().pipe(
      tap((list) => {
        this.loaded = true;
        this.applyReelsIfChanged(list);
        this.loading.set(false);
        this.inFlight$ = undefined;
      }),
      shareReplay(1)
    );

    this.inFlight$.subscribe({
      error: () => {
        this.loading.set(false);
        this.inFlight$ = undefined;
      }
    });
  }

  /**
   * Explicit lightweight refresh triggered by user action or admin change.
   * Preserves array reference and active playback if reel data has not changed.
   */
  refreshReels(): void {
    this.api.getInstagramReels().subscribe((list) => {
      this.loaded = true;
      this.applyReelsIfChanged(list);
    });
  }

  private applyReelsIfChanged(next: InstagramReel[]): void {
    const current = this.reels();
    if (this.areReelsEqual(current, next)) return;
    this.reels.set(next);
  }

  private areReelsEqual(a: InstagramReel[], b: InstagramReel[]): boolean {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      const prev = a[i];
      const next = b[i];
      if (
        prev._id !== next._id ||
        prev.instagramUrl !== next.instagramUrl ||
        prev.title !== next.title ||
        prev.caption !== next.caption ||
        prev.thumbnail !== next.thumbnail ||
        (prev.videoUrl?.url || '') !== (next.videoUrl?.url || '') ||
        prev.isPublished !== next.isPublished
      ) {
        return false;
      }
    }
    return true;
  }

  registerVideo(reelId: string, videoEl: HTMLVideoElement): void {
    videoEl.defaultMuted = true;
    videoEl.muted = true;
    this.videoElements.set(reelId, videoEl);
    this.setMutedState(reelId, true);
  }

  unregisterVideo(reelId: string, videoEl?: HTMLVideoElement): void {
    const existing = this.videoElements.get(reelId);
    if (videoEl && existing && existing !== videoEl) return;
    if (existing && !existing.paused) {
      existing.pause();
    }
    this.videoElements.delete(reelId);
    this.cancelledPlayIds.delete(reelId);
    this.visibleAutoplayCandidates.delete(reelId);
    if (this.activePlayingId() === reelId) {
      this.activePlayingId.set(null);
    }
  }

  setSectionInViewport(inViewport: boolean): void {
    this.sectionInViewport.set(inViewport);
    if (!inViewport) {
      this.pauseAll();
      return;
    }

    if (this.activePlayingId() === null) {
      this.maybeAutoplayNextVisible();
    }
  }

  reportVisibility(reelId: string, isVisible: boolean, canAutoplay: boolean): void {
    if (isVisible && canAutoplay) {
      this.visibleAutoplayCandidates.add(reelId);
    } else {
      this.visibleAutoplayCandidates.delete(reelId);
    }
  }

  pauseFromViewport(reelId: string): void {
    this.visibleAutoplayCandidates.delete(reelId);
    const wasActive = this.activePlayingId() === reelId;
    this.pauseReel(reelId);
    if (wasActive && this.sectionInViewport() && this.activePlayingId() === null) {
      this.maybeAutoplayNextVisible();
    }
  }

  private maybeAutoplayNextVisible(): void {
    if (!this.sectionInViewport() || this.activePlayingId() !== null) return;
    for (const candidateId of this.visibleAutoplayCandidates) {
      const el = this.videoElements.get(candidateId);
      if (el && el.paused) {
        void this.requestPlay(candidateId);
        break;
      }
    }
  }

  async requestPlay(reelId: string): Promise<void> {
    const target = this.videoElements.get(reelId);
    if (!target) return;

    const token = ++this.playGeneration;
    this.cancelledPlayIds.delete(reelId);
    this.pauseAllExcept(reelId);
    this.activePlayingId.set(reelId);

    try {
      await target.play();
      // Abort if another reel took ownership or scrolling paused playback while play() resolved
      if (this.playGeneration !== token || this.activePlayingId() !== reelId) {
        target.pause();
      }
    } catch {
      // Browser blocked unmuted autoplay: fall back cleanly to muted playback or paused state
      if (!target.muted) {
        target.muted = true;
        this.setMutedState(reelId, true);
        try {
          if (this.playGeneration !== token || this.activePlayingId() !== reelId) {
            target.pause();
            return;
          }
          await target.play();
          if (this.playGeneration !== token || this.activePlayingId() !== reelId) {
            target.pause();
          }
          return;
        } catch {
          // Ignore further autoplay restriction and keep paused state
        }
      }
      if (this.activePlayingId() === reelId && target.paused) {
        this.activePlayingId.set(null);
      }
    }
  }

  pauseReel(reelId: string): void {
    if (this.activePlayingId() === reelId) {
      this.playGeneration++;
      this.cancelledPlayIds.add(reelId);
      this.activePlayingId.set(null);
    }
    const el = this.videoElements.get(reelId);
    if (el) {
      el.pause();
    }
  }

  pauseAll(): void {
    this.playGeneration++;
    this.pauseAllExcept(null);
    this.activePlayingId.set(null);
  }

  private pauseAllExcept(activeId: string | null): void {
    for (const [id, el] of this.videoElements.entries()) {
      if (id !== activeId) {
        if (!el.paused || this.activePlayingId() === id) {
          this.cancelledPlayIds.add(id);
        }
        el.pause();
      }
    }
  }

  onElementPlay(reelId: string): void {
    if (this.cancelledPlayIds.has(reelId) && this.activePlayingId() !== reelId) {
      this.cancelledPlayIds.delete(reelId);
      this.videoElements.get(reelId)?.pause();
      return;
    }
    this.cancelledPlayIds.delete(reelId);
    this.pauseAllExcept(reelId);
    this.activePlayingId.set(reelId);
  }

  onElementPause(reelId: string): void {
    if (this.activePlayingId() === reelId) {
      this.activePlayingId.set(null);
    }
  }

  isPlaying(reelId: string): boolean {
    return this.activePlayingId() === reelId;
  }

  isMuted(reelId: string): boolean {
    return this.mutedMap()[reelId] ?? true;
  }

  syncMutedFromElement(reelId: string, actualMuted: boolean): void {
    this.setMutedState(reelId, actualMuted);
  }

  toggleMute(reel: InstagramReel, videoEl?: HTMLVideoElement | null): void {
    const el = videoEl || this.videoElements.get(reel._id);

    if (el) {
      const nextMuted = !el.muted;
      el.muted = nextMuted;
      this.setMutedState(reel._id, el.muted);

      if (!el.muted && el.paused) {
        void this.requestPlay(reel._id);
      }
      return;
    }

    const currentlyMuted = this.isMuted(reel._id);
    this.setMutedState(reel._id, !currentlyMuted);
  }

  private setMutedState(reelId: string, muted: boolean): void {
    this.mutedMap.update((map) => {
      if (map[reelId] === muted) return map;
      return { ...map, [reelId]: muted };
    });
  }

  /**
   * Returns a cached SafeResourceUrl instance per Instagram URL so Angular CD never
   * creates a fresh object reference and reloads cross-origin iframes unnecessarily.
   */
  getEmbedUrl(instagramUrl: string): SafeResourceUrl | null {
    if (this.embedUrlCache.has(instagramUrl)) {
      return this.embedUrlCache.get(instagramUrl) ?? null;
    }

    const match = instagramUrl.match(/instagram\.com\/(reel|p)\/([A-Za-z0-9_-]+)/i);
    if (!match) {
      this.embedUrlCache.set(instagramUrl, null);
      return null;
    }

    const shortcode = match[2];
    if (shortcode.startsWith('example_')) {
      this.embedUrlCache.set(instagramUrl, null);
      return null;
    }

    const embedUrl = `https://www.instagram.com/${match[1].toLowerCase()}/${shortcode}/embed/`;
    const safeUrl = this.sanitizer.bypassSecurityTrustResourceUrl(embedUrl);
    this.embedUrlCache.set(instagramUrl, safeUrl);
    return safeUrl;
  }

  ngOnDestroy(): void {
    this.pauseAll();
    if (this.visibilityListener && typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.visibilityListener);
    }
  }
}
