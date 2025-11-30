import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:purchases_flutter/purchases_flutter.dart';
import '../payments/revenuecat.dart';

/// Provider that checks if user has active subscription
final hasSubscriptionProvider = FutureProvider.autoDispose<bool>((ref) async {
  return await RevenueCatService.hasActiveSubscription();
});

/// Provider that gets available offerings for paywall
final offeringsProvider = FutureProvider.autoDispose<Offerings?>((ref) async {
  return await RevenueCatService.getOfferings();
});

/// Provider that checks if user is in trial period
final isInTrialProvider = FutureProvider.autoDispose<bool>((ref) async {
  return await RevenueCatService.isInTrialPeriod();
});

/// Provider for customer info (subscription details)
final customerInfoProvider = FutureProvider.autoDispose<CustomerInfo?>((ref) async {
  return await RevenueCatService.getCustomerInfo();
});

/// State notifier for managing subscription state
class SubscriptionNotifier extends StateNotifier<AsyncValue<bool>> {
  SubscriptionNotifier() : super(const AsyncValue.loading()) {
    checkSubscription();
  }

  Future<void> checkSubscription() async {
    state = const AsyncValue.loading();
    try {
      final hasSubscription = await RevenueCatService.hasActiveSubscription();
      state = AsyncValue.data(hasSubscription);
    } catch (e, stack) {
      state = AsyncValue.error(e, stack);
    }
  }

  Future<void> purchasePackage(Package package) async {
    try {
      await RevenueCatService.purchasePackage(package);
      await checkSubscription();
    } catch (e) {
      rethrow;
    }
  }

  Future<void> restorePurchases() async {
    try {
      await RevenueCatService.restorePurchases();
      await checkSubscription();
    } catch (e) {
      rethrow;
    }
  }
}

final subscriptionNotifierProvider =
    StateNotifierProvider<SubscriptionNotifier, AsyncValue<bool>>((ref) {
  return SubscriptionNotifier();
});
