import 'package:dio/dio.dart';
import '../storage/secure_storage_service.dart';

class AuthInterceptor extends Interceptor {
  final SecureStorageService _secureStorage;
  
  AuthInterceptor(this._secureStorage);
  
  @override
  void onRequest(RequestOptions options, RequestInterceptorHandler handler) async {
    // Add access token to requests
    final accessToken = await _secureStorage.getAccessToken();
    if (accessToken != null) {
      options.headers['Authorization'] = 'Bearer $accessToken';
    }
    
    handler.next(options);
  }
  
  @override
  void onError(DioException err, ErrorInterceptorHandler handler) async {
    // Handle 401 errors by attempting token refresh
    if (err.response?.statusCode == 401) {
      final refreshToken = await _secureStorage.getRefreshToken();
      
      if (refreshToken != null) {
        try {
          // Attempt to refresh the token
          final dio = Dio();
          final response = await dio.post(
            '${err.requestOptions.baseUrl}/auth/refresh',
            data: {'refreshToken': refreshToken},
          );
          
          if (response.statusCode == 200) {
            final data = response.data;
            await _secureStorage.saveTokens(
              data['accessToken'],
              data['refreshToken'],
            );
            
            // Retry the original request with new token
            final newOptions = err.requestOptions.copyWith(
              headers: {
                ...err.requestOptions.headers,
                'Authorization': 'Bearer ${data['accessToken']}',
              },
            );
            
            final newResponse = await Dio().fetch(newOptions);
            handler.resolve(newResponse);
            return;
          }
        } catch (e) {
          // Refresh failed, clear tokens and redirect to login
          await _secureStorage.clearTokens();
        }
      }
    }
    
    handler.next(err);
  }
}
