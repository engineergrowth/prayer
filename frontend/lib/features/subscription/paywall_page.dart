import 'package:flutter/gestures.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:purchases_flutter/purchases_flutter.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../core/providers/subscription_provider.dart';
import '../../core/theme/app_theme.dart';

class PaywallPage extends ConsumerStatefulWidget {
  const PaywallPage({super.key});

  @override
  ConsumerState<PaywallPage> createState() => _PaywallPageState();
}

class _PaywallPageState extends ConsumerState<PaywallPage> {
  static const _termsUrl = 'https://www.christgrowth.com/terms-of-service';
  static const _privacyUrl = 'https://www.christgrowth.com/privacy-policy';

  Package? _selectedPackage;
  bool _isLoading = false;
  String? _errorMessage;
  late final TapGestureRecognizer _termsRecognizer = TapGestureRecognizer()
    ..onTap = () => _openLegalUrl(_termsUrl);
  late final TapGestureRecognizer _privacyRecognizer = TapGestureRecognizer()
    ..onTap = () => _openLegalUrl(_privacyUrl);

  @override
  void dispose() {
    _termsRecognizer.dispose();
    _privacyRecognizer.dispose();
    super.dispose();
  }

  Future<void> _openLegalUrl(String url) async {
    final uri = Uri.parse(url);
    await launchUrl(uri, mode: LaunchMode.externalApplication);
  }

  @override
  Widget build(BuildContext context) {
    final offeringsAsync = ref.watch(offeringsProvider);

    // Prevent dismissing paywall with back button
    return PopScope(
      canPop: false, // Disable back button
      child: Scaffold(
        backgroundColor: AppTheme.surfaceColor,
        body: SafeArea(
          child: offeringsAsync.when(
            data: (offerings) {
              if (offerings == null || offerings.current == null) {
                return _buildErrorState('No subscription plans available');
              }

              final offering = offerings.current!;
              final packages = offering.availablePackages;

              if (packages.isEmpty) {
                return _buildErrorState('No subscription plans found');
              }

              // Find monthly and yearly packages
              final monthlyPackage = packages.firstWhere(
                (p) =>
                    p.storeProduct.identifier.toLowerCase().contains('monthly') ||
                    p.packageType == PackageType.monthly,
                orElse: () => packages.first,
              );

              final yearlyPackage = packages.firstWhere(
                (p) =>
                    p.storeProduct.identifier.toLowerCase().contains('yearly') ||
                    p.packageType == PackageType.annual,
                orElse: () => packages.last,
              );

              // Default selection to yearly (better value)
              _selectedPackage ??= yearlyPackage;

              return _buildPaywallContent(monthlyPackage, yearlyPackage);
            },
            loading: () => const Center(child: CircularProgressIndicator()),
            error: (error, stack) => _buildErrorState(error.toString()),
          ),
        ),
      ),
    );
  }

  Widget _buildPaywallContent(Package monthlyPackage, Package yearlyPackage) {
    return SingleChildScrollView(
      padding: const EdgeInsets.all(24),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const SizedBox(height: 20),

          // Logo or App Icon
          Icon(
            Icons.auto_awesome,
            size: 80,
            color: AppTheme.primaryColor,
          ),

          const SizedBox(height: 24),

          // Title
          Text(
            'Welcome to Christ Growth',
            textAlign: TextAlign.center,
            style: TextStyle(
              fontSize: 28,
              fontWeight: FontWeight.bold,
              color: AppTheme.textPrimary,
              fontFamily: 'Literata',
            ),
          ),

          const SizedBox(height: 12),

          // Subtitle
          Text(
            'Start your 30-day free trial',
            textAlign: TextAlign.center,
            style: TextStyle(
              fontSize: 18,
              color: AppTheme.textSecondary,
              fontFamily: 'Literata',
            ),
          ),

          const SizedBox(height: 40),

          // Features list
          _buildFeatureItem('💬', 'Join our safe, moderated prayer community'),
          _buildFeatureItem('🙏', 'Share and receive prayer requests'),
          _buildFeatureItem('🛡️', 'Connect with believers in a protected space'),
          _buildFeatureItem('📖', 'Full access to all Bible translations'),
          _buildFeatureItem('✨', 'Chapter Compass with personalized guides'),
          _buildFeatureItem('📚', 'Unlimited reflections, books, and courses'),

          const SizedBox(height: 40),

          // Subscription options
          _buildSubscriptionOption(
            package: yearlyPackage,
            title: 'Yearly',
            badge: 'BEST VALUE',
            isSelected: _selectedPackage == yearlyPackage,
          ),

          const SizedBox(height: 12),

          _buildSubscriptionOption(
            package: monthlyPackage,
            title: 'Monthly',
            badge: null,
            isSelected: _selectedPackage == monthlyPackage,
          ),

          const SizedBox(height: 32),

          // Error message
          if (_errorMessage != null) ...[
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: Colors.red.shade50,
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: Colors.red.shade200),
              ),
              child: Text(
                _errorMessage!,
                style: TextStyle(
                  color: Colors.red.shade900,
                  fontSize: 14,
                ),
                textAlign: TextAlign.center,
              ),
            ),
            const SizedBox(height: 16),
          ],

          // Start Trial button
          ElevatedButton(
            onPressed: _isLoading ? null : _handleStartTrial,
            style: ElevatedButton.styleFrom(
              backgroundColor: AppTheme.primaryColor,
              foregroundColor: Colors.white,
              padding: const EdgeInsets.symmetric(vertical: 16),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(12),
              ),
              elevation: 0,
            ),
            child: _isLoading
                ? const SizedBox(
                    height: 20,
                    width: 20,
                    child: CircularProgressIndicator(
                      strokeWidth: 2,
                      valueColor: AlwaysStoppedAnimation(Colors.white),
                    ),
                  )
                : const Text(
                    'Start 30-Day Free Trial',
                    style: TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.bold,
                      fontFamily: 'Literata',
                    ),
                  ),
          ),

          const SizedBox(height: 16),

          // Restore purchases button
          TextButton(
            onPressed: _isLoading ? null : _handleRestorePurchases,
            child: Text(
              'Restore Purchases',
              style: TextStyle(
                color: AppTheme.primaryColor,
                fontSize: 16,
                fontFamily: 'Literata',
              ),
            ),
          ),

          const SizedBox(height: 24),

          // Terms text
          Text.rich(
            TextSpan(
              text:
                  'Free for 30 days, then ${_selectedPackage?.storeProduct.priceString ?? ''} per ${_selectedPackage == yearlyPackage ? 'year' : 'month'}. Cancel anytime. By continuing, you agree to our ',
              children: [
                TextSpan(
                  text: 'Terms of Service',
                  style: TextStyle(
                    color: AppTheme.primaryColor,
                    decoration: TextDecoration.underline,
                  ),
                  recognizer: _termsRecognizer,
                ),
                const TextSpan(text: ' and '),
                TextSpan(
                  text: 'Privacy Policy',
                  style: TextStyle(
                    color: AppTheme.primaryColor,
                    decoration: TextDecoration.underline,
                  ),
                  recognizer: _privacyRecognizer,
                ),
                const TextSpan(text: '.'),
              ],
            ),
            textAlign: TextAlign.center,
            style: TextStyle(
              fontSize: 12,
              color: AppTheme.textSecondary,
              height: 1.5,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildFeatureItem(String emoji, String text) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            emoji,
            style: const TextStyle(fontSize: 24),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Text(
              text,
              style: TextStyle(
                fontSize: 16,
                color: AppTheme.textPrimary,
                height: 1.4,
                fontFamily: 'Literata',
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildSubscriptionOption({
    required Package package,
    required String title,
    required bool isSelected,
    String? badge,
  }) {
    final pricePerMonth = _calculateMonthlyPrice(package);
    final isBestValue = badge != null;

    return GestureDetector(
      onTap: () {
        setState(() {
          _selectedPackage = package;
          _errorMessage = null;
        });
      },
      child: Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: isSelected ? AppTheme.primaryLight.withOpacity(0.1) : Colors.white,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(
            color: isSelected ? AppTheme.primaryColor : Colors.grey.shade300,
            width: isSelected ? 2 : 1,
          ),
        ),
        child: Row(
          children: [
            // Radio button
            Container(
              width: 24,
              height: 24,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                border: Border.all(
                  color: isSelected ? AppTheme.primaryColor : Colors.grey.shade400,
                  width: 2,
                ),
                color: isSelected ? AppTheme.primaryColor : Colors.transparent,
              ),
              child: isSelected
                  ? const Icon(
                      Icons.check,
                      size: 16,
                      color: Colors.white,
                    )
                  : null,
            ),

            const SizedBox(width: 16),

            // Plan details
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Text(
                        title,
                        style: TextStyle(
                          fontSize: 18,
                          fontWeight: FontWeight.bold,
                          color: AppTheme.textPrimary,
                          fontFamily: 'Literata',
                        ),
                      ),
                      if (badge != null) ...[
                        const SizedBox(width: 8),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                          decoration: BoxDecoration(
                            color: AppTheme.accentColor,
                            borderRadius: BorderRadius.circular(6),
                          ),
                          child: Text(
                            badge,
                            style: const TextStyle(
                              fontSize: 10,
                              fontWeight: FontWeight.bold,
                              color: Colors.black87,
                            ),
                          ),
                        ),
                      ],
                    ],
                  ),
                  const SizedBox(height: 4),
                  Text(
                    pricePerMonth,
                    style: TextStyle(
                      fontSize: 14,
                      color: AppTheme.textSecondary,
                    ),
                  ),
                ],
              ),
            ),

            // Price
            Text(
              package.storeProduct.priceString,
              style: TextStyle(
                fontSize: 20,
                fontWeight: FontWeight.bold,
                color: AppTheme.primaryColor,
                fontFamily: 'Literata',
              ),
            ),
          ],
        ),
      ),
    );
  }

  String _calculateMonthlyPrice(Package package) {
    final isYearly = package.packageType == PackageType.annual ||
        package.storeProduct.identifier.toLowerCase().contains('yearly');

    if (isYearly) {
      final yearlyPrice = package.storeProduct.price;
      final monthlyEquivalent = yearlyPrice / 12;
      return '\$${monthlyEquivalent.toStringAsFixed(2)}/month';
    } else {
      return '${package.storeProduct.priceString}/month';
    }
  }

  Future<void> _handleStartTrial() async {
    if (_selectedPackage == null) return;

    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });

    try {
      await ref.read(subscriptionNotifierProvider.notifier).purchasePackage(_selectedPackage!);

      // Purchase successful - navigation will be handled by subscription state change
      if (mounted) {
        // Pop paywall and let router handle navigation
        Navigator.of(context).pop();
      }
    } catch (e) {
      setState(() {
        _errorMessage = _getErrorMessage(e);
      });
    } finally {
      if (mounted) {
        setState(() {
          _isLoading = false;
        });
      }
    }
  }

  Future<void> _handleRestorePurchases() async {
    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });

    try {
      await ref.read(subscriptionNotifierProvider.notifier).restorePurchases();

      // Check if restore was successful
      final hasSubscription = await ref.read(hasSubscriptionProvider.future);

      if (hasSubscription && mounted) {
        Navigator.of(context).pop();
      } else {
        setState(() {
          _errorMessage = 'No previous purchases found';
        });
      }
    } catch (e) {
      setState(() {
        _errorMessage = _getErrorMessage(e);
      });
    } finally {
      if (mounted) {
        setState(() {
          _isLoading = false;
        });
      }
    }
  }

  String _getErrorMessage(dynamic error) {
    if (error is PlatformException) {
      final errorCode = PurchasesErrorHelper.getErrorCode(error);

      switch (errorCode) {
        case PurchasesErrorCode.purchaseCancelledError:
          return 'Purchase cancelled';
        case PurchasesErrorCode.purchaseNotAllowedError:
          return 'Purchases are not allowed on this device';
        case PurchasesErrorCode.paymentPendingError:
          return 'Payment is pending. Please try again later.';
        default:
          return error.message ?? 'An error occurred. Please try again.';
      }
    }

    return 'An unexpected error occurred. Please try again.';
  }

  Widget _buildErrorState(String message) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(
              Icons.error_outline,
              size: 64,
              color: Colors.red.shade300,
            ),
            const SizedBox(height: 16),
            Text(
              'Oops!',
              style: TextStyle(
                fontSize: 24,
                fontWeight: FontWeight.bold,
                color: AppTheme.textPrimary,
              ),
            ),
            const SizedBox(height: 8),
            Text(
              message,
              textAlign: TextAlign.center,
              style: TextStyle(
                fontSize: 16,
                color: AppTheme.textSecondary,
              ),
            ),
            const SizedBox(height: 24),
            ElevatedButton(
              onPressed: () {
                setState(() {
                  ref.invalidate(offeringsProvider);
                });
              },
              style: ElevatedButton.styleFrom(
                backgroundColor: AppTheme.primaryColor,
                foregroundColor: Colors.white,
              ),
              child: const Text('Try Again'),
            ),
          ],
        ),
      ),
    );
  }
}
