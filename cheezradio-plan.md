# CheezRadio — Feature Plan

## Overview

A fixed-bottom banner on HomeScreen that plays background music from `assets/sounds/songs/`. On cold start (app killed + relaunched), plays `dj_intro_1.mp3`, fades it out, then crossfades into the regular playlist. Controls: skip back, play/pause, skip forward, volume slider. Visual: `toast-bg.png` as background with dark gradient overlay.

---

## Song Inventory

```
assets/sounds/songs/
├── dj_intro_1.mp3            ← cold-start intro (once per session)
├── Grilled Cheese Fever.mp3
├── kr_gc.mp3
├── Two Weeks Since Cheese.mp3
└── Two Weeks, No Swing.mp3
```

Playlist (regular tracks): fixed order, looping.

---

## New Files

| File | Purpose |
|------|---------|
| `src/services/RadioService.ts` | Module-level singleton. Owns expo-av Sound instances, playlist state, fade logic, pub/sub emitter |
| `src/hooks/useRadio.ts` | React hook. Calls `RadioService.init()` (idempotent), subscribes to state snapshots |
| `src/components/CheezRadio.tsx` | Bottom banner UI. ImageBackground (toast-bg) + LinearGradient overlay + controls |
| `__tests__/RadioService.test.ts` | Unit tests for service logic |
| `__tests__/CheezRadio.test.tsx` | Component tests |

## Modified Files

| File | Change |
|------|--------|
| `src/screens/HomeScreen.tsx` | Add `<CheezRadio />` below ScrollView inside SafeAreaView; increase scroll paddingBottom to ~140dp |
| `app/_layout.tsx` | Call `Audio.setAudioModeAsync(...)` once on mount (iOS audio session config) |
| `package.json` | Add `expo-av`, `@react-native-community/slider` |
| `app.json` | Add `expo-av` plugin entry |

---

## Architecture

### Data Flow — Cold Start

```
App killed + relaunched
        |
        v
  useRadio() mounts (HomeScreen renders)
        |
        v
  RadioService.init()        <- idempotent: skips if already initialized
        |
        +-- _introPlayed === false?
        |       |
        |       +-- YES -> load dj_intro_1.mp3 at vol=1.0, play
        |       |          onPlaybackStatusUpdate: didJustFinish -> crossfadeToPlaylist()
        |       |
        |       +-- NO  -> load playlist[currentIndex] at vol=1.0, play
        |
        v
  crossfadeToPlaylist()
        +-- fadeOut(introSound, 1500ms)    // vol 1.0 -> 0.0 in 30 steps
        +-- load playlist[0] at vol=0.0, start playing
        +-- unloadAsync(introSound)
        +-- fadeIn(currentSound, 800ms)    // vol 0.0 -> 1.0 in 30 steps
        +-- _introPlayed = true
```

### State Machine

```
              [IDLE]
                | init()
                v
           [INTRO] <------------- play (from INTRO_PAUSED)
            |     |
          pause   | intro ends or skip_fwd
            |     v
   [INTRO_PAUSED] [CROSSFADING]
                       |
                       v
                  [PLAYING] <---- play (from PAUSED)
                  |    |    |
               pause skip_fwd  skip_back
                  |      |        |
              [PAUSED] [LOADING]  +-- pos > 3s: seek to 0 (restart)
                           |      +-- pos <= 3s: prev track (wraps)
                           v
                      [PLAYING]
                           ^
                           | track ends (auto-advance)
                           +----------------------------
```

### Banner Layout

```
+----------------------------------------------------+  <- bottom of SafeAreaView
|  [ImageBackground: toast-bg.png, cover resizeMode] |
|  +------------------------------------------------+ |
|  |  [LinearGradient: rgba(26,20,16,0.88) -> 0.72] | |
|  |                                                | |
|  |  CHEEZ RADIO              |<<   >/||   >>|     | |
|  |  Track Title Here         [-----o-----]  vol   | |
|  |                                                | |
|  +------------------------------------------------+ |
|  [safe area bottom inset via useSafeAreaInsets]      |
+----------------------------------------------------+
```

Banner content height ~88dp + bottom safe area inset (0 on Android, ~34dp iPhone X+).
ScrollView `paddingBottom`: 32dp -> 140dp so gallery content is not hidden behind banner.

---

## Key Implementation Details

### Cold-Start Detection

```typescript
// Module-level — reset when JS process is killed, survive background/foreground
let _introPlayed = false;
let _initialized = false;
```

No AsyncStorage needed. JS module state is the correct primitive here: it resets on
process kill (the desired trigger) and survives app suspend/resume (the desired persistence).

### Static require() — Metro Bundler Requirement

React Native's Metro bundler resolves `require()` at bundle time, not runtime.
Dynamic path construction silently fails or throws.

```typescript
// CORRECT — static paths, registered at bundle time
const PLAYLIST_SOURCES = [
  require('../../assets/sounds/songs/Grilled Cheese Fever.mp3'),
  require('../../assets/sounds/songs/kr_gc.mp3'),
  require('../../assets/sounds/songs/Two Weeks Since Cheese.mp3'),
  require('../../assets/sounds/songs/Two Weeks, No Swing.mp3'),
];
const INTRO_SOURCE = require('../../assets/sounds/songs/dj_intro_1.1.mp3');

// WRONG — Metro cannot resolve at bundle time
const src = require('../../assets/sounds/songs/' + filename); // runtime error
```

### Fade Implementation

Single `fade(from, to)` method handles both fadeOut and fadeIn. 30 steps over configurable
duration. Stores interval ID so it can be cancelled on skip.

```typescript
private async fade(
  sound: Audio.Sound, from: number, to: number, ms = 1500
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
      void sound.setVolumeAsync(vol).catch(() => { clearInterval(id); resolve(); });
      if (step >= STEPS) { clearInterval(id); this._fadeIntervalId = null; resolve(); }
    }, intervalMs);
    this._fadeIntervalId = id;
  });
}
```

### Pub/Sub

```typescript
private _listeners = new Set<() => void>();

subscribe(fn: () => void): () => void {
  this._listeners.add(fn);
  return () => this._listeners.delete(fn);
}
private _notify() { this._listeners.forEach(fn => fn()); }
```

`useRadio` returns the unsubscribe fn from `useEffect` cleanup — no leaks.

### useRadio Hook

```typescript
export function useRadio() {
  const [snap, setSnap] = useState(() => RadioService.getSnapshot());

  useEffect(() => {
    RadioService.init();  // idempotent
    const unsub = RadioService.subscribe(() =>
      setSnap(RadioService.getSnapshot())
    );
    return unsub;
  }, []);

  return {
    ...snap,
    play: RadioService.play,
    pause: RadioService.pause,
    skipNext: RadioService.skipNext,
    skipBack: RadioService.skipBack,
    setVolume: RadioService.setVolume,
  };
}
```

### RadioService Snapshot Type

```typescript
type RadioSnapshot = {
  isPlaying: boolean;
  state: 'idle' | 'intro' | 'intro_paused' | 'crossfading' | 'playing' | 'paused' | 'loading';
  trackTitle: string;
  volume: number;
};
```

### iOS Audio Session (app/_layout.tsx)

Added to root layout alongside existing notification setup (not gated on fonts):

```typescript
import { Audio } from 'expo-av';

useEffect(() => {
  void Audio.setAudioModeAsync({
    playsInSilentModeIOS: false,       // respect silent switch
    staysActiveInBackground: false,    // stop when backgrounded
    interruptionModeIOS: 1,            // DUCK_OTHERS
    shouldDuckAndroid: true,
    interruptionModeAndroid: 1,
  });
}, []);
```

### app.json — expo-av Plugin (CRITICAL)

```json
"plugins": ["expo-av", ...]
```

Without this, the native iOS audio session is not configured and audio may be
completely silent on device (works in simulator, fails on real iPhone). Must add
and run `expo prebuild` / EAS build after changing.

### Volume Slider

```tsx
import Slider from '@react-native-community/slider';

<Slider
  value={volume}
  minimumValue={0}
  maximumValue={1}
  onValueChange={setVolume}
  minimumTrackTintColor={colors.accent}   // gold
  maximumTrackTintColor={colors.border}   // muted
  thumbTintColor={colors.primary}          // amber
  style={styles.volumeSlider}
/>
```

`@react-native-community/slider` confirmed compatible with Expo managed workflow +
expo-dev-client (same pattern as `@react-native-community/datetimepicker` already used).

---

## Test Plan

### `__tests__/RadioService.test.ts`

```typescript
jest.mock('expo-av', () => ({
  Audio: {
    Sound: {
      createAsync: jest.fn().mockResolvedValue({
        sound: {
          playAsync: jest.fn().mockResolvedValue({}),
          pauseAsync: jest.fn().mockResolvedValue({}),
          stopAsync: jest.fn().mockResolvedValue({}),
          unloadAsync: jest.fn().mockResolvedValue({}),
          setVolumeAsync: jest.fn().mockResolvedValue({}),
          getStatusAsync: jest.fn().mockResolvedValue({ isLoaded: true, positionMillis: 0 }),
          setOnPlaybackStatusUpdate: jest.fn(),
        },
      }),
    },
    setAudioModeAsync: jest.fn().mockResolvedValue({}),
  },
}));
```

Use `jest.useFakeTimers()` for fade tests.

| # | Test | What it proves |
|---|------|----------------|
| 1 | init() cold start | loads intro, state = 'intro' |
| 2 | init() warm start (_introPlayed=true) | loads playlist[0], state = 'playing' |
| 3 | init() idempotent | second call is a no-op |
| 4 | skipNext() in PLAYING | index increments, wraps 3->0 |
| 5 | skipNext() in INTRO | cancels fade interval, starts crossfade |
| 6 | skipBack() pos > 3000ms | setPositionAsync(0) called, same track |
| 7 | skipBack() pos <= 3000ms | index decrements, wraps 0->3 |
| 8 | skipBack() in INTRO | no-op (nothing before intro) |
| 9 | setVolume(0.5) | setVolumeAsync(0.5) called on current sound |
| 10 | fade() from 1->0 | setVolumeAsync called with decreasing vals |
| 11 | fade() interrupted by skip | clearInterval called, no further volume calls |
| 12 | crossfadeToPlaylist() | intro unloaded, playlist[0] at vol=1.0, _introPlayed=true |
| 13 | destroy() | interval cleared, both sounds unloaded |
| 14 | subscribe/unsubscribe | listener fires on notify, removed after unsubscribe |

### `__tests__/CheezRadio.test.tsx`

```typescript
jest.mock('../src/hooks/useRadio', () => ({
  useRadio: jest.fn(),
}));
```

| # | Test | What it proves |
|---|------|----------------|
| 1 | renders play icon when paused | isPlaying=false shows play |
| 2 | renders pause icon when playing | isPlaying=true shows pause |
| 3 | tap play calls play() | onPress wired |
| 4 | tap pause calls pause() | onPress wired |
| 5 | tap skip next calls skipNext() | onPress wired |
| 6 | tap skip back calls skipBack() | onPress wired |
| 7 | slider change calls setVolume(val) | onValueChange wired |
| 8 | track title is rendered | trackTitle displayed in Text |
| 9 | skip back disabled in INTRO state | state='intro' -> button is not pressable |

---

## NOT in Scope

| Item | Reason |
|------|--------|
| Background audio | Requires extra permissions + lock screen integration |
| Lock screen / control center (NowPlaying) | Requires react-native-track-player or native module |
| Track progress scrubber | User requested volume slider only |
| Shuffle toggle | Not requested |
| Cross-fade between regular tracks | Only intro-to-first-track crossfade per spec |
| Album art per track | No per-track artwork assets |
| Persist playback position across kills | Counter to the cold-start intro mechanic |

---

## What Already Exists

| Sub-problem | Existing code | Plan reuses? |
|-------------|--------------|--------------|
| LinearGradient for overlay | expo-linear-gradient, used in HomeScreen.tsx | YES |
| useSafeAreaInsets for bottom padding | react-native-safe-area-context installed | YES |
| Dark color tokens | src/constants/theme.ts | YES |
| Native community module pattern | @react-native-community/datetimepicker | YES |
| StyleSheet, ImageBackground, Pressable | React Native core | YES |
| Audio playback infrastructure | Nothing — expo-av not installed | NEW DEP |

---

## Failure Modes

| Codepath | Realistic Failure | Test | Handler | Silent? |
|----------|-------------------|------|---------|---------|
| Sound.createAsync | File missing / decode error | YES | catch -> log, state='paused' | No |
| setVolumeAsync during fade | Sound unloaded mid-fade | YES | catch in interval -> clearInterval | No |
| skipNext at last track | Index overflow | YES | modulo wrap | No (works) |
| skipBack at first track | Index -1 | YES | wrap to last | No (works) |
| setAudioModeAsync failure | iOS audio misconfigured | YES | Sentry breadcrumb, continue | Yes |
| expo-av plugin missing from app.json | iOS device: audio silent | NO | None | YES — **CRITICAL** |
| Slider native crash | Volume control unresponsive | NO | Default vol=0.8 hardcoded | Yes |

## Review Decisions (Eng Review 2026-03-26)

### Architecture
- **A1: Audio lifecycle** → `RadioService.init()` called in `app/_layout.tsx` (not HomeScreen). Survives navigation.
- **A2: Concurrent transitions** → `_isTransitioning` guard. Must be cleared in `finally` block (outside voice catch).
- **A3: expo-av plugin** → `["expo-av", { "microphonePermission": false }]`. NOTE: existing `android.permissions: ["android.permission.RECORD_AUDIO"]` in app.json must be removed or it overrides the plugin — outside voice catch.

### Code Quality
- **CQ1: this binding** → Arrow function class fields on all public methods.
- **CQ2: Re-render throttle** → `_notify()` only on meaningful state changes (isPlaying, state, trackTitle — not position ticks).
- **CQ3: Volume on skip** → `{ shouldPlay: true, volume: this._volume }` passed to every `createAsync`. Default `_volume = 0.8` so warm starts don't blast at 1.0.

### Performance
- **P1: Asset loading** → `require()` is correct (Metro packs as binary assets, not inline). ~20MB total, normal for music app.
- **P2: Preloading** → Preload next track in background after current starts. Unload old `_nextSound` before replacing.

### Outside Voice Fixes (incorporated)
- `_isTransitioning = false` in `finally` block of `crossfadeToPlaylist()`
- `destroy()` called from `app/_layout.tsx` useEffect cleanup: `return () => RadioService.destroy()`
- Remove `android.permission.RECORD_AUDIO` from `app.json` android.permissions (expo-av doesn't need it, radio doesn't use mic)
- expo-av mock in tests must capture the `onPlaybackStatusUpdate` callback to test auto-advance and crossfade trigger paths

## GSTACK REVIEW REPORT

| Review | Trigger | Why | Runs | Status | Findings |
|--------|---------|-----|------|--------|----------|
| CEO Review | `/plan-ceo-review` | Scope & strategy | 0 | — | — |
| Codex Review | `/codex review` | Independent 2nd opinion | 1 | issues_found | 10 issues, 4 critical incorporated |
| Eng Review | `/plan-eng-review` | Architecture & tests (required) | 1 | CLEAR | 7 issues found and resolved |
| Design Review | `/plan-design-review` | UI/UX gaps | 0 | — | — |

**VERDICT:** ENG CLEARED — ready to implement. Run `/plan-design-review` to review banner UI before building.
