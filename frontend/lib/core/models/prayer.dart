import 'package:freezed_annotation/freezed_annotation.dart';

part 'prayer.freezed.dart';
part 'prayer.g.dart';

@freezed
class PrayerRequest with _$PrayerRequest {
  const factory PrayerRequest({
    required String id,
    String? title,
    String? details,
    required String status,
    bool? isAnswered,
    required DateTime createdAt,
    required PrayerUser user,
  }) = _PrayerRequest;
  
  factory PrayerRequest.fromJson(Map<String, dynamic> json) => _$PrayerRequestFromJson(json);
}

@freezed
class PrayerUser with _$PrayerUser {
  const factory PrayerUser({
    required String displayName,
    String? firstName,
    String? city,
    String? state,
    String? country,
  }) = _PrayerUser;

  factory PrayerUser.fromJson(Map<String, dynamic> json) => _$PrayerUserFromJson(json);
}

@freezed
class PrayerMatch with _$PrayerMatch {
  const factory PrayerMatch({
    required String id,
    required String status,
    required DateTime createdAt,
    DateTime? completedAt,
    required PrayerRequest request,
  }) = _PrayerMatch;
  
  factory PrayerMatch.fromJson(Map<String, dynamic> json) => _$PrayerMatchFromJson(json);
}

@freezed
class PrayerTask with _$PrayerTask {
  const factory PrayerTask({
    required String id,
    required PrayerRequest request,
  }) = _PrayerTask;
  
  factory PrayerTask.fromJson(Map<String, dynamic> json) => _$PrayerTaskFromJson(json);
}

@freezed
class CreatePrayerRequest with _$CreatePrayerRequest {
  const factory CreatePrayerRequest({
    String? title,
    required String details,
  }) = _CreatePrayerRequest;
  
  factory CreatePrayerRequest.fromJson(Map<String, dynamic> json) => _$CreatePrayerRequestFromJson(json);
}

@freezed
class PrayerMessage with _$PrayerMessage {
  const factory PrayerMessage({
    required String id,
    required String requestId,
    required String requestTitle,
    required String message,
    required String intercessorName,
    String? city,
    String? state,
    String? country,
    required DateTime createdAt,
  }) = _PrayerMessage;
  
  factory PrayerMessage.fromJson(Map<String, dynamic> json) => _$PrayerMessageFromJson(json);
}
