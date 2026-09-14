import 'package:flutter/foundation.dart'
    show kIsWeb, defaultTargetPlatform, TargetPlatform;
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:hive_flutter/hive_flutter.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:flutter_dotenv/flutter_dotenv.dart';

import 'core/config/app_flags.dart';
import 'core/router/app_router.dart';
import 'core/theme/app_theme.dart';
import 'core/di/injection.dart';
import 'core/config/firebase_config.dart';
import 'core/payments/revenuecat.dart';
import 'core/widgets/version_gate.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();

  // Load environment variables from config.env file
  // For web, we use config.env instead of .env (which doesn't copy reliably)
  // Note: No "assets/" prefix needed - Flutter automatically resolves from assets folder
  try {
    await dotenv.load(fileName: "config.env");
  } catch (e) {
    // config.env not found - fall back to .env or use defaults
    try {
      await dotenv.load(fileName: ".env");
    } catch (e2) {
      // Neither file found - this is OK when using --dart-define for web builds
      print('Note: env file not loaded. Using environment variables or defaults.');
    }
  }

  // Initialize Firebase. iOS must use its own app registration — the iOS
  // Firebase SDK rejects the web appId format and aborts on launch.
  final useIosConfig = !kIsWeb && defaultTargetPlatform == TargetPlatform.iOS;
  await Firebase.initializeApp(
    options: useIosConfig
        ? FirebaseOptions(
            apiKey: FirebaseConfig.iosConfig['apiKey']!,
            projectId: FirebaseConfig.iosConfig['projectId']!,
            storageBucket: FirebaseConfig.iosConfig['storageBucket']!,
            messagingSenderId: FirebaseConfig.iosConfig['messagingSenderId']!,
            appId: FirebaseConfig.iosConfig['appId']!,
            iosBundleId: FirebaseConfig.iosConfig['iosBundleId'],
            iosClientId: FirebaseConfig.iosConfig['iosClientId'],
          )
        : FirebaseOptions(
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

  // Initialize RevenueCat for purchases/subscriptions — skipped while the
  // app is free (see app_flags.dart)
  if (monetizationEnabled) {
    await RevenueCatService.initialize();
  }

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
      themeMode: ThemeMode.light,
      routerConfig: router,
      debugShowCheckedModeBanner: false,
      builder: (context, child) => VersionGate(child: child ?? const SizedBox()),
    );
  }
}
