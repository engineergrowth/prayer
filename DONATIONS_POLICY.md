# Donate Button in a Free App: Apple vs. Google Play (verified Sept 2026)

**Situation:** Free Christian app, owned by an LLC (not a nonprofit). All features free. Optional donate button. Donors get nothing extra in the app.

**Context:** The app launched free (Sept 2026 pivot away from subscriptions). The RevenueCat/paywall code is kept intact but dormant behind the `monetizationEnabled` flag in `frontend/lib/core/config/app_flags.dart` — on iOS it becomes the rail for consumable IAP donation tips.

## Bottom line

| | iOS (App Store) | Android (Google Play) |
|---|---|---|
| Button label "Donate" | Fine | Fine |
| Payment mechanism (global) | Apple consumable IAP ("tip the developer") | External link (Stripe / PayPal / web page) |
| Payment mechanism (US only) | External link also allowed on the US storefront, no entitlement needed | Same as above |
| Play Billing / IAP required? | Yes outside the US (unless you use a 3.1.3 exception) | No, as long as 100% goes to you and donor gets nothing |
| Say "tax-deductible" or imply nonprofit? | No | No |
| Give donors a badge, perk, ad removal, content? | Turns it into a digital purchase → IAP required | Turns it into a digital purchase → Play Billing required |

## Google Play (confirmed from Google's Play Console Help)

- Google's payments policy FAQ: if 100% of the tip or contribution goes to the creator and the payment does not grant access to any digital content or services (including stickers, badges, special emojis, etc.), Google treats it as a peer-to-peer payment and Google Play's billing system is not required.
- The main Payments policy also lists peer-to-peer payments and tax-exempt donations among cases where Play Billing does not apply.
- A "Donate" button that opens Stripe/PayPal/your website is compliant on Android. Don't add any in-app reward for donating (not even a "supporter" badge).

## Apple App Store (confirmed from App Review Guidelines)

- Guideline 3.1.1: apps may use in-app purchase currencies to let customers "tip" the developer. This is the globally safe route: consumable IAP products (e.g. $1.99 / $4.99 / $9.99) that unlock nothing and can be bought repeatedly.
- Guideline 3.1.1(a): on the United States storefront, apps may include buttons, external links, or other calls to action, and no entitlement is required. This came from the Epic v. Apple contempt ruling (April/May 2025). The Supreme Court declined to pause it in May 2026; what's still pending is whether Apple can charge a future commission on link-outs, not whether links are allowed.
- Outside the US, a web-link donate button is a real rejection risk. Apple has rejected a developer's "Buy me a coffee" button that linked to a website, citing 3.1.1.
- If you use the US external-link option, gate it by storefront at runtime; apps shipping external-link UI to non-US regions get rejected.
- Guideline 3.2.1 has a separate nonprofit fundraising path (approved nonprofits, Apple Pay). Not applicable to an LLC.

## Recommended implementation

- Label: "Donate ❤️ Help keep the app free" (or similar)
- Sub-text: "Donations help cover development, hosting, and maintenance. Donating does not unlock any features or content. Contributions are not tax-deductible."
- iOS: StoreKit consumable products. Optionally show a web-payment link only when the storefront is US.
- Android: open Stripe / PayPal / donation web page.
- App Review notes: "The app is completely free. The optional Donate feature is a voluntary tip to the developer. Users receive no additional content, functionality, access, status, or other benefit."

## Sources

- Google Play payments policy FAQ: https://support.google.com/googleplay/android-developer/answer/10281818
- Google Play Payments policy: https://support.google.com/googleplay/android-developer/answer/9858738
- Apple App Review Guidelines: https://developer.apple.com/app-store/review/guidelines/
- Apple guideline update note (tipping clarification): https://developer.apple.com/news/?id=3ozbk628
- Apple US storefront update (May 2025): https://developer.apple.com/news/?id=9txfddzf
- Apple forum rejection of "Buy me a coffee" web link: https://developer.apple.com/forums/thread/770734
- 2026 status of the US commission remand: https://tiun.io/blog/ios-external-payments-us-cost-2026

*Not legal or tax advice. Confirm the tax-wording point with your accountant.*
