import 'package:dio/dio.dart';

class ApiClient {
  final Dio _dio;
  
  ApiClient(this._dio);
  
  // Auth endpoints
  Future<Response> syncFirebaseUser({String? displayName}) async {
    return _dio.post('/auth/sync', data: {
      if (displayName != null) 'displayName': displayName,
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
  Future<Response> createReflection(String text) async {
    return _dio.post('/reflect/entries', data: {
      'text': text,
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

  Future<Response> getReflectionStats() async {
    return _dio.get('/reflect/stats');
  }

  Future<Response> getDeepDive(String reflectionId) async {
    return _dio.post('/reflect/entries/$reflectionId/deep-dive');
  }

  // Prayer endpoints
  Future<Response> getNextPrayerTask() async {
    return _dio.get('/prayer/tasks/next');
  }
  
  Future<Response> completePrayerMatch(String matchId, {String? message}) async {
    return _dio.post('/prayer/matches/$matchId/complete', data: {
      if (message != null && message.isNotEmpty) 'message': message,
    });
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
  Future<Response> getBibleVersions() async {
    return _dio.get('/bible/versions');
  }

  Future<Response> getBibleBooks() async {
    return _dio.get('/bible/books');
  }

  Future<Response> getBookChapters(String bookId) async {
    return _dio.get('/bible/books/$bookId/chapters');
  }

  Future<Response> getChapterContent(String chapterId) async {
    return _dio.get('/bible/chapters/$chapterId');
  }

  Future<Response> updateBibleVersion(String version) async {
    return _dio.patch('/me/preferences', data: {
      'bibleTranslation': version,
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

  Future<Response> deletePrayerRequest(String id) async {
    return _dio.delete('/prayer/requests/$id');
  }
  
  // Books endpoints
  Future<Response> getBooks() async {
    return _dio.get('/books');
  }

  Future<Response> getFeaturedBooks() async {
    return _dio.get('/books', queryParameters: {
      'featured': 'true',
    });
  }

  // Music endpoints
  Future<Response> getMusic({String? sort}) async {
    return _dio.get('/music', queryParameters: {
      if (sort != null) 'sort': sort,
    });
  }

  Future<Response> getFeaturedMusic({String? sort}) async {
    return _dio.get('/music', queryParameters: {
      'featured': 'true',
      if (sort != null) 'sort': sort,
    });
  }

  Future<Response> likeMusic(String musicId) async {
    return _dio.post('/music/$musicId/like');
  }

  Future<Response> unlikeMusic(String musicId) async {
    return _dio.delete('/music/$musicId/like');
  }

  Future<Response> searchMusic(String query, {String? sort}) async {
    return _dio.get('/music/search', queryParameters: {
      'q': query,
      if (sort != null) 'sort': sort,
    });
  }

  // Live Music endpoints
  Future<Response> getLiveMusic({String? sort}) async {
    return _dio.get('/live-music', queryParameters: {
      if (sort != null) 'sort': sort,
    });
  }

  Future<Response> getFeaturedLiveMusic({String? sort}) async {
    return _dio.get('/live-music', queryParameters: {
      'featured': 'true',
      if (sort != null) 'sort': sort,
    });
  }

  Future<Response> likeLiveMusic(String musicId) async {
    return _dio.post('/live-music/$musicId/like');
  }

  Future<Response> unlikeLiveMusic(String musicId) async {
    return _dio.delete('/live-music/$musicId/like');
  }

  Future<Response> searchLiveMusic(String query, {String? sort}) async {
    return _dio.get('/live-music/search', queryParameters: {
      'q': query,
      if (sort != null) 'sort': sort,
    });
  }

  // Verse Notes endpoints
  Future<Response> getVerseNotes({String? chapterId}) async {
    return _dio.get('/verse-notes', queryParameters: chapterId != null ? {'chapterId': chapterId} : null);
  }

  Future<Response> createVerseNote({
    required String verseRef,
    required String verseText,
    required String note,
  }) async {
    return _dio.post('/verse-notes', data: {
      'verseRef': verseRef,
      'verseText': verseText,
      'note': note,
    });
  }

  Future<Response> updateVerseNote(String id, String note) async {
    return _dio.patch('/verse-notes/$id', data: {'note': note});
  }

  Future<Response> deleteVerseNote(String id) async {
    return _dio.delete('/verse-notes/$id');
  }

  // Bible Companion endpoints
  Future<Response> askBibleCompanion({
    required String verseRef,
    required String verseText,
    required String question,
  }) async {
    return _dio.post('/bible/companion', data: {
      'verseRef': verseRef,
      'verseText': verseText,
      'question': question,
    });
  }

  // Concert endpoints
  Future<Response> getConcerts() async {
    return _dio.get('/concerts');
  }

  Future<Response> getFeaturedConcerts() async {
    return _dio.get('/concerts', queryParameters: {
      'featured': 'true',
    });
  }

  // Messages endpoints
  Future<Response> getMessages() async {
    return _dio.get('/messages');
  }

  Future<Response> getMessage(String messageId) async {
    return _dio.get('/messages/$messageId');
  }

  Future<Response> likeMessage(String messageId) async {
    return _dio.post('/messages/$messageId/like');
  }

  Future<Response> unlikeMessage(String messageId) async {
    return _dio.delete('/messages/$messageId/like');
  }

  Future<Response> postComment(String messageId, String content) async {
    return _dio.post('/messages/$messageId/comments', data: {
      'content': content,
    });
  }
}
