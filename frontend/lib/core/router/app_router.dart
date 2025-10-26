import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../providers/auth_provider.dart';
import '../../features/auth/presentation/pages/login_page.dart';
import '../../features/auth/presentation/pages/register_page.dart';
import '../../features/onboarding/presentation/pages/onboarding_page.dart';
import '../../features/main/presentation/pages/main_page.dart';
import '../../features/main/presentation/pages/splash_page.dart';
import '../../features/bible/presentation/pages/bible_page.dart';
import '../../features/bible/presentation/pages/book_chapters_page.dart';
import '../../features/bible/presentation/pages/chapter_content_page.dart';
import '../../features/churches/presentation/pages/churches_page.dart';
import '../../features/books/presentation/pages/books_page.dart';
import '../../features/account/presentation/pages/account_page.dart';
import '../../features/bible101/presentation/pages/bible101_page.dart';
import '../../features/music/presentation/pages/music_page.dart';
import '../../features/live_music/presentation/pages/live_music_page.dart';
import '../../features/concerts/presentation/pages/concerts_page.dart';
import '../../features/messages/presentation/pages/messages_page.dart';
import '../../features/messages/presentation/pages/message_detail_page.dart';

final routerProvider = Provider<GoRouter>((ref) {
  final authState = ref.watch(authStateProvider);
  
  return GoRouter(
    initialLocation: '/splash',
    redirect: (context, state) {
      return authState.when(
        data: (user) {
          final isLoggedIn = user != null;
          final isOnboardingComplete = true; // TODO: Check from storage
          
          print('Router redirect - isLoggedIn: $isLoggedIn, user: ${user?.email}, path: ${state.uri.path}');
          
          // If not logged in and not on auth pages, redirect to login
          if (!isLoggedIn && !state.uri.path.startsWith('/auth') && state.uri.path != '/splash') {
            print('Redirecting to login - not logged in');
            return '/auth/login';
          }
          
          // If logged in but onboarding not complete, redirect to onboarding
          if (isLoggedIn && !isOnboardingComplete && state.uri.path != '/onboarding') {
            print('Redirecting to onboarding');
            return '/onboarding';
          }
          
          // If logged in and on auth pages, redirect to main
          if (isLoggedIn && state.uri.path.startsWith('/auth')) {
            print('Redirecting to main - logged in on auth page');
            return '/main';
          }
          
          print('No redirect needed');
          return null;
        },
        loading: () {
          print('Router redirect - loading state');
          // While loading, stay on current page or go to splash
          if (state.uri.path == '/splash') {
            return null;
          }
          return '/splash';
        },
        error: (_, __) {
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
        builder: (context, state) {
          final tabParam = state.uri.queryParameters['tab'];
          final initialTab = tabParam != null ? int.tryParse(tabParam) ?? 0 : 0;
          return MainPage(initialTab: initialTab);
        },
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

          // Churches route
          GoRoute(
            path: 'churches',
            builder: (context, state) => const ChurchesPage(),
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
          ),

          // Bible 101 route
          GoRoute(
            path: 'bible101',
            builder: (context, state) => const Bible101Page(),
          ),

          // Music route
          GoRoute(
            path: 'music',
            builder: (context, state) => const MusicPage(),
          ),

          // Live Music route
          GoRoute(
            path: 'live-music',
            builder: (context, state) => const LiveMusicPage(),
          ),

          // Concerts route
          GoRoute(
            path: 'concerts',
            builder: (context, state) => const ConcertsPage(),
          ),

          // Messages routes
          GoRoute(
            path: 'messages',
            builder: (context, state) => const MessagesPage(),
          ),
          GoRoute(
            path: 'messages/:messageId',
            builder: (context, state) {
              final messageId = state.pathParameters['messageId']!;
              return MessageDetailPage(messageId: messageId);
            },
          ),
        ],
      ),
    ],
  );
});
