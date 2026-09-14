import 'dart:convert';
import 'dart:math';

import 'package:crypto/crypto.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:firebase_auth/firebase_auth.dart' as firebase_auth;
import 'package:google_sign_in/google_sign_in.dart';
import 'package:flutter/foundation.dart'
    show kIsWeb, defaultTargetPlatform, TargetPlatform;
import 'package:dio/dio.dart';
import 'package:get_it/get_it.dart';
import 'package:sign_in_with_apple/sign_in_with_apple.dart';

import '../config/app_flags.dart';
import '../config/firebase_config.dart';
import '../models/user.dart';
import '../network/api_client.dart';
import '../storage/secure_storage_service.dart';
import '../payments/revenuecat.dart';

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

      // Note: Photo URL from Google is available in firebaseUser.photoURL
      // but we're not saving it to avoid additional API calls
      // If you want to save it, implement the updateProfile method properly
    } catch (e) {
      print('Sync error: $e');
      state = AsyncValue.error(e, StackTrace.current);
    }
  }

  // Check if user needs to complete profile
  Future<bool> needsProfileCompletion() async {
    try {
      final response = await _apiClient.getMe();
      final profile = response.data['profile'];

      print('DEBUG - Profile data: $profile');

      if (profile == null) {
        print('DEBUG - Profile is null, needs completion');
        return true;
      }

      // Check if required fields are filled (only firstName, country, and city required)
      final firstName = profile['firstName'];
      final country = profile['country'];
      final city = profile['city'];

      print('DEBUG - firstName: $firstName, country: $country, city: $city');

      final needsCompletion = firstName == null || firstName.toString().isEmpty ||
             country == null || country.toString().isEmpty ||
             city == null || city.toString().isEmpty;

      print('DEBUG - Needs profile completion: $needsCompletion');

      return needsCompletion;
    } catch (e) {
      print('Error checking profile completion: $e');
      return false; // Don't block if there's an error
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

  Future<void> signInWithGoogle() async {
    try {
      state = const AsyncValue.loading();
      firebase_auth.UserCredential userCredential;
      if (kIsWeb) {
        // On web, use Firebase popup flow to avoid People API calls
        final provider = firebase_auth.GoogleAuthProvider();
        provider.addScope('email');
        userCredential = await _firebaseAuth.signInWithPopup(provider);
      } else {
        // Mobile: use google_sign_in to obtain tokens
        final GoogleSignIn googleSignIn = GoogleSignIn(
        // iOS reads the client ID from GoogleService-Info.plist only when it's
        // bundled by Xcode; we pass it explicitly instead.
        clientId: !kIsWeb && defaultTargetPlatform == TargetPlatform.iOS
            ? FirebaseConfig.iosConfig['iosClientId']
            : null,
      );
        final GoogleSignInAccount? googleUser = await googleSignIn.signIn();
        if (googleUser == null) {
          state = const AsyncValue.data(null);
          return;
        }
        final GoogleSignInAuthentication googleAuth = await googleUser.authentication;
        final credential = firebase_auth.GoogleAuthProvider.credential(
          accessToken: googleAuth.accessToken,
          idToken: googleAuth.idToken,
        );
        userCredential = await _firebaseAuth.signInWithCredential(credential);
      }

      if (userCredential.user == null) {
        throw Exception('Google sign-in failed: No user returned');
      }

      await _syncUserWithBackend(userCredential.user!);

      print('Google sign-in successful: ${userCredential.user!.email}');
    } on firebase_auth.FirebaseAuthException catch (e) {
      print('Firebase auth error: ${e.code} - ${e.message}');

      // Handle specific Firebase auth errors
      String errorMessage;
      switch (e.code) {
        case 'account-exists-with-different-credential':
          errorMessage = 'An account already exists with this email using a different sign-in method.';
          break;
        case 'invalid-credential':
          errorMessage = 'The credential is invalid or expired. Please try again.';
          break;
        case 'operation-not-allowed':
          errorMessage = 'Google sign-in is not enabled. Please contact support.';
          break;
        case 'user-disabled':
          errorMessage = 'This account has been disabled. Please contact support.';
          break;
        case 'user-not-found':
          errorMessage = 'No account found. Please sign up first.';
          break;
        case 'network-request-failed':
          errorMessage = 'Network error. Please check your internet connection.';
          break;
        default:
          errorMessage = 'Sign-in failed: ${e.message ?? "Unknown error"}';
      }

      state = AsyncValue.error(errorMessage, StackTrace.current);
      throw Exception(errorMessage);
    } catch (e) {
      print('Google sign-in error: $e');

      // Handle other errors (network, platform, etc.)
      String errorMessage = 'Google sign-in failed. Please try again.';

      if (e.toString().contains('network') || e.toString().contains('SocketException')) {
        errorMessage = 'Network error. Please check your internet connection.';
      } else if (e.toString().contains('PlatformException')) {
        if (e.toString().contains('sign_in_failed')) {
          errorMessage = 'Google Play Services is not available. Please update Google Play Services.';
        } else if (e.toString().contains('sign_in_canceled')) {
          // User canceled - just return without error
          state = const AsyncValue.data(null);
          return;
        }
      }

      state = AsyncValue.error(errorMessage, StackTrace.current);
      throw Exception(errorMessage);
    }
  }

  Future<void> signInWithApple() async {
    if (kIsWeb) {
      state = const AsyncValue.data(null);
      throw Exception('Apple sign-in is not supported on web.');
    }
    try {
      state = const AsyncValue.loading();

      final rawNonce = _generateNonce();
      final nonce = _sha256OfString(rawNonce);

      final appleCredential = await SignInWithApple.getAppleIDCredential(
        scopes: const [
          AppleIDAuthorizationScopes.email,
          AppleIDAuthorizationScopes.fullName,
        ],
        nonce: nonce,
      );

      final oauthCredential = firebase_auth.OAuthProvider('apple.com').credential(
        idToken: appleCredential.identityToken,
        rawNonce: rawNonce,
      );

      final userCredential = await _firebaseAuth.signInWithCredential(oauthCredential);
      final firebaseUser = userCredential.user;

      if (firebaseUser == null) {
        throw Exception('Apple sign-in failed: No user returned');
      }

      if ((appleCredential.givenName?.isNotEmpty ?? false) ||
          (appleCredential.familyName?.isNotEmpty ?? false)) {
        final displayName = '${appleCredential.givenName ?? ''} ${appleCredential.familyName ?? ''}'.trim();
        if (displayName.isNotEmpty && firebaseUser.displayName != displayName) {
          await firebaseUser.updateDisplayName(displayName);
        }
      }

      await _syncUserWithBackend(firebaseUser);
    } on SignInWithAppleAuthorizationException catch (e) {
      if (e.code == AuthorizationErrorCode.canceled) {
        state = const AsyncValue.data(null);
        return;
      }
      final message = e.message ?? 'Apple sign-in failed. Please try again.';
      state = AsyncValue.error(message, StackTrace.current);
      throw Exception(message);
    } on SignInWithAppleNotSupportedException {
      const errorMessage = 'Sign in with Apple is not supported on this device.';
      state = const AsyncValue.error(errorMessage, StackTrace.empty);
      throw Exception(errorMessage);
    } catch (e) {
      print('Apple sign-in error: $e');
      const errorMessage = 'Apple sign-in failed. Please try again.';
      state = const AsyncValue.error(errorMessage, StackTrace.empty);
      throw Exception(errorMessage);
    }
  }

  Future<void> logout() async {
    try {
      // Sign out from Firebase
      await _firebaseAuth.signOut();

      // Sign out from Google (if they signed in with Google)
      final GoogleSignIn googleSignIn = GoogleSignIn(
        // iOS reads the client ID from GoogleService-Info.plist only when it's
        // bundled by Xcode; we pass it explicitly instead.
        clientId: !kIsWeb && defaultTargetPlatform == TargetPlatform.iOS
            ? FirebaseConfig.iosConfig['iosClientId']
            : null,
      );
      if (await googleSignIn.isSignedIn()) {
        await googleSignIn.signOut();
      }

      // Sign out from RevenueCat (no-op while the app is free)
      if (monetizationEnabled) {
        await RevenueCatService.logoutUser();
      }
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
  String _generateNonce([int length = 32]) {
    const charset = '0123456789ABCDEFGHIJKLMNOPQRSTUVXYZabcdefghijklmnopqrstuvwxyz-._';
    final random = Random.secure();
    return List.generate(length, (_) => charset[random.nextInt(charset.length)]).join();
  }

  String _sha256OfString(String input) {
    final bytes = utf8.encode(input);
    final digest = sha256.convert(bytes);
    return digest.toString();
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
