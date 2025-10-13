import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:hive_flutter/hive_flutter.dart';
import 'package:go_router/go_router.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:flutter_dotenv/flutter_dotenv.dart';

import 'core/router/app_router.dart';
import 'core/theme/app_theme.dart';
import 'core/di/injection.dart';
import 'core/config/firebase_config.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();

  // Load environment variables from .env file
  await dotenv.load(fileName: ".env");

  // Initialize Firebase
  await Firebase.initializeApp(
    options: FirebaseOptions(
      apiKey: FirebaseConfig.firebaseConfig['apiKey']!,
      authDomain: FirebaseConfig.firebaseConfig['authDomain']!,
      projectId: FirebaseConfig.firebaseConfig['projectId']!,
      storageBucket: FirebaseConfig.firebaseConfig['storageBucket']!,
      messagingSenderId: FirebaseConfig.firebaseConfig['messagingSenderId']!,
      appId: FirebaseConfig.firebaseConfig['appId']!,
      measurementId: FirebaseConfig.firebaseConfig['measurementId'],
    ),
  );

  // Initialize Hive for local storage
  await Hive.initFlutter();

  // Initialize dependency injection
  await setupDependencies();

  runApp(
    const ProviderScope(
      child: PrayerApp(),
    ),
  );
}

class PrayerApp extends ConsumerWidget {
  const PrayerApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final router = ref.watch(routerProvider);
    
    return MaterialApp.router(
      title: 'Christ Growth',
      theme: AppTheme.lightTheme,
      darkTheme: AppTheme.darkTheme,
      themeMode: ThemeMode.system,
      routerConfig: router,
      debugShowCheckedModeBanner: false,
    );
  }
}
