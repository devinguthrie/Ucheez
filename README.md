# UCheez 🧀

A React Native app that reminds you to make a grilled cheese every two weeks. Log your creations, spin the ingredient slot machine for inspiration, and vibe to Cheez Radio while you cook.

---

## Features

- **Biweekly reminders** — Local notifications scheduled 14 days out. Content is built at schedule time: a witty message + a thumbnail of your last grilled cheese (if you have one).
- **Photo log** — Shoot or import photos of each grilled cheese you make. Long-press any photo to share it.
- **Days counter** — The home screen hero shows exactly how many days it's been since your last one.
- **Inspiration Randomizer** — A slot-machine ingredient picker (bread, cheese, meat, extra) that spins to a random combo. Lock individual wheels to keep ingredients you like, configure which items appear per wheel, and get an AI-generated name for your creation from Gemini Flash.
- **Inspiration feed** — A curated horizontal scroll of grilled cheese recipes and ideas.
- **Cheez Radio** — A fixed bottom media player with a DJ intro, a 4-track playlist of original cheese-themed songs, crossfade between tracks, and a volume popover.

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
| AI | Google Gemini Flash (grilled cheese name generation) |
| Error tracking | Sentry |
| Testing | Jest + React Native Testing Library |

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

### Environment

Create a `.env` file in the project root:

```
EXPO_PUBLIC_GeminiApiKey=your_key_here
```

The app works without this key — the AI name feature will silently skip if it's missing.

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


