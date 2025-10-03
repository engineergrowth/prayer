import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:firebase_auth/firebase_auth.dart' as firebase_auth;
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
  late final firebase_auth.FirebaseAuth _firebaseAuth;

  AuthNotifier(this._ref) : super(const AsyncValue.loading()) {
    _apiClient = _ref.read(apiClientProvider);
    _secureStorage = _ref.read(secureStorageProvider);
    _firebaseAuth = firebase_auth.FirebaseAuth.instance;
    _checkAuthStatus();
  }

  Future<void> _checkAuthStatus() async {
    try {
      final firebaseUser = _firebaseAuth.currentUser;
      if (firebaseUser != null) {
        // User is logged in with Firebase, sync with backend
        await _syncUserWithBackend(firebaseUser);
      } else {
        state = const AsyncValue.data(null);
      }
    } catch (e) {
      print('Auth check error: $e');
      state = const AsyncValue.data(null);
    }
  }

  Future<void> _syncUserWithBackend(firebase_auth.User firebaseUser) async {
    try {
      // Get Firebase ID token
      final idToken = await firebaseUser.getIdToken();
      if (idToken == null) {
        state = const AsyncValue.data(null);
        return;
      }

      // Save Firebase token
      await _secureStorage.saveTokens(idToken, '');

      // Sync with backend
      final response = await _apiClient.syncFirebaseUser(
        displayName: firebaseUser.displayName,
      );

      final user = User.fromJson(response.data['user']);
      state = AsyncValue.data(user);
    } catch (e) {
      print('Sync error: $e');
      state = AsyncValue.error(e, StackTrace.current);
    }
  }

  Future<void> login(String email, String password) async {
    try {
      state = const AsyncValue.loading();

      // Sign in with Firebase
      final credential = await _firebaseAuth.signInWithEmailAndPassword(
        email: email,
        password: password,
      );

      if (credential.user == null) {
        throw Exception('Login failed: No user returned');
      }

      // Sync with backend
      await _syncUserWithBackend(credential.user!);

      print('Login successful: ${credential.user!.email}');
    } catch (e) {
      print('Login error: $e');
      state = AsyncValue.error(e, StackTrace.current);
      rethrow;
    }
  }

  Future<void> register(String email, String password, String displayName) async {
    try {
      state = const AsyncValue.loading();

      // Create user in Firebase
      final credential = await _firebaseAuth.createUserWithEmailAndPassword(
        email: email,
        password: password,
      );

      if (credential.user == null) {
        throw Exception('Registration failed: No user returned');
      }

      // Update display name in Firebase
      await credential.user!.updateDisplayName(displayName);

      // Sync with backend (this creates the user in our database)
      await _syncUserWithBackend(credential.user!);

      print('Registration successful: ${credential.user!.email}');
    } catch (e) {
      print('Register error: $e');
      state = AsyncValue.error(e, StackTrace.current);
      rethrow;
    }
  }

  Future<void> logout() async {
    try {
      await _firebaseAuth.signOut();
    } catch (e) {
      print('Logout error: $e');
    } finally {
      await _secureStorage.clearTokens();
      state = const AsyncValue.data(null);
    }
  }

  Future<void> refreshUser() async {
    try {
      final firebaseUser = _firebaseAuth.currentUser;
      if (firebaseUser != null) {
        // Refresh Firebase token
        await firebaseUser.reload();
        await _syncUserWithBackend(firebaseUser);
      } else {
        state = const AsyncValue.data(null);
      }
    } catch (e) {
      print('Refresh error: $e');
      state = AsyncValue.error(e, StackTrace.current);
    }
  }

  // Get current Firebase ID token
  Future<String?> getFirebaseToken() async {
    try {
      final firebaseUser = _firebaseAuth.currentUser;
      if (firebaseUser != null) {
        return await firebaseUser.getIdToken();
      }
      return null;
    } catch (e) {
      print('Get token error: $e');
      return null;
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
