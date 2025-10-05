import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/di/injection.dart';
import '../data/bible_service.dart';
import '../../../core/models/bible.dart';

final bibleServiceProvider = Provider<BibleService>((ref) {
  return getIt<BibleService>();
});

final bibleBooksProvider = FutureProvider<List<BibleBook>>((ref) async {
  final service = ref.watch(bibleServiceProvider);
  return await service.getBooks();
});

final bookChaptersProvider = FutureProvider.family<List<BibleChapter>, String>((ref, bookId) async {
  final service = ref.watch(bibleServiceProvider);
  return await service.getBookChapters(bookId);
});

final chapterContentProvider = FutureProvider.family<BibleChapterContent, String>((ref, chapterId) async {
  final service = ref.watch(bibleServiceProvider);
  return await service.getChapterContent(chapterId);
});

final bibleVersionsProvider = FutureProvider<List<Map<String, String>>>((ref) async {
  final service = ref.watch(bibleServiceProvider);
  return await service.getVersions();
});

final currentBibleVersionProvider = FutureProvider<String>((ref) async {
  final service = ref.watch(bibleServiceProvider);
  return await service.getCurrentVersion();
});
