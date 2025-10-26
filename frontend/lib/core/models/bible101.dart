import 'package:freezed_annotation/freezed_annotation.dart';

part 'bible101.freezed.dart';
part 'bible101.g.dart';

@freezed
class Bible101Section with _$Bible101Section {
  const factory Bible101Section({
    required String id,
    required int order,
    required String title,
    String? description,
    required List<Bible101Lesson> lessons,
  }) = _Bible101Section;

  factory Bible101Section.fromJson(Map<String, dynamic> json) =>
      _$Bible101SectionFromJson(json);
}

@freezed
class Bible101Lesson with _$Bible101Lesson {
  const factory Bible101Lesson({
    required String id,
    required int order,
    required String title,
    required int estimatedMinutes,
    required String content,
  }) = _Bible101Lesson;

  factory Bible101Lesson.fromJson(Map<String, dynamic> json) =>
      _$Bible101LessonFromJson(json);
}

@freezed
class Bible101Data with _$Bible101Data {
  const factory Bible101Data({
    required List<Bible101Section> sections,
  }) = _Bible101Data;

  factory Bible101Data.fromJson(Map<String, dynamic> json) =>
      _$Bible101DataFromJson(json);
}
