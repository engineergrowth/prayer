import 'package:freezed_annotation/freezed_annotation.dart';

part 'bible.freezed.dart';
part 'bible.g.dart';

@freezed
class BibleBook with _$BibleBook {
  const factory BibleBook({
    required String id,
    required String name,
    required String abbreviation,
  }) = _BibleBook;

  factory BibleBook.fromJson(Map<String, dynamic> json) => _$BibleBookFromJson(json);
}

@freezed
class BibleChapter with _$BibleChapter {
  const factory BibleChapter({
    required String id,
    required String number,
    required String reference,
  }) = _BibleChapter;

  factory BibleChapter.fromJson(Map<String, dynamic> json) => _$BibleChapterFromJson(json);
}

@freezed
class BibleChapterContent with _$BibleChapterContent {
  const factory BibleChapterContent({
    required String id,
    required String reference,
    required String content,
    required int verseCount,
  }) = _BibleChapterContent;

  factory BibleChapterContent.fromJson(Map<String, dynamic> json) => _$BibleChapterContentFromJson(json);
}
