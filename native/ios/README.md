# iOS native code kept in the repo

`ios/` is gitignored, so Swift that has to live in the Xcode project is kept here and
copied in. After changing a file here, copy it over the one in `ios/App/`.

Changes after 4.0 (1): `WidgetDataPlugin.swift` gained `installed()`, which the widget card
uses to stop suggesting the widget once one is on the home screen. Copy it over
`ios/App/App/WidgetDataPlugin.swift` before the next build.

| File | Goes in | Target |
|---|---|---|
| `App/WidgetDataPlugin.swift` | `ios/App/App/` | App |
| `App/MainViewController.swift` | `ios/App/App/` | App |
| `ParallelArabicWidget/ParallelArabicWidget.swift` | `ios/App/ParallelArabicWidget/` | ParallelArabicWidget |

## One-time setup: home-screen widget

1. **Apple Developer → Identifiers**
   - Make an App Group: `group.com.parallelarabic.app`.
   - On `com.parallelarabic.app`, tick **App Groups** (choose that group) and check
     **Push Notifications** is ticked too.
   - Xcode makes the widget's App ID (`com.parallelarabic.app.ParallelArabicWidget`) in step 3.
     Tick **App Groups** with the same group on it as well.
2. **App files.** In Xcode, open `ios/App/App.xcworkspace`, drag `WidgetDataPlugin.swift` and
   `MainViewController.swift` into the `App` group (target: App).
3. **Widget target.** File → New → Target → **Widget Extension**. Name it
   `ParallelArabicWidget`, untick "Include Live Activity" and "Include Configuration App Intent".
   Click Activate if asked.
   - Delete the Swift files the template made in `ParallelArabicWidget/`, except
     `Info.plist` and `Assets.xcassets`. Add `ParallelArabicWidget.swift` from here instead.
   - Set the widget's **Minimum Deployments** to iOS 14.0, the same as the app.
4. **App Groups capability.** Signing & Capabilities → + Capability → **App Groups** →
   tick `group.com.parallelarabic.app`. Do this on **both** the App and the
   ParallelArabicWidget targets.
5. **Use MainViewController.** Open `App/Base.lproj/Main.storyboard`, select the view
   controller, and in the Identity inspector set Class to `MainViewController` and Module to
   `App`. (Without this the WidgetData plugin isn't registered, and the widget gets no data.)
6. `npm run cap:sync`, then build. The plugins in the Podfile must include
   `CapacitorHaptics` and `CapacitorPushNotifications`. They do today.

## Checking it

- Run the app, sign in, close it, and add the widget (long-press the home screen → Edit,
  top left → Add Widget).
  It should show your streak and a word. "Open the app to get your word of the day" means
  the data never reached it: check steps 4 and 5.
- Admin panel → **Push notifications → Send test**. "✗ 400 BadDeviceToken" from a build run
  from Xcode means the token is a sandbox one: set `APNS_SANDBOX=true` while testing, or test
  with TestFlight.
