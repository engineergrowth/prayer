import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/di/injection.dart';
import '../data/verse_notes_service.dart';
import '../../../core/models/verse_note.dart';

final verseNotesServiceProvider = Provider<VerseNotesService>((ref) {
  return getIt<VerseNotesService>();
});

// Get all notes for a specific chapter
final chapterNotesProvider = FutureProvider.family<List<VerseNote>, String>((ref, chapterId) async {
  final service = ref.watch(verseNotesServiceProvider);
  return await service.getNotes(chapterId: chapterId);
});

// Get all notes for the user
final allNotesProvider = FutureProvider<List<VerseNote>>((ref) async {
  final service = ref.watch(verseNotesServiceProvider);
  return await service.getNotes();
});
