import 'package:dio/dio.dart';

class ApiClient {
  final Dio _dio;

  ApiClient(this._dio);

  // Generic HTTP methods
  Future<Response> get(String path, {Map<String, dynamic>? queryParameters}) async {
    return _dio.get(path, queryParameters: queryParameters);
  }

  Future<Response> post(String path, {dynamic data}) async {
    return _dio.post(path, data: data);
  }

  Future<Response> patch(String path, {dynamic data}) async {
    return _dio.patch(path, data: data);
  }

  Future<Response> delete(String path) async {
    return _dio.delete(path);
  }

  // App endpoints
  Future<Response> getAppVersion() async {
    return _dio.get('/app/version');
  }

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

  Future<Response> deleteAccount() async {
    return _dio.delete('/me');
  }

  Future<Response> updatePreferences(Map<String, dynamic> preferences) async {
    return _dio.patch('/me/preferences', data: preferences);
  }

  Future<Response> updateProfile({
    String? firstName,
    String? lastName,
    String? city,
    String? state,
    String? country,
    String? referredByInfluencerId,
  }) async {
    return _dio.patch('/me/profile', data: {
      if (firstName != null) 'firstName': firstName,
      if (lastName != null) 'lastName': lastName,
      if (city != null) 'city': city,
      if (state != null) 'state': state,
      if (country != null) 'country': country,
      if (referredByInfluencerId != null) 'referredByInfluencerId': referredByInfluencerId,
    });
  }

  // Whitelist check
  Future<Response> checkWhitelist() async {
    return _dio.get('/whitelist/check');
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

  // Prayer endpoints
  Future<Response> getNextPrayerTask() async {
    return _dio.get('/prayer/tasks/next');
  }

  Future<Response> completePrayerMatch(String matchId,
      {String? message}) async {
    return _dio.post('/prayer/matches/$matchId/complete', data: {
      if (message != null && message.isNotEmpty) 'message': message,
    });
  }

  Future<Response> createPrayerRequest(
      {required String details, String? title}) async {
    final payload = <String, dynamic>{
      'details': details,
    };

    if (title != null && title.trim().isNotEmpty) {
      payload['title'] = title.trim();
    }

    return _dio.post('/prayer/requests', data: payload);
  }

  Future<Response> getPrayerMessages() async {
    return _dio.get('/prayer/requests/messages');
  }

  Future<Response> markPrayerMessageSeen(String matchId) async {
    return _dio.post('/prayer/messages/$matchId/seen');
  }

  Future<Response> getPrayerRequests(
      {int page = 1, int limit = 20, bool mine = false}) async {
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

  Future<Response> reportPrayerRequest(String requestId, String reason,
      {String? description}) async {
    return _dio.post('/prayer/report', data: {
      'requestId': requestId,
      'reason': reason,
      if (description != null) 'description': description,
    });
  }

  Future<Response> reportPrayerMessage(String matchId, String reason,
      {String? description}) async {
    return _dio.post('/prayer/messages/$matchId/report', data: {
      'reason': reason,
      if (description != null) 'description': description,
    });
  }

  Future<Response> getPrayerTestimonys() async {
    return _dio.get('/prayer/requests/testimonys', queryParameters: {
      '_t': DateTime.now().millisecondsSinceEpoch, // Cache busting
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

  Future<Response> getPrayerQueueAvailability() async {
    return _dio.get('/prayer/queue/available');
  }

  Future<Response> deletePrayerRequest(String id) async {
    return _dio.delete('/prayer/requests/$id');
  }

  // App content endpoints
  Future<Response> getAppNews() async {
    return _dio.get('/app/news');
  }

  Future<Response> getAppAttributions() async {
    return _dio.get('/app/attributions');
  }

  // Support tickets
  Future<Response> createSupportTicket({
    required String category,
    required String subject,
    required String description,
    String? email,
  }) async {
    return _dio.post('/support/tickets', data: {
      'category': category,
      'subject': subject,
      'description': description,
      if (email != null && email.isNotEmpty) 'email': email,
    });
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

  // Verse Notes endpoints
  Future<Response> getVerseNotes({String? chapterId}) async {
    return _dio.get('/verse-notes',
        queryParameters: chapterId != null ? {'chapterId': chapterId} : null);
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

  // Bible Explore endpoints
  Future<Response> exploreBibleVerse({
    required String verseRef,
    required String verseText,
  }) async {
    return _dio.post('/bible/explore', data: {
      'verseRef': verseRef,
      'verseText': verseText,
    });
  }

  // Bible Background endpoint (deterministic context)
  Future<Response> getBibleBackground({
    required String verseRef,
    required String verseText,
  }) async {
    return _dio.post('/bible/background', data: {
      'verseRef': verseRef,
      'verseText': verseText,
    });
  }

  Future<Response> getBibleExploreLimits() async {
    return _dio.get('/bible/explore/limits');
  }

  // Testimonies endpoints
  Future<Response> getTestimonies() async {
    throw UnimplementedError('Testimonies removed');
  }

  Future<Response> getTestimony(String testimonyId) async {
    throw UnimplementedError('Testimonies removed');
  }

  Future<Response> likeTestimony(String testimonyId) async {
    throw UnimplementedError('Testimonies removed');
  }

  Future<Response> unlikeTestimony(String testimonyId) async {
    throw UnimplementedError('Testimonies removed');
  }

  Future<Response> postComment(String testimonyId, String content) async {
    throw UnimplementedError('Testimonies removed');
  }

  // Bible Nav - Subject verses
  Future<Response> getSubjectVerses({
    required String subject,
    String type = 'topic',
  }) async {
    return _dio.post('/bible/subject-verses', data: {
      'subject': subject,
      'type': type,
    });
  }

  // Bible Nav - Tag chapters (v2)
  Future<Response> getTagChapters({
    required String tag,
    required String category,
  }) async {
    return _dio.post('/bible/v2/tag-chapters', data: {
      'tag': tag,
      'category': category,
    });
  }

  // Bible Nav - Subject chapters (legacy, kept for fallback)
  Future<Response> getSubjectChapters({
    required String subject,
    String type = 'topic',
  }) async {
    return _dio.post('/bible/subject-chapters', data: {
      'subject': subject,
      'type': type,
    });
  }

  Future<Response> getChapterGuideHistory() async {
    return _dio.get('/bible/chapter-guide/history');
  }

  Future<Response> getChapterGuideDetails({
    String? subject,
    required String chapterRef,
    String type = 'topic',
  }) async {
    return _dio.get('/bible/chapter-guide/details', queryParameters: {
      if (subject != null && subject.isNotEmpty) 'subject': subject,
      'chapterRef': chapterRef,
      'type': type,
    });
  }

  Future<Response> getVerseOfDay() async {
    return _dio.get('/bible/verse-of-day');
  }

  // Concerts endpoints
  Future<Response> getConcerts({
    String? country,
    String? state,
    int page = 1,
    int pageSize = 20,
  }) async {
    final params = <String, dynamic>{
      'page': page,
      'pageSize': pageSize,
    };
    if (country != null && country.isNotEmpty) {
      params['country'] = country;
    }
    if (state != null && state.isNotEmpty) {
      params['state'] = state;
    }
    return _dio.get('/concerts', queryParameters: params);
  }

  Future<Response> getConcertFilters({String? country}) async {
    final params = <String, dynamic>{};
    if (country != null && country.isNotEmpty) {
      params['country'] = country;
    }
    return _dio.get('/concerts/filters', queryParameters: params);
  }

  Future<Response> getFeaturedConcerts() async {
    return _dio.get('/concerts', queryParameters: {'featured': true});
  }
}
