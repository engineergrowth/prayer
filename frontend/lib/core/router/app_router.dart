import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../providers/auth_provider.dart';
import '../providers/subscription_provider.dart';
import '../di/injection.dart';
import '../network/api_client.dart';
import '../../features/auth/presentation/pages/login_page.dart';
import '../../features/auth/presentation/pages/register_page.dart';
import '../../features/main/presentation/pages/main_page.dart';
import '../../features/main/presentation/pages/splash_page.dart';
import '../../features/bible/presentation/pages/bible_page.dart';
import '../../features/bible/presentation/pages/book_chapters_page.dart';
import '../../features/bible/presentation/pages/chapter_content_page.dart';
import '../../features/books/presentation/pages/books_page.dart';
import '../../features/concerts/presentation/pages/concerts_page.dart';
import '../../features/account/presentation/pages/account_page.dart';
import '../../features/account/presentation/pages/support_feedback_page.dart';
import '../../features/bible101/presentation/pages/bible101_page.dart';
import '../../features/mini_courses/presentation/pages/mini_courses_page.dart';
import '../../features/profile/presentation/pages/profile_edit_page.dart';
import '../../features/explore/presentation/pages/about_page.dart';
import '../../features/reflect/presentation/pages/reflect_page.dart';
import '../../features/subscription/paywall_page.dart';
import '../config/app_flags.dart';
import '../payments/revenuecat.dart';

final routerProvider = Provider<GoRouter>((ref) {
  final authState = ref.watch(authStateProvider);
  final authNotifier = ref.read(authStateProvider.notifier);

  return GoRouter(
    initialLocation: '/splash',
    redirect: (context, state) async {
      return await authState.when(
        data: (user) async {
          final isLoggedIn = user != null;

          print('Router redirect - isLoggedIn: $isLoggedIn, user: ${user?.email}, path: ${state.uri.path}');

          // If not logged in and not on auth pages, redirect to login
          if (!isLoggedIn && !state.uri.path.startsWith('/auth') && state.uri.path != '/splash') {
            print('Redirecting to login - not logged in');
            return '/auth/login';
          }

          // If logged in, check if profile needs completion (unless already on profile page)
          if (isLoggedIn && !state.uri.path.startsWith('/profile/edit')) {
            final needsProfile = await authNotifier.needsProfileCompletion();

            if (needsProfile && state.uri.path != '/splash') {
              print('Redirecting to profile completion');
              return '/profile/edit?onboarding=true';
            }
          }

          // After profile is complete, check subscription (unless on paywall
          // already). Skipped entirely while the app is free (app_flags.dart).
          if (monetizationEnabled && isLoggedIn && state.uri.path != '/paywall' && state.uri.path != '/splash') {
            final hasAccess = await _checkPremiumAccess(ref);
            if (!hasAccess) {
              print('Redirecting to paywall - no subscription');
              // Link RevenueCat user to Firebase UID
              await RevenueCatService.loginUser(user!.id);
              return '/paywall';
            }
          }

          // If logged in and on auth pages, redirect to main
          if (isLoggedIn && state.uri.path.startsWith('/auth')) {
            print('Redirecting to main - logged in on auth page');
            return '/main';
          }

          print('No redirect needed');
          return null;
        },
        loading: () async {
          print('Router redirect - loading state');
          // While loading, stay on current page or go to splash
          if (state.uri.path == '/splash') {
            return null;
          }
          return '/splash';
        },
        error: (_, __) async {
          print('Router redirect - error state');
          // On error, redirect to login
          if (state.uri.path.startsWith('/auth')) {
            return null;
          }
          return '/auth/login';
        },
      );
    },
    routes: [
      // Splash screen
      GoRoute(
        path: '/splash',
        builder: (context, state) => const SplashPage(),
      ),

      // Authentication routes
      GoRoute(
        path: '/auth/login',
        builder: (context, state) => const LoginPage(),
      ),
      GoRoute(
        path: '/auth/register',
        builder: (context, state) => const RegisterPage(),
      ),

      // Paywall (subscription required)
      GoRoute(
        path: '/paywall',
        builder: (context, state) => const PaywallPage(),
      ),

      // Main app with bottom navigation
      GoRoute(
        path: '/main',
        builder: (context, state) {
          final tabParam = state.uri.queryParameters['tab'];
          final initialTab = tabParam != null ? int.tryParse(tabParam) ?? 0 : 0;
          return MainPage(initialTab: initialTab);
        },
        routes: [
          // Reflect tab routes
          GoRoute(
            path: 'reflect',
            builder: (context, state) => const ReflectPage(),
          ),
          GoRoute(
            path: 'reflect/create',
            builder: (context, state) => const Scaffold(
              body: Center(child: Text('Create Reflection')),
            ),
          ),
          
          // Prayer tab routes
          GoRoute(
            path: 'prayer/task',
            builder: (context, state) => const Scaffold(
              body: Center(child: Text('Prayer Task')),
            ),
          ),
          GoRoute(
            path: 'prayer/request',
            builder: (context, state) => const Scaffold(
              body: Center(child: Text('Create Prayer Request')),
            ),
          ),
          
          // Church tab routes
          GoRoute(
            path: 'church/:churchId',
            builder: (context, state) {
              final churchId = state.pathParameters['churchId']!;
              return Scaffold(
                appBar: AppBar(title: Text('Church $churchId')),
                body: Center(child: Text('Church Details: $churchId')),
              );
            },
          ),
          GoRoute(
            path: 'sermon/:sermonId',
            builder: (context, state) {
              final sermonId = state.pathParameters['sermonId']!;
              return Scaffold(
                appBar: AppBar(title: Text('Sermon $sermonId')),
                body: Center(child: Text('Sermon Details: $sermonId')),
              );
            },
          ),
          
          // Bible routes
          GoRoute(
            path: 'bible',
            builder: (context, state) => const BiblePage(),
          ),
          GoRoute(
            path: 'bible/book/:bookId',
            builder: (context, state) {
              final bookId = state.pathParameters['bookId']!;
              final bookName = state.extra as String;
              return BookChaptersPage(bookId: bookId, bookName: bookName);
            },
          ),
          GoRoute(
            path: 'bible/chapter/:chapterId',
            builder: (context, state) {
              final chapterId = state.pathParameters['chapterId']!;
              final reference = state.extra as String;
              return ChapterContentPage(chapterId: chapterId, reference: reference);
            },
          ),

          // Books route
          GoRoute(
            path: 'books',
            builder: (context, state) => const BooksPage(),
          ),

          // Account route
          GoRoute(
            path: 'account',
            builder: (context, state) => const AccountPage(),
            routes: [
              GoRoute(
                path: 'support',
                builder: (context, state) => const SupportFeedbackPage(),
              ),
            ],
          ),

          // Bible 101 route
          GoRoute(
            path: 'bible101',
            builder: (context, state) => const Bible101Page(),
          ),
          GoRoute(
            path: 'mini-courses',
            builder: (context, state) => const MiniCoursesPage(),
          ),

          // Concerts route
          GoRoute(
            path: 'concerts',
            builder: (context, state) => const ConcertsPage(),
          ),
          // About route
          GoRoute(
            path: 'about',
            builder: (context, state) => const AboutPage(),
          ),
        ],
      ),

      // Profile edit route (accessible outside main navigation)
      GoRoute(
        path: '/profile/edit',
        builder: (context, state) {
          final isOnboarding = state.uri.queryParameters['onboarding'] == 'true';
          return ProfileEditPage(isOnboarding: isOnboarding);
        },
      ),
    ],
  );
});

/// Check if user has premium access (whitelist or subscription)
Future<bool> _checkPremiumAccess(ProviderRef ref) async {
  // 1. Check whitelist first (backend bypass for team/partners)
  try {
    final apiClient = getIt<ApiClient>();
    final whitelistResponse = await apiClient.checkWhitelist();
    if (whitelistResponse.statusCode == 200) {
      final data = whitelistResponse.data as Map<String, dynamic>;
      final isWhitelisted = data['isWhitelisted'] == true;
      if (isWhitelisted) {
        print('User is whitelisted - granting access');
        return true;
      }
    }
  } catch (e) {
    print('Error checking whitelist: $e');
    // Continue to subscription check even if whitelist check fails
  }

  // 2. Check subscription status via RevenueCat
  final hasSubscription = await RevenueCatService.hasActiveSubscription();
  print('User subscription status: $hasSubscription');
  return hasSubscription;
}
