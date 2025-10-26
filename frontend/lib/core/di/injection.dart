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
import '../../features/music/data/music_service.dart';
import '../../features/live_music/data/live_music_service.dart';
import '../../features/messages/data/messages_service.dart';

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
  // Don't throw on 429 (rate limit) - we want to handle them
  return status != null && status < 500;
};
  
  // Add auth interceptor
  dio.interceptors.add(AuthInterceptor());
  
  getIt.registerSingleton<Dio>(dio);
  getIt.registerLazySingleton<ApiClient>(() => ApiClient(getIt<Dio>()));

  // Feature services
  getIt.registerLazySingleton<BibleService>(() => BibleService(getIt<ApiClient>()));
  getIt.registerLazySingleton<VerseNotesService>(() => VerseNotesService(getIt<ApiClient>()));
  getIt.registerLazySingleton<BooksService>(() => BooksService(getIt<ApiClient>()));
  getIt.registerLazySingleton<MusicService>(() => MusicService(getIt<ApiClient>()));
  getIt.registerLazySingleton<LiveMusicService>(() => LiveMusicService(getIt<ApiClient>()));
  getIt.registerLazySingleton<MessagesService>(() => MessagesService(getIt<ApiClient>()));
}
