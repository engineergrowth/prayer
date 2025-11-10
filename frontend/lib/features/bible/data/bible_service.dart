import '../../../core/network/api_client.dart';
import '../../../core/models/bible.dart';

class BibleService {
  final ApiClient _apiClient;

  BibleService(this._apiClient);

  Future<List<BibleBook>> getBooks() async {
    final response = await _apiClient.getBibleBooks();
    return (response.data as List)
        .map((json) => BibleBook.fromJson(json))
        .toList();
  }

  Future<List<BibleChapter>> getBookChapters(String bookId) async {
    final response = await _apiClient.getBookChapters(bookId);
    return (response.data as List)
        .map((json) => BibleChapter.fromJson(json))
        .toList();
  }

  Future<BibleChapterContent> getChapterContent(String chapterId) async {
    final response = await _apiClient.getChapterContent(chapterId);
    return BibleChapterContent.fromJson(response.data);
  }

  Future<List<Map<String, String>>> getVersions() async {
    final response = await _apiClient.getBibleVersions();
    return (response.data as List)
        .cast<Map<String, dynamic>>()
        .map((json) => {
              'id': (json['id'] ?? '').toString(),
              'abbreviation': (json['abbreviation'] ?? '').toString(),
              'name': (json['name'] ?? '').toString(),
              'description': (json['description'] ?? '').toString(),
            })
        .toList();
  }

  Future<void> updateVersion(String version) async {
    await _apiClient.updateBibleVersion(version);
  }

  Future<String> getCurrentVersion() async {
    final response = await _apiClient.getMe();
    final profile = response.data['profile'];
    return profile['bibleTranslation'] ?? 'NLT';
  }
}
