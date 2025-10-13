class ApiConfig {
  // Development: Railway API for testing with live data
  // Production: Railway API URL for mobile app
  static const String _baseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'https://your-railway-domain.railway.app/api', // Replace with your actual Railway URL
  );
  
  static String get baseUrl => _baseUrl;
  
  // Helper method to get the API URL
  static String getApiUrl() {
    return _baseUrl;
  }
  
  // For mobile app builds, you'll set API_BASE_URL to your Railway URL
  // Example: flutter build apk --dart-define=API_BASE_URL=https://your-railway-domain.railway.app/api
}
