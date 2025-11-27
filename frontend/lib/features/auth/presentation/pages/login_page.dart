import 'package:flutter/material.dart';
import 'package:flutter/foundation.dart' show TargetPlatform, defaultTargetPlatform, kIsWeb;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_svg/flutter_svg.dart';

import '../../../../core/providers/auth_provider.dart';

class LoginPage extends ConsumerStatefulWidget {
  const LoginPage({super.key});

  @override
  ConsumerState<LoginPage> createState() => _LoginPageState();
}

class _LoginPageState extends ConsumerState<LoginPage> {
  bool _isLoading = false;
  String? _activeProvider;

  Future<void> _signInWithGoogle() async {
    setState(() {
      _isLoading = true;
      _activeProvider = 'google';
    });

    try {
      await ref.read(authStateProvider.notifier).signInWithGoogle();
      // Router will handle navigation based on auth state
    } catch (e) {
      if (mounted) {
        // Extract user-friendly error message from Exception
        String errorMessage = e.toString().replaceAll('Exception: ', '');

        // Only show error if it's not empty (user cancellation returns empty state)
        if (errorMessage.isNotEmpty) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text(errorMessage),
              backgroundColor: Theme.of(context).colorScheme.error,
              duration: const Duration(seconds: 5),
            ),
          );
        }
      }
    } finally {
      if (mounted) {
        setState(() {
          _isLoading = false;
          _activeProvider = null;
        });
      }
    }
  }

  Future<void> _signInWithApple() async {
    setState(() {
      _isLoading = true;
      _activeProvider = 'apple';
    });

    try {
      await ref.read(authStateProvider.notifier).signInWithApple();
    } catch (e) {
      if (mounted) {
        final errorMessage = e.toString().replaceAll('Exception: ', '');
        if (errorMessage.isNotEmpty) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text(errorMessage),
              backgroundColor: Theme.of(context).colorScheme.error,
              duration: const Duration(seconds: 5),
            ),
          );
        }
      }
    } finally {
      if (mounted) {
        setState(() {
          _isLoading = false;
          _activeProvider = null;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final screenWidth = MediaQuery.of(context).size.width;
    final isTablet = screenWidth > 600;
    final maxContentWidth = isTablet ? 500.0 : double.infinity;
    final supportsAppleSignIn = !kIsWeb && (defaultTargetPlatform == TargetPlatform.iOS || defaultTargetPlatform == TargetPlatform.macOS);
    final isGoogleLoading = _isLoading && _activeProvider == 'google';
    final isAppleLoading = _isLoading && _activeProvider == 'apple';
    
    return Scaffold(
      body: SafeArea(
        child: Center(
          child: ConstrainedBox(
            constraints: BoxConstraints(maxWidth: maxContentWidth),
            child: Padding(
              padding: EdgeInsets.symmetric(
                horizontal: isTablet ? 48.0 : 24.0,
                vertical: isTablet ? 32.0 : 24.0,
              ),
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  // Logo and title
                  Column(
                    children: [
                      Image.asset(
                        'images/logo-transparent.png',
                        width: isTablet ? 140 : 120,
                        height: isTablet ? 140 : 120,
                        fit: BoxFit.contain,
                        errorBuilder: (context, error, stackTrace) {
                          return Container(
                            width: isTablet ? 140 : 120,
                            height: isTablet ? 140 : 120,
                            decoration: BoxDecoration(
                              color: Theme.of(context).colorScheme.primary,
                              borderRadius: BorderRadius.circular(20),
                            ),
                            child: Icon(
                              Icons.favorite,
                              size: isTablet ? 70 : 60,
                              color: Colors.white,
                            ),
                          );
                        },
                      ),
                      SizedBox(height: isTablet ? 40 : 32),
                      Text(
                        'Christ Growth',
                        style: Theme.of(context).textTheme.displaySmall?.copyWith(
                          fontWeight: FontWeight.bold,
                          color: Theme.of(context).colorScheme.primary,
                          fontSize: isTablet ? 32 : 24,
                        ),
                      ),
                      SizedBox(height: isTablet ? 32 : 24),
                      Text(
                        "Welcome! We're excited you joined us today.",
                        textAlign: TextAlign.center,
                        style: Theme.of(context).textTheme.titleLarge?.copyWith(
                          color: Theme.of(context).colorScheme.onSurface,
                          fontWeight: FontWeight.w500,
                          fontSize: isTablet ? 22 : 20,
                        ),
                      ),
                    ],
                  ),

                  SizedBox(height: isTablet ? 80 : 64),

                  // Login instruction
                  Text(
                    'Please select a login method below',
                    textAlign: TextAlign.center,
                    style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                      color: Theme.of(context).colorScheme.onSurface.withOpacity(0.7),
                      fontSize: isTablet ? 16 : 14,
                    ),
                  ),

                  SizedBox(height: isTablet ? 32 : 24),

                  // Social Sign-In buttons - side by side
                  Row(
                    children: [
                      // Google Sign-In button
                      Expanded(
                        child: Container(
                          decoration: BoxDecoration(
                            color: Colors.white,
                            borderRadius: BorderRadius.circular(16),
                            border: Border.all(
                              color: Theme.of(context).colorScheme.primary.withOpacity(0.3),
                              width: 2,
                            ),
                            boxShadow: [
                              BoxShadow(
                                color: Theme.of(context).colorScheme.primary.withOpacity(0.1),
                                blurRadius: 8,
                                offset: const Offset(0, 2),
                              ),
                            ],
                          ),
                          child: Material(
                            color: Colors.transparent,
                            child: InkWell(
                              onTap: _isLoading ? null : _signInWithGoogle,
                              borderRadius: BorderRadius.circular(16),
                              child: Padding(
                                padding: EdgeInsets.symmetric(
                                  vertical: isTablet ? 28 : 20,
                                  horizontal: isTablet ? 20 : 16,
                                ),
                                child: isGoogleLoading
                                    ? const Center(
                                        child: SizedBox(
                                          height: 20,
                                          width: 20,
                                          child: CircularProgressIndicator(
                                            strokeWidth: 2,
                                          ),
                                        ),
                                      )
                                    : Column(
                                        mainAxisSize: MainAxisSize.min,
                                        children: [
                                          Container(
                                            width: isTablet ? 56 : 48,
                                            height: isTablet ? 56 : 48,
                                            alignment: Alignment.center,
                                            child: SvgPicture.asset(
                                              'assets/icons/google.svg',
                                              width: isTablet ? 56 : 48,
                                              height: isTablet ? 56 : 48,
                                              package: null,
                                              fit: BoxFit.contain,
                                            ),
                                          ),
                                          SizedBox(height: isTablet ? 16 : 12),
                                          Text(
                                            'Google',
                                            style: TextStyle(
                                              fontSize: isTablet ? 16 : 14,
                                              fontWeight: FontWeight.w600,
                                              color: Theme.of(context).colorScheme.onSurface,
                                            ),
                                          ),
                                        ],
                                      ),
                              ),
                            ),
                          ),
                        ),
                      ),

                      if (supportsAppleSignIn) ...[
                        SizedBox(width: isTablet ? 20 : 16),

                        Expanded(
                          child: Container(
                          decoration: BoxDecoration(
                            color: Colors.white,
                            borderRadius: BorderRadius.circular(16),
                            border: Border.all(
                              color: Theme.of(context).colorScheme.outline.withOpacity(0.3),
                              width: 2,
                            ),
                            boxShadow: [
                              BoxShadow(
                                color: Colors.black.withOpacity(0.05),
                                blurRadius: 8,
                                offset: const Offset(0, 2),
                              ),
                            ],
                          ),
                          child: Material(
                            color: Colors.transparent,
                            child: InkWell(
                              onTap: _isLoading ? null : _signInWithApple,
                              borderRadius: BorderRadius.circular(16),
                              child: Padding(
                                padding: EdgeInsets.symmetric(
                                  vertical: isTablet ? 28 : 20,
                                  horizontal: isTablet ? 20 : 16,
                                ),
                                child: isAppleLoading
                                    ? const Center(
                                        child: SizedBox(
                                          height: 20,
                                          width: 20,
                                          child: CircularProgressIndicator(
                                            strokeWidth: 2,
                                          ),
                                        ),
                                      )
                                    : Column(
                                        mainAxisSize: MainAxisSize.min,
                                        children: [
                                          Container(
                                            width: isTablet ? 56 : 48,
                                            height: isTablet ? 56 : 48,
                                            alignment: Alignment.center,
                                            child: Transform.scale(
                                              scale: 1.3,
                                              child: SvgPicture.asset(
                                                'assets/icons/apple.svg',
                                                width: isTablet ? 56 : 48,
                                                height: isTablet ? 56 : 48,
                                                package: null,
                                                fit: BoxFit.contain,
                                                colorFilter: ColorFilter.mode(
                                                  Theme.of(context).colorScheme.onSurface,
                                                  BlendMode.srcIn,
                                                ),
                                              ),
                                            ),
                                          ),
                                          SizedBox(height: isTablet ? 16 : 12),
                                          Text(
                                            'Apple',
                                            style: TextStyle(
                                              fontSize: isTablet ? 16 : 14,
                                              fontWeight: FontWeight.w600,
                                              color: Theme.of(context).colorScheme.onSurface,
                                            ),
                                          ),
                                        ],
                                      ),
                              ),
                            ),
                          ),
                        ),
                      ),
                      ],
                    ],
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
