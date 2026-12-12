import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { App } from './app';
import { InstagramService } from './services/instagram.service';
import { PaginationComponent } from './shared/pagination/pagination.component';
import { ReelCardComponent } from './shared/reel-card/reel-card.component';
import {
  computeBusinessStatus,
  formatDoctorScheduleSummary,
  formatTime12h,
  getOperatingHoursRows,
  isValidGoogleMapsEmbedUrl
} from './utils/schedule.utils';
import { WeeklyOperatingHours } from './models/models';

const sampleHours: WeeklyOperatingHours = {
  monday: { isOpen: true, startTime: '08:00', endTime: '21:00' },
  tuesday: { isOpen: true, startTime: '08:00', endTime: '21:00' },
  wednesday: { isOpen: true, startTime: '08:00', endTime: '21:00' },
  thursday: { isOpen: true, startTime: '08:00', endTime: '21:00' },
  friday: { isOpen: true, startTime: '08:00', endTime: '14:00' },
  saturday: { isOpen: true, startTime: '09:00', endTime: '17:00' },
  sunday: { isOpen: false, startTime: '', endTime: '' }
};

describe('Wellnex Public Client App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App, PaginationComponent, ReelCardComponent],
      providers: [provideRouter([]), provideHttpClient()]
    }).compileComponents();
  });

  it('should create the app shell with header, main, and footer', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(fixture.componentInstance).toBeTruthy();
    expect(el.querySelector('app-header')).toBeTruthy();
    expect(el.querySelector('app-footer')).toBeTruthy();
    expect(el.querySelector('router-outlet')).toBeTruthy();
  });

  it('computes dynamic IST Open/Closed business status accurately (exclusive closing time & Sunday->Monday wrap)', () => {
    // 2026-12-04 is Friday (hours: 08:00 - 14:00 IST)
    const fri7amIST = new Date(Date.UTC(2026, 11, 4, 1, 30, 0));
    expect(computeBusinessStatus(sampleHours, fri7amIST).statusText).toBe('Opens Today at 8:00 AM');

    const fri10amIST = new Date(Date.UTC(2026, 11, 4, 4, 30, 0));
    expect(computeBusinessStatus(sampleHours, fri10amIST).statusText).toBe('Currently Open');

    const fri2pmIST = new Date(Date.UTC(2026, 11, 4, 8, 30, 0));
    expect(computeBusinessStatus(sampleHours, fri2pmIST).statusText).toBe('Currently Closed');

    const fri4pmIST = new Date(Date.UTC(2026, 11, 4, 10, 30, 0));
    const afterClose = computeBusinessStatus(sampleHours, fri4pmIST);
    expect(afterClose.statusText).toBe('Currently Closed');
    expect(afterClose.nextOpenText).toBe('Opens Saturday at 9:00 AM');

    // 2026-12-06 is Sunday (Closed) -> next opening Monday at 8:00 AM
    const sunNoonIST = new Date(Date.UTC(2026, 11, 6, 6, 30, 0));
    const sundayRes = computeBusinessStatus(sampleHours, sunNoonIST);
    expect(sundayRes.statusText).toBe('Closed Today');
    expect(sundayRes.nextOpenText).toBe('Opens Monday at 8:00 AM');
  });

  it('validates Google Maps embed URLs and rejects arbitrary origins', () => {
    expect(isValidGoogleMapsEmbedUrl('https://www.google.com/maps/embed?pb=!1m18')).toBe(true);
    expect(isValidGoogleMapsEmbedUrl('https://untrusted.example.com/embed')).toBe(false);
    expect(isValidGoogleMapsEmbedUrl('')).toBe(false);
  });

  it('defaults Instagram reels to muted and toggles per-reel mute/unmute state', () => {
    const ig = TestBed.inject(InstagramService);
    const fakeReel: any = { _id: 'reel-1', instagramUrl: 'https://www.instagram.com/reel/abc123/' };
    expect(ig.isMuted('reel-1')).toBe(true);
    ig.toggleMute(fakeReel);
    expect(ig.isMuted('reel-1')).toBe(false);
    ig.toggleMute(fakeReel);
    expect(ig.isMuted('reel-1')).toBe(true);
  });

  it('formats 24h times and dynamic weekly doctor schedules cleanly', () => {
    expect(formatTime12h('08:00')).toBe('8:00 AM');
    expect(formatTime12h('13:30')).toBe('1:30 PM');

    const mwf = formatDoctorScheduleSummary({
      monday: { isAvailable: true, startTime: '14:00', endTime: '18:00' },
      tuesday: { isAvailable: false, startTime: '', endTime: '' },
      wednesday: { isAvailable: true, startTime: '14:00', endTime: '18:00' },
      thursday: { isAvailable: false, startTime: '', endTime: '' },
      friday: { isAvailable: true, startTime: '14:00', endTime: '18:00' },
      saturday: { isAvailable: false, startTime: '', endTime: '' },
      sunday: { isAvailable: false, startTime: '', endTime: '' }
    });
    expect(mwf).toContain('Monday, Wednesday, Friday');

    const rows = getOperatingHoursRows(sampleHours);
    expect(rows.length).toBe(7);
    expect(rows[6].hoursText).toBe('Closed');
  });

  it('enforces single active reel playback, syncs actual video.muted, and memoizes embed URLs', () => {
    const ig = TestBed.inject(InstagramService);

    const makeMockVideo = () => {
      const state = { muted: false, defaultMuted: false, paused: true, playCalls: 0, pauseCalls: 0 };
      const el: any = {
        get muted() {
          return state.muted;
        },
        set muted(v: boolean) {
          state.muted = v;
        },
        get defaultMuted() {
          return state.defaultMuted;
        },
        set defaultMuted(v: boolean) {
          state.defaultMuted = v;
        },
        get paused() {
          return state.paused;
        },
        play() {
          state.paused = false;
          state.playCalls++;
          return Promise.resolve();
        },
        pause() {
          state.paused = true;
          state.pauseCalls++;
        }
      };
      return { el: el as HTMLVideoElement, state };
    };

    const v1 = makeMockVideo();
    const v2 = makeMockVideo();

    ig.registerVideo('r1', v1.el);
    ig.registerVideo('r2', v2.el);
    expect(v1.el.muted).toBe(true);
    expect(ig.isMuted('r1')).toBe(true);

    ig.toggleMute({ _id: 'r1', instagramUrl: 'https://instagram.com/reel/a/', isPublished: true }, v1.el);
    expect(v1.el.muted).toBe(false);
    expect(ig.isMuted('r1')).toBe(false);

    // Playing r2 pauses r1 cleanly without touching unrelated audio state
    v1.state.paused = false;
    ig.onElementPlay('r1');
    expect(ig.activePlayingId()).toBe('r1');
    ig.onElementPlay('r2');
    expect(v1.state.pauseCalls).toBeGreaterThan(0);
    expect(v1.state.paused).toBe(true);
    expect(ig.activePlayingId()).toBe('r2');

    // Memoized SafeResourceUrl preserves exact object identity across checks
    const first = ig.getEmbedUrl('https://www.instagram.com/reel/Cxyz123/');
    const second = ig.getEmbedUrl('https://www.instagram.com/reel/Cxyz123/');
    expect(first).toBeTruthy();
    expect(first).toBe(second);
  });

  it('prevents concurrent playback during rapid async play transitions and pauses on section leave', async () => {
    const ig = TestBed.inject(InstagramService);

    let resolveR1Play!: () => void;
    const r1State = { paused: true, muted: true, pauseCalls: 0 };
    const r2State = { paused: true, muted: true, pauseCalls: 0 };

    const r1: any = {
      get paused() {
        return r1State.paused;
      },
      get muted() {
        return r1State.muted;
      },
      set muted(v: boolean) {
        r1State.muted = v;
      },
      defaultMuted: true,
      play: () => {
        r1State.paused = false;
        return new Promise<void>((res) => {
          resolveR1Play = res;
        });
      },
      pause: () => {
        r1State.paused = true;
        r1State.pauseCalls++;
      }
    };

    const r2: any = {
      get paused() {
        return r2State.paused;
      },
      get muted() {
        return r2State.muted;
      },
      set muted(v: boolean) {
        r2State.muted = v;
      },
      defaultMuted: true,
      play: () => {
        r2State.paused = false;
        return Promise.resolve();
      },
      pause: () => {
        r2State.paused = true;
        r2State.pauseCalls++;
      }
    };

    ig.registerVideo('rapid-1', r1);
    ig.registerVideo('rapid-2', r2);

    const p1 = ig.requestPlay('rapid-1');
    const p2 = ig.requestPlay('rapid-2');
    resolveR1Play();
    await Promise.all([p1, p2]);

    // Stale async play event from rapid-1 must also be rejected
    ig.onElementPlay('rapid-1');
    expect(r1State.paused).toBe(true);
    expect(ig.activePlayingId()).toBe('rapid-2');

    // Scrolling away from the reels section pauses the currently active reel
    ig.setSectionInViewport(false);
    expect(r2State.paused).toBe(true);
    expect(ig.activePlayingId()).toBeNull();

    // Unregister cleans up without errors
    ig.unregisterVideo('rapid-1', r1);
    ig.unregisterVideo('rapid-2', r2);
  });

  it('renders visible mute/unmute icon button on ReelCardComponent synced with video.muted', () => {
    const fixture = TestBed.createComponent(ReelCardComponent);
    fixture.componentInstance.reel = {
      _id: 'video-reel-1',
      instagramUrl: 'https://www.instagram.com/reel/Cxyz123/',
      title: 'Health Video',
      videoUrl: { url: 'https://res.cloudinary.com/demo/video/upload/sample.mp4' },
      isPublished: true
    };
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    const videoEl = host.querySelector('video') as HTMLVideoElement;
    const muteBtn = host.querySelector('.mute-btn') as HTMLButtonElement;
    expect(videoEl).toBeTruthy();
    expect(muteBtn).toBeTruthy();
    expect(videoEl.muted).toBe(true);
    expect(host.querySelector('[data-icon="volume-x"]')).toBeTruthy();
    expect(host.querySelector('[data-icon="volume-2"]')).toBeNull();

    muteBtn.click();
    fixture.detectChanges();
    expect(videoEl.muted).toBe(false);
    expect(host.querySelector('[data-icon="volume-2"]')).toBeTruthy();
    expect(host.querySelector('[data-icon="volume-x"]')).toBeNull();

    muteBtn.click();
    fixture.detectChanges();
    expect(videoEl.muted).toBe(true);
    expect(host.querySelector('[data-icon="volume-x"]')).toBeTruthy();
  });

  it('computes pagination range and emits valid page numbers', () => {
    const fixture = TestBed.createComponent(PaginationComponent);
    const comp = fixture.componentInstance;
    comp.pagination = {
      currentPage: 2,
      limit: 12,
      totalItems: 35,
      totalPages: 3,
      hasNextPage: true,
      hasPreviousPage: true
    };
    fixture.detectChanges();

    expect(comp.rangeStart()).toBe(13);
    expect(comp.rangeEnd()).toBe(24);
    expect(comp.pages()).toEqual([1, 2, 3]);

    const emitted: number[] = [];
    comp.pageChange.subscribe((p) => emitted.push(p));
    comp.goToPage(3);
    comp.goToPage(2); // current page no-op
    expect(emitted).toEqual([3]);
  });
});
