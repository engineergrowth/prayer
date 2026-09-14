/// Master switch for the subscription/paywall system (RevenueCat).
///
/// The app launched free (Sept 2026). All RevenueCat, paywall, and
/// subscription code is kept intact but dormant behind this flag so it stays
/// compiled and type-checked on every build. Flip to true to restore the
/// full paywall flow, or reuse the RevenueCat stack for consumable IAP
/// donation tips on iOS (see DONATIONS_POLICY.md at the repo root).
const bool monetizationEnabled = false;
