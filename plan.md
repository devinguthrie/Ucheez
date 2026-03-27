# UCheez — Implementation Plan

## Overview
A React Native + Expo novelty mobile app that reminds users every 2 weeks that they haven't had a grilled cheese. Local-only, no backend.

**Platform:** React Native + Expo (Managed Workflow), EAS Build for App Store + Google Play.

---

## Confirmed Architecture Decisions

1. **"Notification day" detection:** Use a persisted `pendingCelebration` boolean in AsyncStorage. The flag is set `true` by the notification received handler when the notification fires. It is cleared after the celebration animation plays. This correctly handles the case where the user takes a photo after the notification day.

2. **Photo storage:** Binary files stored in `expo-file-system` document sandbox. Gallery metadata (`[{uri, thumbnailUri, takenAt}]`) stored as a JSON array in AsyncStorage under `ucheez_gallery`. Two copies saved per photo: full-res (for gallery) and 512×512 thumbnail (for notification image, to stay under iOS 10MB attachment limit — use `expo-image-manipulator`).

3. **Notification clock reset:** When user saves a photo, `scheduleNextNotification(takenAt + 14 days)` is called, resetting the clock. If no photo is taken, the notification fires at the originally scheduled time and self-reschedules for another 14 days.

4. **Permission denial UX:** If notifications are denied, the "Next Notification" area shows "Enable notifications in Settings" with a tap-to-open-settings link instead of a date. Permissions are requested at the moment of first use (not on cold launch).

5. **Notification sound:** Single `.wav` file works on both platforms. iOS: listed in `app.json` under `ios.sounds`. Android: referenced in `AndroidNotificationChannel` via `setNotificationChannelAsync`. Requires a config plugin for Expo Managed Workflow.

6. **Foreground notifications:** `Notifications.setNotificationHandler` configured at app root to show banner when app is foregrounded.

---

## Module Structure

```
src/
  services/
    NotificationService.ts   ← schedule(date, galleryPhotos?), reschedule, buildContent(galleryPhotos?), isPermitted
    PhotoStore.ts            ← save (full + thumbnail), load (filterDeadUris on cold launch only — session flag, not AsyncStorage; subsequent loads return cached parse), delete, filterDeadUris
    PermissionService.ts     ← requestOrOpenSettings (camera, library, notifs)
  components/
    CelebrationOverlay.tsx   ← Lottie animation + clears pendingCelebration flag
    InspirationScroll.tsx    ← horizontal FlatList of inspiration cards
    GalleryGrid.tsx          ← grid FlatList; virtualisation config: initialNumToRender={6}, maxToRenderPerBatch={6}, windowSize={5}, removeClippedSubviews={true}
    TimePickerModal.tsx      ← date/time editor with past-date validation
  screens/
    HomeScreen.tsx           ← composes all components; uses usePendingCelebration() hook for overlay state
  assets/
    inspiration.json         ← pre-loaded inspiration data [{title, imageRef, url}]
    notif_messages.json      ← notification copy when user HAS gallery photos [{title, subtitle}]
    notif_messages_fallback.json ← notification copy when gallery is EMPTY [{title, subtitle}]
    sounds/notif.wav
    lottie/dancing_cheese.json   ← (IN PROGRESS — blocking dependency)
    images/inspiration/          ← bundled inspiration images
  constants/
    theme.ts                 ← colors, fonts, spacing (orange/white/brown palette)
  utils/
    url.ts                   ← isSafeUrl(url): boolean — scheme must be https:// only; used at every Linking.openURL callsite
  hooks/
    usePendingCelebration.ts ← encapsulates mount + AppState listener; returns showCelebration: boolean
```

---

## Data Schemas

### AsyncStorage keys
| Key | Type | Description |
|---|---|---|
| `ucheez_gallery` | `JSON string` | `Array<{uri: string, thumbnailUri: string, takenAt: string}>` |
| `ucheez_next_notif` | `ISO string` | Next scheduled notification trigger datetime |
| `ucheez_pending_celebration` | `'true' \| 'false'` | Whether notification has fired awaiting user photo |
| `ucheez_notif_id` | `string` | Identifier of the currently scheduled notification (for targeted cancel) |
| `ucheez_schema_version` | `string` | Schema version for future migration support |

### inspiration.json schema
```json
[
  {
    "id": "1",
    "title": "Classic Grilled Cheese",
    "imageRef": "classic_gc",
    "url": "https://..."
  }
]
```

### notif_messages.json / notif_messages_fallback.json schema
```json
[
  {
    "title": "Gouda McToast misses you.",
    "subtitle": "It's been 2 weeks. You know what to do."
  }
]
```

---

## Screen Layout — HomeScreen

```
┌──────────────────────────────────────┐
│  Section 1: Header                   │
│  ┌──────────┐  Next Notification:    │
│  │Take Photo│  [Mar 27, 2026 9:00am] │  ← tap date to open TimePickerModal
│  └──────────┘                        │
├──────────────────────────────────────┤
│  Section 2: Inspiration              │
│  ← [Card][Card][Card][Card] →        │  ← horizontal FlatList
│     title    title    title          │  ← tap card → Linking.openURL (https only)
├──────────────────────────────────────┤
│  Section 3: Gallery                  │
│  [Import Photos]                     │
│  ┌────┐┌────┐┌────┐                  │
│  │img ││img ││img │   ← grid         │
│  │date││date││date│                  │
│  └────┘└────┘└────┘                  │
└──────────────────────────────────────┘

Overlay (conditional, z-index top):
  CelebrationOverlay — Lottie confetti (grilled cheese confetti bursts)
                      + dancing grilled cheese character
                      Shown when pendingCelebration === true AND user saves a photo
```

---

## Key Flows

### Flow 1: Save Photo (camera or import — same path after acquisition)
```
acquire URI (camera or library)
  → result.canceled? → no-op
  → copyToSandbox() → FAIL → toast + cleanup
  → generateThumbnail(uri, 512×512) → expo-image-manipulator
      → FAIL → delete copied full-res file, toast "Couldn't process photo, please try again", abort
  → AsyncStorage.getItem('ucheez_gallery')
      → FAIL → toast, abort
  → if uri already exists in gallery → toast "Photo already in gallery", abort
  → append {uri, thumbnailUri, takenAt: now}
  → AsyncStorage.setItem('ucheez_gallery', updated)
      → FAIL → delete copied files, toast
  → update gallery state (re-render)
  → scheduleNextNotification(takenAt + 14 days, galleryPhotos)  ← pass already-loaded gallery; avoids redundant loadGallery() call inside buildNotificationContent
      → scheduleNotificationAsync(newDate) first
          → FAIL → toast, done (old notification still live)
      → cancelNotificationAsync(ucheez_notif_id)
          → FAIL → Sentry.addBreadcrumb({ category: 'notification', message: 'cancel old notif failed — possible duplicate', level: 'warning' })
      → AsyncStorage.multiSet([['ucheez_notif_id', newId], ['ucheez_next_notif', newDate.toISOString()]])
  → check pendingCelebration
      → true → show CelebrationOverlay, clear flag
      → false → nothing
```

### Flow 2: Notification fires → Celebration
```
OS fires notification
  → Expo received handler (registered at APP ROOT, not HomeScreen)
  → AsyncStorage.setItem('ucheez_pending_celebration', 'true')
      → FAIL → Sentry.addBreadcrumb({ category: 'notification', message: 'pendingCelebration write failed', level: 'warning' }), skip
  → scheduleNextNotification(now + 14 days)  ← self-reschedule; keeps cadence alive even if user never opens app
      → use schedule-new-then-cancel-old pattern (Issue 1B)
      → on success: AsyncStorage.multiSet([['ucheez_notif_id', newId], ['ucheez_next_notif', newDate.toISOString()]])
      → cancel fail → Sentry.addBreadcrumb({ category: 'notification', message: 'cancel old notif failed — possible duplicate', level: 'warning' })
      → FAIL (schedule) → Sentry.addBreadcrumb({ category: 'notification', message: 'self-reschedule failed — cadence lost', level: 'warning' }), skip

User opens app (foreground / background / killed state tap)
  → AppState change handler OR HomeScreen mount
  → wait 300ms (cold-launch guard: gives received handler time to write flag)
  → read pendingCelebration
      → false → normal render
      → true → render CelebrationOverlay
                  → user saves a photo → clear flag + reschedule
  → read ucheez_next_notif
      → if date is in the future → skip recovery check entirely
      → if date is in the past AND getScheduledNotificationsAsync() is empty
          → silently reschedule for now + 14 days (missed notification recovery)
```

### Flow 3: loadGallery (called on HomeScreen mount)
```
PhotoStore.loadGallery():
  → if session cache is populated → return cache (skip AsyncStorage + file stat)
  → AsyncStorage.getItem('ucheez_gallery')
      → FAIL → return []
      → null → return []
  → parse JSON → Array<{uri, thumbnailUri, takenAt}>
  → (cold launch only) for each entry: FileSystem.getInfoAsync(uri)
      → exists: false → mark dead
  → remove dead entries from array
  → if any removed:
      → AsyncStorage.setItem('ucheez_gallery', pruned)
          → FAIL → Sentry.addBreadcrumb({ category: 'storage', message: 'dead URI write-back failed — stale metadata persists', level: 'warning' })
  → populate session cache; return live entries
```

### Flow 4: Reschedule notification
```
User taps date in header
  → TimePickerModal opens (shows current nextNotifDate)
  → User selects new date
  → Validate: date must be in the future
      → past → show "Please pick a future date." — no scheduling call
  → scheduleNotificationAsync(newDate)
      → FAIL → revert displayed date, toast (old notification still live — no window with zero notifications)
  → cancelNotificationAsync(ucheez_notif_id)  ← cancel OLD id only after new is confirmed
      → FAIL → Sentry.addBreadcrumb({ category: 'notification', message: 'cancel old notif failed — possible duplicate', level: 'warning' })
  → AsyncStorage.multiSet([['ucheez_next_notif', newDate.toISOString()], ['ucheez_notif_id', newId]])
  → dismiss modal
```

---

## Notification Content Selection

```
buildNotificationContent():   ← called INSIDE scheduleNextNotification(), not separately
                                 Content is baked at schedule time (Expo constraint — no dynamic fire-time content)
                                 Accepts optional galleryPhotos param; falls back to await PhotoStore.loadGallery() if not provided (e.g. self-reschedule from received handler)
  galleryPhotos = await PhotoStore.loadGallery()  ← single API; includes dead URI filtering

  if galleryPhotos.length > 0:
    copy = random item from notif_messages.json
    selectedThumb = random item from galleryPhotos (use thumbnailUri)
    copy selectedThumb → FileSystem.documentDirectory + 'ucheez_notif_thumb.jpg'
      → FAIL → Sentry.addBreadcrumb({ category: 'notification', message: 'thumb copy failed — using fallback image', level: 'warning' })
               fall through to bundled inspiration image
      (stable path so deletion of the source photo doesn't break the notification image)
    image = 'ucheez_notif_thumb.jpg'
  else:
    copy = random item from notif_messages_fallback.json
    image = random bundled inspiration image

  return { title, subtitle, imageUri }
```

---

## Celebration Trigger Logic

The `pendingCelebration` flag lifecycle:
```
SET true:   notification received handler fires (app root listener)
CHECKED:    on HomeScreen mount + AppState change to 'active'
CLEARED:    after CelebrationOverlay is dismissed (animation complete or user taps photo button)
```

**Critical:** Handler MUST be registered in the root component (`_layout.tsx` or `App.tsx`), not inside `HomeScreen`. If registered on a screen, it won't fire when the app is backgrounded.

---

## Empty States

| Screen area | Condition | Empty state |
|---|---|---|
| Gallery | No photos | Illustration + "Take your first cheesy pic!" |
| Notification date | Permission denied | "Enable notifications in Settings" (tappable) |
| Inspiration | JSON loads empty | Hide section (should not happen — bundled asset) |

---

## Color & Styling (theme.ts)

Grilled cheese palette:
- **Primary / CTA:** `#E8860A` (golden orange — toasted bread)
- **Background:** `#FFF8ED` (warm cream — melted cheese)
- **Surface / cards:** `#FFFFFF`
- **Text primary:** `#3B2008` (dark brown — crust)
- **Text secondary:** `#8B5E2A` (medium brown)
- **Accent / success:** `#F5C842` (bright yellow — cheese melt)

Font recommendation: A warm, slightly rounded sans-serif. `Nunito` or `Poppins` via `expo-google-fonts`.

Gallery cards: polaroid style — white card, slight stable rotation (±2° per item, derived from card index e.g. `(index % 5) * 0.8 - 2` — NOT Math.random(), which re-randomizes on every re-render), date below image in a warm sans-serif.

---

## App Icon & Assets

- **App icon:** 1024×1024 PNG. Concept: a cheerful grilled cheese sandwich character (the same one that dances in the Lottie) on a warm orange background. Must have a solid background (no transparency) for iOS.
- **Adaptive icon (Android):** Foreground layer: cheese character. Background: `#E8860A`.
- **Splash screen:** Warm cream background (`#FFF8ED`), centered cheese character, no text.

---

## Blocking Dependencies (must exist before coding the features that use them)

| Asset | Used by | Status |
|---|---|---|
| `lottie/dancing_cheese.json` | `CelebrationOverlay` | IN PROGRESS |
| `sounds/notif.wav` | Notification sound | Not started |
| App icon (1024×1024) | EAS Build / App Store | Not started |
| Adaptive icon Android | EAS Build / Play Store | Not started |
| `images/inspiration/*.jpg` | `InspirationScroll` | Not started |
| `inspiration.json` | `InspirationScroll` | Not started |
| `notif_messages.json` | `NotificationService` | Not started |
| `notif_messages_fallback.json` | `NotificationService` | Not started |

---

## P1 TODOs (blocking for core features)

### TODO 1 — Notification sound config plugin
- **What:** Configure `.wav` for both iOS (`ios.sounds` in app.json) and Android (`setNotificationChannelAsync` with correct sound reference) in Expo Managed Workflow
- **Why:** Without this, custom sound silently falls back to default on one or both platforms
- **Effort:** M | **Priority:** P1

### TODO 2 — Photo thumbnail generation
- **What:** Use `expo-image-manipulator` to generate a 512×512 JPEG at save time; store `thumbnailUri` alongside `uri`
- **Why:** Full-res photos exceed iOS notification attachment size limit (10MB); notification image silently fails to display
- **Effort:** S | **Priority:** P1

---

## P2 TODOs (not v1 blocking)

### TODO 3 — AsyncStorage schema versioning
- **What:** Add `ucheez_schema_version` key; check and migrate on cold launch
- **Why:** First breaking schema change will corrupt existing user data without a migration path
- **Effort:** S | **Priority:** P2

### TODO 4 — Photo deletion from gallery
- **What:** Long-press gallery item → delete (remove file + AsyncStorage entry)
- **Why:** Gallery grows unboundedly; users expect to be able to delete photos
- **Effort:** S | **Priority:** P2

### TODO 5 — Storage space warning
- **What:** Check `FileSystem.getFreeDiskStorageAsync()` before saving; warn if < 100MB
- **Why:** Silent failure on storage full is a confusing UX; user doesn't know why photo didn't save
- **Effort:** S | **Priority:** P2

---

## Test Coverage Requirements

| Codepath | Test type | Required cases |
|---|---|---|
| `isSafeUrl()` | Unit | https → true, http → false, javascript: → false, file:// → false, data: → false, empty string → false, HTTPS uppercase → implementer must document case behaviour |
| `savePhotoToGallery()` | Unit | happy path, file copy fail, thumbnail generation fail, AsyncStorage fail, duplicate URI |
| `buildNotificationContent()` | Unit | has photos, no photos (fallback), both JSONs empty, thumbnail copy fails → fallback image |
| `loadGallery()` + dead URI filter | Unit | happy path, AsyncStorage throws, all URIs dead |
| `scheduleNotification()` | Unit | happy path, permission denied, past date input, cancel old notif fails → Sentry breadcrumb |
| `TimePickerModal` validation | Unit | valid future date, past date, exactly-now boundary |
| `CelebrationOverlay` trigger | Integration | flag=true shows overlay, flag=false does not, flag cleared after |
| `usePendingCelebration()` hook | Integration | AppState change triggers re-check, 300ms delay respected (fake timers), flag cleared after overlay dismissed |
| Missed notification recovery | Integration | past date + no scheduled notifs → reschedule called; future date → no reschedule; getScheduledNotificationsAsync fails → no reschedule |
| `NotificationReceivedHandler` | Integration | sets flag correctly, AsyncStorage fail is silent |
| `InspirationScroll` link tap | Integration | valid URL opens browser, unsafe URL shows toast, canOpenURL false |
| Gallery empty state | Component | renders illustration |
| Permission flows (×3) | Integration | granted, denied → settings redirect |
| Full launch + photo + celebration | E2E | cold start → notification → photo → overlay → clear |

---

## Security Requirements

- **URL validation:** All `Linking.openURL` calls must validate scheme is `https://` only. Reject `file://`, `javascript:`, `data:`, and any other scheme.
- **Permission timing:** Request camera permission only when user taps "Take Picture". Request photo library only when user taps "Import". Request notification permission on first meaningful home screen view with a pre-prompt explanation modal.
- **File paths:** Always resolve through `FileSystem.documentDirectory` — never use user-supplied or externally-sourced file paths directly.

---

## Deployment Checklist (before EAS Build)

- [ ] `NSCameraUsageDescription` set in `app.json`
- [ ] `NSPhotoLibraryUsageDescription` set in `app.json`
- [ ] `NSUserNotificationsUsageDescription` set in `app.json`
- [ ] Notification sound `.wav` configured for iOS and Android
- [ ] App icon 1024×1024 PNG (no transparency)
- [ ] Android adaptive icon configured
- [ ] All bundled assets present in `assets/`
- [ ] Sentry (`@sentry/react-native`) configured with DSN
- [ ] Lottie asset tested on real device (not simulator)
- [ ] Notification tested on real device (not simulator)
- [ ] All P1 TODOs resolved

---

## What Already Exists

| Sub-problem | Existing solution | Plan reuses it? |
|---|---|---|
| Scheduling biweekly notifications | `expo-notifications` `scheduleNotificationAsync` | Yes — wrapper only |
| Persisting gallery metadata | `@react-native-async-storage/async-storage` | Yes — wrapper only |
| Photo capture / import | `expo-image-picker` | Yes — wrapper only |
| Thumbnail generation | `expo-image-manipulator` | Yes — wrapper only |
| File sandbox management | `expo-file-system` | Yes — wrapper only |
| Lottie animation playback | `lottie-react-native` | Yes — `CelebrationOverlay` wraps it |
| App foreground detection | React Native `AppState` | Yes — inside `usePendingCelebration` hook |
| External URL opening | `Linking.openURL` | Yes — wrapped behind `isSafeUrl()` guard |

No parallel infrastructure was built. Every sub-problem delegates to an existing Expo/RN API.

---

## NOT in Scope (added during review)

| Feature | Rationale |
|---|---|
| Streak tracking | Deferred — clean follow-up, one extra AsyncStorage field |
| Shareable cards | Deferred — requires `react-native-view-shot` |
| Home screen widget | Deferred — requires config plugin, significant work |
| Cloud sync / backup | Out of scope — local-only is an explicit v1 decision |
| Social / partner features | Out of scope for a personal novelty app |
| User-configurable reminder interval | Out of scope — 2 weeks is the product |
| Multi-select photo import | Deferred — single import is sufficient for v1 |
| `ucheez_last_filter_date` key | Deferred — once-per-session dead URI filter is sufficient for v1 |

---

## Failure Modes

| Codepath | Realistic failure | Test covers it? | Error handling? | User impact |
|---|---|---|---|---|
| `generateThumbnail` in Flow 1 | `expo-image-manipulator` OOMs on large RAW import | Yes (added in Test Gap 1) | Yes — delete full-res, toast | Clear error |
| `buildNotificationContent` thumb copy | Sandbox full at copy time | Yes (added in Test Gap 2) | Yes — Sentry breadcrumb, fallback image | Silent (no image in notification) |
| `cancelNotificationAsync` after reschedule | OS notification quota exceeded | Yes (added in Test Gap 3) | Yes — Sentry breadcrumb | Two notifications fire (nuisance, not silent) |
| `pendingCelebration` write in received handler | AsyncStorage locked by concurrent write | Yes (existing test) | Yes — Sentry breadcrumb | Silent — celebration never shows |
| Self-reschedule in received handler | Permission revoked while app backgrounded | Yes (via scheduleNotification test) | Yes — Sentry breadcrumb | Silent — cadence lost; user recovers via date picker |
| `filterDeadUris` write-back | Storage full | No test | Yes — Sentry breadcrumb | Silent — stale metadata until next cold launch |
| Missed notification recovery | `getScheduledNotificationsAsync` throws | Yes (added in Test Gap 5) | No reschedule called | Silent — cadence not recovered; acceptable |
| `ucheez_next_notif` in past at launch | Notification dropped by OS (DND, low memory kill) | Yes (missed recovery integration test) | Yes — auto-reschedule | Transparent to user |

**CRITICAL GAPS remaining: 0** — all previously identified critical gaps were resolved in Test Review.

---

## Completion Summary

| Section | Result |
|---|---|
| Step 0: Scope Challenge | User chose: **BIG CHANGE** |
| Architecture Review | 8 issues found and resolved |
| Code Quality Review | 6 issues found and resolved |
| Test Review | Diagram produced; 5 gaps identified and resolved (2 critical) |
| Performance Review | 4 issues found and resolved |
| NOT in scope | Written |
| What already exists | Written |
| Failure modes | 8 codepaths documented; 0 critical gaps remaining |
| Unresolved decisions | None — all questions answered |
