import 'package:freezed_annotation/freezed_annotation.dart';

part 'live_music.freezed.dart';
part 'live_music.g.dart';

@freezed
class LiveMusic with _$LiveMusic {
  const factory LiveMusic({
    required String id,
    required String artist,
    required String song,
    required String youtubeUrl,
    required bool isFeatured,
    int? featuredOrder,
    required DateTime createdAt,
    required DateTime updatedAt,
    @Default(0) int likeCount,
    @Default(false) bool isLikedByUser,
  }) = _LiveMusic;

  factory LiveMusic.fromJson(Map<String, dynamic> json) => _$LiveMusicFromJson(json);
}
