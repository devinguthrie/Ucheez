# UCheez 🧀

A React Native app that reminds you to make a grilled cheese every two weeks. Log your creations, browse inspiration, and vibe to Cheez Radio while you cook.

---

## What it does

- **Biweekly reminders** — Schedules a local notification every 14 days. The notification content is baked at schedule time: a witty message + a thumbnail of your last grilled cheese (if you have one).
- **Photo log** — Shoot or import photos of each grilled cheese you make. Photos are stored in the app sandbox with auto-generated thumbnails.
- **Days counter** — The home screen hero tells you exactly how many days it's been since your last one.
- **Inspiration feed** — A curated horizontal scroll of grilled cheese recipes and ideas.
- **Cheez Radio** — A fixed bottom media player with a DJ intro, a 4-track playlist of original cheese-themed songs, crossfade between tracks, and a volume popover.
- **Share** — Long-press any photo in your log to share it.

---

## Tech stack

| Layer | Choice |
|---|---|
| Framework | React Native 0.83 + Expo SDK 55 |
| Routing | expo-router (file-based) |
| Language | TypeScript |
| Audio | expo-av |
| Notifications | expo-notifications (local, scheduled) |
| Storage | AsyncStorage + expo-file-system |
| Error tracking | Sentry |
| Testing | Jest + React Native Testing Library |

---

## Project structure

```
app/                  # expo-router entry points
  _layout.tsx         # Root layout: audio init, notification channel, Sentry
  index.tsx           # Renders HomeScreen

src/
  components/
    CheezRadio.tsx    # Fixed bottom media player banner
    CelebrationOverlay.tsx  # Lottie confetti overlay shown on photo save
    GalleryGrid.tsx   # Masonry-style photo grid
    InspirationScroll.tsx   # Horizontal inspiration card feed
    TimePickerModal.tsx     # Reminder date/time picker
  screens/
    HomeScreen.tsx    # Main screen
  services/
    NotificationService.ts  # Schedule/cancel biweekly notifications
    PermissionService.ts    # Camera, library, notification permission helpers
    PhotoStore.ts     # Gallery CRUD + session cache
    RadioService.ts   # Singleton audio state machine for Cheez Radio
  hooks/
    useRadio.ts       # Subscriber hook for RadioService
    usePendingCelebration.ts  # Reads/clears the post-notification celebration flag
  assets/
    inspiration.json  # Curated inspiration feed data
    notif_messages.json       # Notification copy for users with photos
    notif_messages_fallback.json  # Notification copy for new users
    sounds/songs/     # Cheez Radio tracks + DJ intro
    lottie/           # Celebration animation

__tests__/            # Jest unit + integration tests
```

---

## Getting started

### Prerequisites

- Node.js 18+
- [Expo CLI](https://docs.expo.dev/more/expo-cli/)
- Android Studio (for Android) or Xcode (for iOS)
- A physical device or emulator

### Install

```bash
npm install
```

### Run

```bash
# Android
npx expo run:android

# iOS
npx expo run:ios
```

> **Note:** This is a bare React Native build (not Expo Go). `expo run:*` is required because the app uses native modules (`expo-av`, `expo-notifications`, `expo-image-picker`).

### Test

```bash
npm test
```

---

## How notifications work

Notifications are entirely local — no server involved.

1. On first launch, a notification is scheduled 14 days out.
2. When a photo is saved, the reminder resets to 14 days from that photo's timestamp.
3. The notification content is built at schedule time: a random message from `notif_messages.json` + a thumbnail of a randomly chosen gallery photo (if any exist).
4. On Android, a dedicated high-importance channel (`ucheez-reminders-v2`) plays the custom `notif.wav` sound. The channel is created on every app launch so it's always present.
5. When the notification fires with the app open (foreground), the sound is played explicitly via expo-av since Android doesn't fire channel sounds for foreground delivery.

---

## Cheez Radio

The radio is a module-level singleton (`RadioService`) with a small state machine:

```
idle → intro → crossfading → playing ↔ paused
                                ↓
                            loading (skip)
```

Cold start plays a DJ intro track, fades it out, then fades into the playlist. Skipping preloads the next track while the current one is still playing, then crossfades. Volume changes are applied in real time.


