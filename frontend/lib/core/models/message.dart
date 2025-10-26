import 'package:freezed_annotation/freezed_annotation.dart';

part 'message.freezed.dart';
part 'message.g.dart';

@freezed
class Message with _$Message {
  const factory Message({
    required String id,
    required String title,
    required String youtubeUrl,
    required String description,
    String? publishedAt,
    required String createdAt,
    required String updatedAt,
    MessageCounts? counts,
  }) = _Message;

  factory Message.fromJson(Map<String, dynamic> json) =>
      _$MessageFromJson(json);
}

@freezed
class MessageCounts with _$MessageCounts {
  const factory MessageCounts({
    required int likes,
    required int comments,
  }) = _MessageCounts;

  factory MessageCounts.fromJson(Map<String, dynamic> json) =>
      _$MessageCountsFromJson(json);
}

@freezed
class MessageComment with _$MessageComment {
  const factory MessageComment({
    required String id,
    required String userId,
    required String messageId,
    required String content,
    required String createdAt,
    required CommentUser user,
  }) = _MessageComment;

  factory MessageComment.fromJson(Map<String, dynamic> json) =>
      _$MessageCommentFromJson(json);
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
class MessageWithDetails with _$MessageWithDetails {
  const factory MessageWithDetails({
    required String id,
    required String title,
    required String youtubeUrl,
    required String description,
    String? publishedAt,
    required String createdAt,
    required String updatedAt,
    required List<MessageComment> comments,
    required MessageCounts counts,
    bool? isLikedByUser,
  }) = _MessageWithDetails;

  factory MessageWithDetails.fromJson(Map<String, dynamic> json) =>
      _$MessageWithDetailsFromJson(json);
}
