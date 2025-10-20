import '../../../core/network/api_client.dart';
import '../../../core/models/verse_note.dart';

class VerseNotesService {
  final ApiClient _apiClient;

  VerseNotesService(this._apiClient);

  Future<List<VerseNote>> getNotes({String? chapterId}) async {
    final response = await _apiClient.getVerseNotes(chapterId: chapterId);
    return (response.data['notes'] as List)
        .map((json) => VerseNote.fromJson(json))
        .toList();
  }

  Future<VerseNote> createOrUpdateNote({
    required String verseRef,
    required String verseText,
    required String note,
  }) async {
    final response = await _apiClient.createVerseNote(
      verseRef: verseRef,
      verseText: verseText,
      note: note,
    );
    return VerseNote.fromJson(response.data['note']);
  }

  Future<VerseNote> updateNote(String id, String note) async {
    final response = await _apiClient.updateVerseNote(id, note);
    return VerseNote.fromJson(response.data['note']);
  }

  Future<void> deleteNote(String id) async {
    await _apiClient.deleteVerseNote(id);
  }
}
