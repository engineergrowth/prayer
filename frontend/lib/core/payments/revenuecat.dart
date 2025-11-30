import 'dart:io' show Platform;

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:purchases_flutter/purchases_flutter.dart';

/// RevenueCat configuration for Christ Growth app
///
/// Entitlement: entl887bbe1de3
/// iOS Products: CGPRODUCTID (monthly), CGPRODUCTIDYEARLY (yearly)
/// Android Products: cgproductid:cgbaseplan_monthly, cgproductid:cgbaseplan_yearly
class RevenueCatService {
  // API Keys
  static const String _iosApiKey = 'appl_JzzjdNWdnnmiPsBBZjGLSeEaNCX';
  static const String _androidApiKey = 'goog_HPdHwOHOOAkiOIKGDPNWSOYLVFE';

  // Entitlement identifier
  static const String premiumEntitlementId = 'entl887bbe1de3';

  /// Initialize RevenueCat SDK
  /// Should be called after Firebase auth but before accessing app features
  static Future<void> initialize() async {
    // Skip configuration on unsupported platforms (web/desktop)
    if (kIsWeb || !(Platform.isIOS || Platform.isAndroid)) {
      debugPrint('RevenueCat: Skipping initialization (unsupported platform)');
      return;
    }

    try {
      // Select API key based on platform
      final apiKey = Platform.isIOS ? _iosApiKey : _androidApiKey;

      // Configure RevenueCat
      await Purchases.configure(
        PurchasesConfiguration(apiKey),
      );

      debugPrint('RevenueCat: Initialized successfully');
    } catch (e) {
      debugPrint('RevenueCat: Initialization error: $e');
      rethrow;
    }
  }

  /// Login user with Firebase UID
  /// Links RevenueCat purchases to Firebase user for cross-device support
  static Future<void> loginUser(String firebaseUid) async {
    if (kIsWeb || !(Platform.isIOS || Platform.isAndroid)) return;

    try {
      await Purchases.logIn(firebaseUid);
      debugPrint('RevenueCat: User logged in: $firebaseUid');
    } catch (e) {
      debugPrint('RevenueCat: Login error: $e');
      // Don't throw - user can still use app even if RevenueCat login fails
    }
  }

  /// Logout user (call on Firebase sign out)
  static Future<void> logoutUser() async {
    if (kIsWeb || !(Platform.isIOS || Platform.isAndroid)) return;

    try {
      await Purchases.logOut();
      debugPrint('RevenueCat: User logged out');
    } catch (e) {
      debugPrint('RevenueCat: Logout error: $e');
    }
  }

  /// Check if user has active premium subscription (has entitlement)
  static Future<bool> hasActiveSubscription() async {
    if (kIsWeb || !(Platform.isIOS || Platform.isAndroid)) {
      return true; // Web users get free access (or implement web payments separately)
    }

    try {
      final customerInfo = await Purchases.getCustomerInfo();
      final hasEntitlement = customerInfo.entitlements.active.containsKey(premiumEntitlementId);

      debugPrint('RevenueCat: Has premium: $hasEntitlement');
      return hasEntitlement;
    } catch (e) {
      debugPrint('RevenueCat: Error checking subscription: $e');
      return false; // Fail closed - require subscription
    }
  }

  /// Get available offerings (for paywall)
  static Future<Offerings?> getOfferings() async {
    if (kIsWeb || !(Platform.isIOS || Platform.isAndroid)) return null;

    try {
      final offerings = await Purchases.getOfferings();
      debugPrint('RevenueCat: Fetched offerings');
      return offerings;
    } catch (e) {
      debugPrint('RevenueCat: Error fetching offerings: $e');
      return null;
    }
  }

  /// Purchase a package (monthly or yearly)
  static Future<CustomerInfo?> purchasePackage(Package package) async {
    if (kIsWeb || !(Platform.isIOS || Platform.isAndroid)) return null;

    try {
      final customerInfo = await Purchases.purchasePackage(package);
      debugPrint('RevenueCat: Purchase successful');
      return customerInfo;
    } catch (e) {
      if (e is PlatformException) {
        final errorCode = PurchasesErrorHelper.getErrorCode(e);
        if (errorCode == PurchasesErrorCode.purchaseCancelledError) {
          debugPrint('RevenueCat: Purchase cancelled by user');
        } else {
          debugPrint('RevenueCat: Purchase error: ${e.message}');
        }
      }
      rethrow;
    }
  }

  /// Restore purchases (for users who already subscribed)
  static Future<CustomerInfo?> restorePurchases() async {
    if (kIsWeb || !(Platform.isIOS || Platform.isAndroid)) return null;

    try {
      final customerInfo = await Purchases.restorePurchases();
      debugPrint('RevenueCat: Purchases restored');
      return customerInfo;
    } catch (e) {
      debugPrint('RevenueCat: Restore error: $e');
      rethrow;
    }
  }

  /// Get customer info (subscription status, expiration, etc.)
  static Future<CustomerInfo?> getCustomerInfo() async {
    if (kIsWeb || !(Platform.isIOS || Platform.isAndroid)) return null;

    try {
      final customerInfo = await Purchases.getCustomerInfo();
      return customerInfo;
    } catch (e) {
      debugPrint('RevenueCat: Error getting customer info: $e');
      return null;
    }
  }

  /// Check if user is in trial period
  static Future<bool> isInTrialPeriod() async {
    if (kIsWeb || !(Platform.isIOS || Platform.isAndroid)) return false;

    try {
      final customerInfo = await Purchases.getCustomerInfo();
      final entitlement = customerInfo.entitlements.active[premiumEntitlementId];

      if (entitlement == null) return false;

      // Check if subscription period type is trial
      return entitlement.periodType == PeriodType.trial;
    } catch (e) {
      debugPrint('RevenueCat: Error checking trial status: $e');
      return false;
    }
  }
}

/// Legacy function for backwards compatibility
/// Use RevenueCatService.initialize() instead
@Deprecated('Use RevenueCatService.initialize() instead')
Future<void> initializeRevenueCat() async {
  await RevenueCatService.initialize();
}
