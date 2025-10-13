import 'package:flutter_dotenv/flutter_dotenv.dart';

class ApiConfig {
  // Get API URL from .env file
  static String get baseUrl {
    return dotenv.env['API_BASE_URL'] ?? 'https://prayer-production-6388.up.railway.app/api';
  }
  
  // Helper method to get the API URL
  static String getApiUrl() {
    return baseUrl;
  }
}
