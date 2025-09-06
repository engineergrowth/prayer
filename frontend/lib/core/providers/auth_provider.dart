import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:dio/dio.dart';
import 'package:get_it/get_it.dart';

import '../models/user.dart';
import '../network/api_client.dart';
import '../storage/secure_storage_service.dart';

final authStateProvider = StateNotifierProvider<AuthNotifier, AsyncValue<User?>>((ref) {
  return AuthNotifier(ref);
});

class AuthNotifier extends StateNotifier<AsyncValue<User?>> {
  final Ref _ref;
  late final ApiClient _apiClient;
  late final SecureStorageService _secureStorage;
  
  AuthNotifier(this._ref) : super(const AsyncValue.loading()) {
    _apiClient = _ref.read(apiClientProvider);
    _secureStorage = _ref.read(secureStorageProvider);
    _checkAuthStatus();
  }
  
  Future<void> _checkAuthStatus() async {
    try {
      final hasTokens = await _secureStorage.hasTokens();
      if (hasTokens) {
        try {
          final response = await _apiClient.getMe();
          final user = User.fromJson(response.data['user']);
          state = AsyncValue.data(user);
        } catch (e) {
          // If getMe fails, clear tokens and set user to null
          await _secureStorage.clearTokens();
          state = const AsyncValue.data(null);
        }
      } else {
        state = const AsyncValue.data(null);
      }
    } catch (e) {
      state = const AsyncValue.data(null);
    }
  }
  
  Future<void> login(String email, String password) async {
    try {
      state = const AsyncValue.loading();
      final response = await _apiClient.login(email, password);
      final authResponse = AuthResponse.fromJson(response.data);
      
      print('Login successful, saving tokens...');
      await _secureStorage.saveTokens(
        authResponse.accessToken,
        authResponse.refreshToken,
      );
      
      print('Tokens saved, updating state...');
      // Ensure state is updated before returning
      state = AsyncValue.data(authResponse.user);
      
      print('Auth state updated: ${authResponse.user.email}');
      
      // Small delay to ensure state propagation
      await Future.delayed(const Duration(milliseconds: 100));
    } catch (e) {
      print('Login error: $e');
      state = AsyncValue.error(e, StackTrace.current);
      rethrow;
    }
  }
  
  Future<void> register(String email, String password, String displayName) async {
    try {
      state = const AsyncValue.loading();
      final response = await _apiClient.register(email, password, displayName);
      final authResponse = AuthResponse.fromJson(response.data);
      
      print('Register successful, saving tokens...');
      await _secureStorage.saveTokens(
        authResponse.accessToken,
        authResponse.refreshToken,
      );
      
      print('Tokens saved, updating state...');
      // Ensure state is updated before returning
      state = AsyncValue.data(authResponse.user);
      
      print('Auth state updated: ${authResponse.user.email}');
      
      // Small delay to ensure state propagation
      await Future.delayed(const Duration(milliseconds: 100));
    } catch (e) {
      print('Register error: $e');
      state = AsyncValue.error(e, StackTrace.current);
      rethrow;
    }
  }
  
  Future<void> logout() async {
    try {
      await _apiClient.logout();
    } catch (e) {
      // Ignore logout errors
    } finally {
      await _secureStorage.clearTokens();
      state = const AsyncValue.data(null);
    }
  }
  
  Future<void> refreshUser() async {
    try {
      final response = await _apiClient.getMe();
      final user = User.fromJson(response.data['user']);
      state = AsyncValue.data(user);
    } catch (e) {
      state = AsyncValue.error(e, StackTrace.current);
    }
  }
}

// Providers for dependencies
final apiClientProvider = Provider<ApiClient>((ref) {
  return ApiClient(ref.read(dioProvider));
});

final dioProvider = Provider<Dio>((ref) {
  return ref.read(getItProvider).get<Dio>();
});

final getItProvider = Provider<GetIt>((ref) {
  return GetIt.instance;
});

final secureStorageProvider = Provider<SecureStorageService>((ref) {
  return ref.read(getItProvider).get<SecureStorageService>();
});
