import 'package:freezed_annotation/freezed_annotation.dart';

part 'feed.freezed.dart';
part 'feed.g.dart';

enum FeedItemType {
  @JsonValue('APP_NEWS')
  appNews,
  @JsonValue('CHRISTIAN_NEWS')
  christianNews,
  @JsonValue('MUSIC_RELEASE')
  musicRelease,
  @JsonValue('BOOK_REVIEW')
  bookReview,
  @JsonValue('CHURCH_HIGHLIGHT')
  churchHighlight,
  @JsonValue('PEOPLE_HIGHLIGHT')
  peopleHighlight,
}

@freezed
class FeedItem with _$FeedItem {
  const factory FeedItem({
    required String id,
    required FeedItemType type,
    required String title,
    String? subtitle,
    String? description,
    // Media
    String? imageUrl,
    String? youtubeUrl,
    // Links
    String? linkUrl,
    String? linkText,
    // Social links
    String? instagramUrl,
    String? twitterUrl,
    String? tiktokUrl,
    String? facebookUrl,
    String? websiteUrl,
    // App news specific
    String? iconName,
    // Metadata
    required bool isFeatured,
    required bool isPinned,
    required DateTime publishedAt,
    required DateTime createdAt,
    required DateTime updatedAt,
  }) = _FeedItem;

  factory FeedItem.fromJson(Map<String, dynamic> json) =>
      _$FeedItemFromJson(json);
}
