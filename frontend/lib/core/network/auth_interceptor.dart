import 'package:dio/dio.dart';
import 'package:firebase_auth/firebase_auth.dart' as firebase_auth;

class AuthInterceptor extends Interceptor {
  final firebase_auth.FirebaseAuth _firebaseAuth;

  AuthInterceptor() : _firebaseAuth = firebase_auth.FirebaseAuth.instance;

  @override
  void onRequest(RequestOptions options, RequestInterceptorHandler handler) async {
    // Get Firebase ID token and add to requests
    final firebaseUser = _firebaseAuth.currentUser;
    if (firebaseUser != null) {
      try {
        final idToken = await firebaseUser.getIdToken();
        if (idToken != null) {
          options.headers['Authorization'] = 'Bearer $idToken';
        }
      } catch (e) {
        print('Error getting Firebase token: $e');
      }
    }

    handler.next(options);
  }

  @override
  void onError(DioException err, ErrorInterceptorHandler handler) async {
    // Handle 401 errors by refreshing Firebase token
    if (err.response?.statusCode == 401) {
      final firebaseUser = _firebaseAuth.currentUser;

      if (firebaseUser != null) {
        try {
          // Force refresh the Firebase token
          final idToken = await firebaseUser.getIdToken(true);

          if (idToken != null) {
            // Retry the original request with new token
            final newOptions = err.requestOptions.copyWith(
              headers: {
                ...err.requestOptions.headers,
                'Authorization': 'Bearer $idToken',
              },
            );

            final newResponse = await Dio().fetch(newOptions);
            handler.resolve(newResponse);
            return;
          }
        } catch (e) {
          print('Error refreshing Firebase token: $e');
          // Token refresh failed, let the error propagate
        }
      }
    }

    handler.next(err);
  }
}
