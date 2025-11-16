import 'package:get_it/get_it.dart';
import 'package:dio/dio.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../network/api_client.dart';
import '../network/auth_interceptor.dart';
import '../storage/secure_storage_service.dart';
import '../storage/preferences_service.dart';
import '../config/api_config.dart';
import '../../features/bible/data/bible_service.dart';
import '../../features/bible/data/verse_notes_service.dart';
import '../../features/books/data/books_service.dart';
import '../../features/verse_of_day/data/verse_of_day_service.dart';

final getIt = GetIt.instance;

Future<void> setupDependencies() async {
  // External dependencies
  final sharedPreferences = await SharedPreferences.getInstance();
  getIt.registerSingleton<SharedPreferences>(sharedPreferences);

  getIt.registerSingleton<FlutterSecureStorage>(
    const FlutterSecureStorage(
      aOptions: AndroidOptions(
        encryptedSharedPreferences: true,
      ),
      iOptions: IOSOptions(
        accessibility: KeychainAccessibility.first_unlock_this_device,
      ),
    ),
  );

  // Services
  getIt.registerLazySingleton<SecureStorageService>(
    () => SecureStorageService(getIt<FlutterSecureStorage>()),
  );

  getIt.registerLazySingleton<PreferencesService>(
    () => PreferencesService(getIt<SharedPreferences>()),
  );

  // Network
  final dio = Dio();
  dio.options.baseUrl = ApiConfig.getApiUrl();
  dio.options.connectTimeout = const Duration(seconds: 30);
  dio.options.receiveTimeout = const Duration(seconds: 30);
  dio.options.validateStatus = (status) {
    // Treat 4xx as errors so moderation 400s throw; keep 429 as handled
    if (status == null) return false;
    if (status == 429) return true; // allow caller to read structured payload
    return status < 400; // throw on 400–499 to trigger catch paths
  };

  // Add auth interceptor
  dio.interceptors.add(AuthInterceptor());

  getIt.registerSingleton<Dio>(dio);
  getIt.registerLazySingleton<ApiClient>(() => ApiClient(getIt<Dio>()));

  // Feature services
  getIt.registerLazySingleton<BibleService>(
      () => BibleService(getIt<ApiClient>()));
  getIt.registerLazySingleton<VerseNotesService>(
      () => VerseNotesService(getIt<ApiClient>()));
  getIt.registerLazySingleton<BooksService>(
      () => BooksService(getIt<ApiClient>()));
  getIt.registerLazySingleton<VerseOfDayService>(
      () => VerseOfDayService(getIt<ApiClient>()));
}
