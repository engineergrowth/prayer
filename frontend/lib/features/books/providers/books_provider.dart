import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/di/injection.dart';
import '../data/books_service.dart';
import '../../../core/models/book.dart';

final booksServiceProvider = Provider<BooksService>((ref) {
  return getIt<BooksService>();
});

final booksProvider = FutureProvider<List<Book>>((ref) async {
  final service = ref.watch(booksServiceProvider);
  return await service.getBooks();
});

final featuredBooksProvider = FutureProvider<List<Book>>((ref) async {
  final service = ref.watch(booksServiceProvider);
  return await service.getFeaturedBooks();
});
