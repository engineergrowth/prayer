import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../providers/auth_provider.dart';
import '../../features/auth/presentation/pages/login_page.dart';
import '../../features/auth/presentation/pages/register_page.dart';
import '../../features/onboarding/presentation/pages/onboarding_page.dart';
import '../../features/main/presentation/pages/main_page.dart';
import '../../features/main/presentation/pages/splash_page.dart';

final routerProvider = Provider<GoRouter>((ref) {
  final authState = ref.watch(authStateProvider);
  
  return GoRouter(
    initialLocation: '/splash',
    redirect: (context, state) {
      final isLoggedIn = authState.when(
        data: (user) => user != null,
        loading: () => false,
        error: (_, __) => false,
      );
      
      final isOnboardingComplete = true; // TODO: Check from storage
      
      // If not logged in and not on auth pages, redirect to login
      if (!isLoggedIn && !state.location.startsWith('/auth')) {
        return '/auth/login';
      }
      
      // If logged in but onboarding not complete, redirect to onboarding
      if (isLoggedIn && !isOnboardingComplete && state.location != '/onboarding') {
        return '/onboarding';
      }
      
      // If logged in and on auth pages, redirect to main
      if (isLoggedIn && state.location.startsWith('/auth')) {
        return '/main';
      }
      
      return null;
    },
    routes: [
      // Splash screen
      GoRoute(
        path: '/splash',
        builder: (context, state) => const SplashPage(),
      ),
      
      // Onboarding
      GoRoute(
        path: '/onboarding',
        builder: (context, state) => const OnboardingPage(),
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
      
      // Main app with bottom navigation
      GoRoute(
        path: '/main',
        builder: (context, state) => const MainPage(),
        routes: [
          // Reflect tab routes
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
          
          // Bible tab routes
          GoRoute(
            path: 'bible/passage',
            builder: (context, state) {
              final reference = state.uri.queryParameters['ref'] ?? '';
              return Scaffold(
                appBar: AppBar(title: Text('Bible Passage')),
                body: Center(child: Text('Bible Passage: $reference')),
              );
            },
          ),
        ],
      ),
    ],
  );
});
