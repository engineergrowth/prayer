import 'package:dio/dio.dart';

class ApiClient {
  final Dio _dio;
  
  ApiClient(this._dio);
  
  // Auth endpoints
  Future<Response> login(String email, String password) async {
    return _dio.post('http://localhost:5000/api/auth/login', data: {
      'email': email,
      'password': password,
    });
  }
  
  Future<Response> register(String email, String password, String displayName) async {
    return _dio.post('http://localhost:5000/api/auth/register', data: {
      'email': email,
      'password': password,
      'displayName': displayName,
    });
  }
  
  Future<Response> refreshToken(String refreshToken) async {
    return _dio.post('/auth/refresh', data: {
      'refreshToken': refreshToken,
    });
  }
  
  Future<Response> logout() async {
    return _dio.post('/auth/logout');
  }
  
  // User endpoints
  Future<Response> getMe() async {
    return _dio.get('/me');
  }
  
  Future<Response> updatePreferences(Map<String, dynamic> preferences) async {
    return _dio.patch('/me/preferences', data: preferences);
  }
  
  // Reflection endpoints
  Future<Response> createReflection(String text, {String? mood}) async {
    return _dio.post('/reflect/entries', data: {
      'text': text,
      if (mood != null) 'mood': mood,
    });
  }
  
  Future<Response> getReflections({int page = 1, int limit = 20}) async {
    return _dio.get('/reflect/entries', queryParameters: {
      'page': page,
      'limit': limit,
    });
  }
  
  Future<Response> deleteReflection(String id) async {
    return _dio.delete('/reflect/entries/$id');
  }
  
  // Prayer endpoints
  Future<Response> getNextPrayerTask() async {
    return _dio.get('/prayer/tasks/next');
  }
  
  Future<Response> completePrayerMatch(String matchId) async {
    return _dio.post('/prayer/matches/$matchId/complete');
  }
  
  Future<Response> createPrayerRequest(String title, {String? details}) async {
    return _dio.post('/prayer/requests', data: {
      'title': title,
      if (details != null) 'details': details,
    });
  }
  
  Future<Response> getPrayerRequests({int page = 1, int limit = 20, bool mine = false}) async {
    return _dio.get('/prayer/requests', queryParameters: {
      'page': page,
      'limit': limit,
      'mine': mine,
      '_t': DateTime.now().millisecondsSinceEpoch, // Cache busting
    });
  }
  
  Future<Response> getMyPrayerMatches({int page = 1, int limit = 20}) async {
    return _dio.get('/prayer/matches/mine', queryParameters: {
      'page': page,
      'limit': limit,
    });
  }
  
  Future<Response> reportPrayerRequest(String requestId, String reason, {String? description}) async {
    return _dio.post('/prayer/report', data: {
      'requestId': requestId,
      'reason': reason,
      if (description != null) 'description': description,
    });
  }
  
  Future<Response> getPrayerMessages() async {
    return _dio.get('/prayer/requests/messages', queryParameters: {
      '_t': DateTime.now().millisecondsSinceEpoch, // Cache busting
    });
  }
  
  // Church endpoints
  Future<Response> getChurches({int page = 1, int limit = 20}) async {
    return _dio.get('/churches', queryParameters: {
      'page': page,
      'limit': limit,
    });
  }
  
  Future<Response> getChurch(String id) async {
    return _dio.get('/churches/$id');
  }
  
  Future<Response> getChurchSermons(String churchId, {int page = 1, int limit = 20}) async {
    return _dio.get('/churches/$churchId/sermons', queryParameters: {
      'page': page,
      'limit': limit,
    });
  }
  
  // Sermon endpoints
  Future<Response> getUpcomingSermons({int page = 1, int limit = 20}) async {
    return _dio.get('/sermons/upcoming', queryParameters: {
      'page': page,
      'limit': limit,
    });
  }
  
  Future<Response> getPastSermons({int page = 1, int limit = 20}) async {
    return _dio.get('/sermons/past', queryParameters: {
      'page': page,
      'limit': limit,
    });
  }
  
  // Bible endpoints
  Future<Response> getVerseOfDay() async {
    return _dio.get('/bible/vod');
  }
  
  Future<Response> getBiblePassage(String reference) async {
    return _dio.get('/bible/passage', queryParameters: {
      'ref': reference,
    });
  }
  
  // Skip prayer request
  Future<Response> skipPrayerRequest(String requestId) async {
    return _dio.post('/prayer/skip', data: {
      'requestId': requestId,
    });
  }

  Future<Response> cancelPrayerMatch(String matchId) async {
    return _dio.post('/prayer/matches/$matchId/cancel');
  }

  Future<Response> getPrayerLimits() async {
    return _dio.get('/prayer/limits');
  }
}
