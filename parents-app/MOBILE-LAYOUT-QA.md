# Parent mobile layout release checklist

The iOS safe frame contains routes, tabs, fixed actions and dialogs. Android
continues to use its native WebView window insets.

## Screen inventory
- Launch and welcome slides: Skip, Continue, Back, Get Started.
- Sign-in, OTP and resend, registration, home location and verification.
- Home, tracking, ride history, trip details, and notifications.
- Child management, add/edit child and location-change panels.
- Ride booking, institute transport, booking payment, billing and invoices.
- Profile, privacy, support, logout confirmation and return to sign-in.

## Native release gate
Use a new iPhone build and a compact Android device with fictional accounts.
Check system bars, keyboard transitions, larger text, still and active map
states, address suggestions, file dialogs, and checkout in a sandbox. A
browser fixture verifies app layout, not native permissions, the Maps SDK,
payment checkout, or real account and trip transitions.
