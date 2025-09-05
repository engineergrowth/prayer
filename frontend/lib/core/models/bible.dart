import 'package:freezed_annotation/freezed_annotation.dart';

part 'bible.freezed.dart';
part 'bible.g.dart';

@freezed
class BiblePassage with _$BiblePassage {
  const factory BiblePassage({
    required String reference,
    required String text,
  }) = _BiblePassage;
  
  factory BiblePassage.fromJson(Map<String, dynamic> json) => _$BiblePassageFromJson(json);
}
