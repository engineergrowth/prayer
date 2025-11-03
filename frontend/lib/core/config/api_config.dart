import 'package:flutter_dotenv/flutter_dotenv.dart';

class ApiConfig {
  // Get API URL from .env file or fallback
  static String get baseUrl {
    try {
      // Try to get from dotenv, but handle NotInitializedError
      final envValue = dotenv.env['API_BASE_URL'];
      if (envValue != null && envValue.isNotEmpty) {
        return envValue;
      }
    } catch (e) {
      // dotenv not initialized or error accessing it
      // Fall through to default
    }
    // Default fallback URL
    return 'https://prayer-production-6388.up.railway.app/api';
  }
  
  // Helper method to get the API URL
  static String getApiUrl() {
    return baseUrl;
  }
}
