import '../../../core/network/api_client.dart';
import '../../../core/models/book.dart';
import '../../../core/models/church.dart';

class BooksService {
  final ApiClient _apiClient;

  BooksService(this._apiClient);

  Future<List<Book>> getBooks() async {
    final response = await _apiClient.getBooks();
    final data = response.data as Map<String, dynamic>;
    final booksList = data['books'] as List;
    return booksList
        .map((json) => Book.fromJson(json as Map<String, dynamic>))
        .toList();
  }

  Future<List<Book>> getFeaturedBooks() async {
    final response = await _apiClient.getFeaturedBooks();
    final data = response.data as Map<String, dynamic>;
    final booksList = data['books'] as List;
    return booksList
        .map((json) => Book.fromJson(json as Map<String, dynamic>))
        .toList();
  }
}
