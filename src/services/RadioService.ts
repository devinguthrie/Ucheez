/**
 * RadioService — module-level singleton for CheezRadio playback.
 *
 * State machine:
 *   idle → intro (cold start) or playing (warm start)
 *   intro → crossfading → playing
 *   playing ↔ paused
 *   playing → loading → playing (skip)
 *
 * Cold-start detection: module-level _introPlayed resets on process kill,
 * survives background/foreground. No AsyncStorage needed.
 *
 * Data flow — Cold Start:
 *   init() → load intro at vol=1, play
 *   intro ends → fadeOut(800ms) → load playlist[0] at vol=0 → unload intro
 *             → fadeIn(800ms) → state=playing, _introPlayed=true
 *
 * Audio flow diagram:
 *   _currentSound: active playback Sound instance
 *   _nextSound:    preloaded next track (shouldPlay: false)
 *   _introSound:   dj_intro_1.mp3 Sound instance (during intro only)
 */
import { Audio } from 'expo-av';

// ── Static asset requires — Metro bundles at build time, not runtime ──────
const INTRO_SOURCE: number = require('../../assets/sounds/songs/dj_intro_1.1.mp3');
const PLAYLIST_SOURCES: number[] = [
  require('../../assets/sounds/songs/Grilled_Cheese_Fever.mp3'),
  require('../../assets/sounds/songs/kr_gc.mp3'),
  require('../../assets/sounds/songs/Two_Weeks_Since_Cheese.mp3'),
  require('../../assets/sounds/songs/Two_Weeks_No_Swing.mp3'),
];
const PLAYLIST_TITLES = [
  'Grilled Cheese Fever',
  '그릴드 치즈, 플리즈',
  'Two Weeks Since Cheese',
  'Two Weeks, No Swing',
];

// ── Module-level state — resets on process kill ───────────────────────────
let _introPlayed = false;
let _initialized = false;

// ── Types ─────────────────────────────────────────────────────────────────
export type RadioState =
  | 'idle'
  | 'intro'
  | 'intro_paused'
  | 'crossfading'
  | 'playing'
  | 'paused'
  | 'loading';

export type RadioSnapshot = {
  isPlaying: boolean;
  state: RadioState;
  trackTitle: string;
  volume: number;
};

// ── Service class ─────────────────────────────────────────────────────────
class RadioServiceClass {
  private _state: RadioState = 'idle';
  private _currentSound: Audio.Sound | null = null;
  private _nextSound: Audio.Sound | null = null;
  private _nextSoundIndex: number | null = null;
  private _introSound: Audio.Sound | null = null;
  private _trackIndex = 0;
  private _volume = 0.8;
  private _fadeIntervalId: ReturnType<typeof setInterval> | null = null;
  private _isTransitioning = false;
  private _listeners = new Set<() => void>();

  // ── Public API (arrow functions for stable this binding) ──────────────

  init = async (): Promise<void> => {
    if (_initialized) return;
    _initialized = true;

    if (!_introPlayed) {
      await this._loadIntro();
    } else {
      await this._loadTrack(this._trackIndex);
    }
  };

  play = async (): Promise<void> => {
    if (this._state === 'intro_paused' && this._introSound) {
      await this._introSound.playAsync().catch(() => null);
      this._setState('intro');
    } else if (this._state === 'paused' && this._currentSound) {
      await this._currentSound.playAsync().catch(() => null);
      this._setState('playing');
    }
  };

  pause = async (): Promise<void> => {
    if (this._state === 'intro' && this._introSound) {
      await this._introSound.pauseAsync().catch(() => null);
      this._setState('intro_paused');
    } else if (this._state === 'playing' && this._currentSound) {
      await this._currentSound.pauseAsync().catch(() => null);
      this._setState('paused');
    }
  };

  skipNext = async (): Promise<void> => {
    if (this._state === 'intro' || this._state === 'intro_paused') {
      // Skip intro → start crossfade immediately
      if (this._fadeIntervalId) {
        clearInterval(this._fadeIntervalId);
        this._fadeIntervalId = null;
      }
      await this._crossfadeToPlaylist();
      return;
    }
    if (this._state !== 'playing' && this._state !== 'paused') return;
    this._trackIndex = (this._trackIndex + 1) % PLAYLIST_SOURCES.length;
    await this._loadTrack(this._trackIndex);
  };

  skipBack = async (): Promise<void> => {
    if (this._state === 'intro' || this._state === 'intro_paused') return;
    if (this._state !== 'playing' && this._state !== 'paused') return;

    // If > 3s in, restart current track; else go to previous
    const pos = await this._getPositionMs();
    if (pos > 3000) {
      await this._currentSound?.setPositionAsync(0).catch(() => null);
    } else {
      this._trackIndex =
        (this._trackIndex - 1 + PLAYLIST_SOURCES.length) % PLAYLIST_SOURCES.length;
      await this._loadTrack(this._trackIndex);
    }
  };

  setVolume = async (vol: number): Promise<void> => {
    this._volume = Math.min(1, Math.max(0, vol));
    const sound =
      this._state === 'intro' || this._state === 'intro_paused'
        ? this._introSound
        : this._currentSound;
    await sound?.setVolumeAsync(this._volume).catch(() => null);
    this._notify();
  };

  destroy = async (): Promise<void> => {
    if (this._fadeIntervalId) {
      clearInterval(this._fadeIntervalId);
      this._fadeIntervalId = null;
    }
    await this._introSound?.unloadAsync().catch(() => null);
    await this._currentSound?.unloadAsync().catch(() => null);
    await this._nextSound?.unloadAsync().catch(() => null);
    this._introSound = null;
    this._currentSound = null;
    this._nextSound = null;
    this._nextSoundIndex = null;
    _initialized = false;
    this._setState('idle');
  };

  /**
   * Call when app returns to the foreground.
   * Re-applies the audio mode and reloads any sounds the OS may have
   * released while the app was backgrounded.
   */
  handleForeground = async (): Promise<void> => {
    // Re-apply audio session config (Android clears it on background in some cases)
    await Audio.setAudioModeAsync({
      playsInSilentModeIOS: false,
      staysActiveInBackground: false,
      interruptionModeIOS: 1,
      shouldDuckAndroid: true,
      interruptionModeAndroid: 1,
    }).catch(() => null);

    if (this._state === 'playing' || this._state === 'paused') {
      const status = await this._currentSound?.getStatusAsync().catch(() => null);
      if (!status?.isLoaded) {
        // Sound was released by OS — reload the current track
        this._currentSound = null;
        await this._loadTrack(this._trackIndex);
      } else if (this._state === 'playing') {
        await this._currentSound?.playAsync().catch(() => null);
      }
    } else if (this._state === 'intro' || this._state === 'intro_paused') {
      const status = await this._introSound?.getStatusAsync().catch(() => null);
      if (!status?.isLoaded) {
        // Intro was released; skip straight to playlist
        this._introSound = null;
        _introPlayed = true;
        await this._loadTrack(0);
      } else if (this._state === 'intro') {
        await this._introSound?.playAsync().catch(() => null);
      }
    }
  };

  subscribe = (fn: () => void): (() => void) => {
    this._listeners.add(fn);
    return () => this._listeners.delete(fn);
  };

  getSnapshot = (): RadioSnapshot => ({
    isPlaying: this._state === 'playing' || this._state === 'intro',
    state: this._state,
    trackTitle:
      this._state === 'intro' || this._state === 'intro_paused' || this._state === 'crossfading'
        ? 'DJ Intro'
        : PLAYLIST_TITLES[this._trackIndex] ?? '',
    volume: this._volume,
  });

  // ── Private helpers ────────────────────────────────────────────────────

  private _setState(s: RadioState) {
    if (this._state === s) return;
    this._state = s;
    this._notify();
  }

  private _notify() {
    this._listeners.forEach((fn) => fn());
  }

  private async _loadIntro(): Promise<void> {
    try {
      const { sound } = await Audio.Sound.createAsync(INTRO_SOURCE, {
        shouldPlay: true,
        volume: this._volume,
      });
      this._introSound = sound;
      this._setState('intro');
      sound.setOnPlaybackStatusUpdate((status) => {
        if (!status.isLoaded) return;
        if (status.didJustFinish) {
          void this._crossfadeToPlaylist();
        }
      });
      // Preload first playlist track in background
      void this._preloadNext(0);
    } catch (e) {
      console.warn('[RadioService] loadIntro failed', e);
      this._setState('paused');
    }
  }

  private async _loadTrack(index: number): Promise<void> {
    this._setState('loading');
    try {
      // Stop and unload old sound FIRST to release audio focus cleanly
      const old = this._currentSound;
      this._currentSound = null;
      if (old) {
        await old.stopAsync().catch(() => null);
        await old.unloadAsync().catch(() => null);
      }

      // Use preloaded next track if it matches the requested index
      let sound: Audio.Sound;
      if (this._nextSound && this._nextSoundIndex === index) {
        sound = this._nextSound;
        this._nextSound = null;
        this._nextSoundIndex = null;
        await sound.setVolumeAsync(this._volume).catch(() => null);
        await sound.playAsync().catch(() => null);
      } else {
        // Discard any stale preload before creating a fresh sound
        if (this._nextSound) {
          void this._nextSound.unloadAsync().catch(() => null);
          this._nextSound = null;
          this._nextSoundIndex = null;
        }
        const result = await Audio.Sound.createAsync(PLAYLIST_SOURCES[index], {
          shouldPlay: true,
          volume: this._volume,
        });
        sound = result.sound;
      }

      this._currentSound = sound;
      this._setState('playing');
      sound.setOnPlaybackStatusUpdate((status) => {
        if (!status.isLoaded) return;
        if (status.didJustFinish) {
          const next = (index + 1) % PLAYLIST_SOURCES.length;
          this._trackIndex = next;
          void this._loadTrack(next);
        }
      });

      void this._preloadNext((index + 1) % PLAYLIST_SOURCES.length);
    } catch (e) {
      console.warn('[RadioService] loadTrack failed', e);
      this._setState('paused');
    }
  }

  private async _preloadNext(index: number): Promise<void> {
    try {
      await this._nextSound?.unloadAsync().catch(() => null);
      const { sound } = await Audio.Sound.createAsync(PLAYLIST_SOURCES[index], {
        shouldPlay: false,
        volume: this._volume,
      });
      this._nextSound = sound;
      this._nextSoundIndex = index;
    } catch {
      this._nextSound = null;
      this._nextSoundIndex = null;
    }
  }

  private async _crossfadeToPlaylist(): Promise<void> {
    if (this._isTransitioning) return;
    this._isTransitioning = true;
    this._setState('crossfading');
    try {
      const intro = this._introSound;
      if (intro) {
        await this._fade(intro, this._volume, 0, 800);
        await intro.unloadAsync().catch(() => null);
        this._introSound = null;
      }

      // Load playlist[0] at vol=0, start playing, then fade in
      this._trackIndex = 0;
      const { sound } = await Audio.Sound.createAsync(PLAYLIST_SOURCES[0], {
        shouldPlay: true,
        volume: 0,
      });
      this._currentSound = sound;
      await this._fade(sound, 0, this._volume, 800);

      _introPlayed = true;
      this._setState('playing');

      sound.setOnPlaybackStatusUpdate((status) => {
        if (!status.isLoaded) return;
        if (status.didJustFinish) {
          const next = 1 % PLAYLIST_SOURCES.length;
          this._trackIndex = next;
          void this._loadTrack(next);
        }
      });
      void this._preloadNext(1 % PLAYLIST_SOURCES.length);
    } catch (e) {
      console.warn('[RadioService] crossfade failed', e);
      this._setState('paused');
    } finally {
      this._isTransitioning = false;
    }
  }

  private async _fade(
    sound: Audio.Sound,
    from: number,
    to: number,
    ms = 1500
  ): Promise<void> {
    if (this._fadeIntervalId) {
      clearInterval(this._fadeIntervalId);
      this._fadeIntervalId = null;
    }
    const STEPS = 30;
    const stepSize = (to - from) / STEPS;
    const intervalMs = ms / STEPS;
    return new Promise((resolve) => {
      let step = 0;
      const id = setInterval(() => {
        step++;
        const vol = Math.min(1, Math.max(0, from + stepSize * step));
        void sound.setVolumeAsync(vol).catch(() => {
          clearInterval(id);
          resolve();
        });
        if (step >= STEPS) {
          clearInterval(id);
          this._fadeIntervalId = null;
          resolve();
        }
      }, intervalMs);
      this._fadeIntervalId = id;
    });
  }

  private async _getPositionMs(): Promise<number> {
    try {
      const status = await this._currentSound?.getStatusAsync();
      if (status?.isLoaded) return status.positionMillis;
    } catch {
      // ignore
    }
    return 0;
  }
}

export const RadioService = new RadioServiceClass();
