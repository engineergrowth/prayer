import 'package:freezed_annotation/freezed_annotation.dart';

part 'verse_note.freezed.dart';
part 'verse_note.g.dart';

@freezed
class VerseNote with _$VerseNote {
  const factory VerseNote({
    required String id,
    required String userId,
    required String verseRef,
    required String verseText,
    required String note,
    required DateTime createdAt,
    required DateTime updatedAt,
  }) = _VerseNote;

  factory VerseNote.fromJson(Map<String, dynamic> json) => _$VerseNoteFromJson(json);
}
