import 'package:freezed_annotation/freezed_annotation.dart';

part 'testimony.freezed.dart';
part 'testimony.g.dart';

@freezed
class Testimony with _$Testimony {
  const factory Testimony({
    required String id,
    required String title,
    required String youtubeUrl,
    required String description,
    String? publishedAt,
    required String createdAt,
    required String updatedAt,
    TestimonyCounts? counts,
  }) = _Testimony;

  factory Testimony.fromJson(Map<String, dynamic> json) =>
      _$TestimonyFromJson(json);
}

@freezed
class TestimonyCounts with _$TestimonyCounts {
  const factory TestimonyCounts({
    required int likes,
    required int comments,
  }) = _TestimonyCounts;

  factory TestimonyCounts.fromJson(Map<String, dynamic> json) =>
      _$TestimonyCountsFromJson(json);
}

@freezed
class TestimonyComment with _$TestimonyComment {
  const factory TestimonyComment({
    required String id,
    required String userId,
    required String testimonyId,
    required String content,
    required String createdAt,
    required CommentUser user,
  }) = _TestimonyComment;

  factory TestimonyComment.fromJson(Map<String, dynamic> json) =>
      _$TestimonyCommentFromJson(json);
}

@freezed
class CommentUser with _$CommentUser {
  const factory CommentUser({
    required String id,
    required String displayName,
  }) = _CommentUser;

  factory CommentUser.fromJson(Map<String, dynamic> json) =>
      _$CommentUserFromJson(json);
}

@freezed
class TestimonyWithDetails with _$TestimonyWithDetails {
  const factory TestimonyWithDetails({
    required String id,
    required String title,
    required String youtubeUrl,
    required String description,
    String? publishedAt,
    required String createdAt,
    required String updatedAt,
    required List<TestimonyComment> comments,
    required TestimonyCounts counts,
    bool? isLikedByUser,
  }) = _TestimonyWithDetails;

  factory TestimonyWithDetails.fromJson(Map<String, dynamic> json) =>
      _$TestimonyWithDetailsFromJson(json);
}
