import 'package:freezed_annotation/freezed_annotation.dart';

part 'church.freezed.dart';
part 'church.g.dart';

@freezed
class Church with _$Church {
  const factory Church({
    required String id,
    required String name,
    String? city,
    String? state,
    String? country,
    String? website,
    String? denomination,
    String? imageUrl,
    required DateTime createdAt,
    required DateTime updatedAt,
  }) = _Church;
  
  factory Church.fromJson(Map<String, dynamic> json) => _$ChurchFromJson(json);
}

@freezed
class Sermon with _$Sermon {
  const factory Sermon({
    required String id,
    String? title,
    String? description,
    String? imageUrl,
    required DateTime startsAt,
    DateTime? endsAt,
    required String mode,
    String? livestreamUrl,
    String? locationText,
    String? videoUrl,
    String? audioUrl,
    required bool canceled,
    required DateTime createdAt,
    required DateTime updatedAt,
    required Church church,
  }) = _Sermon;
  
  factory Sermon.fromJson(Map<String, dynamic> json) => _$SermonFromJson(json);
}

@Freezed(genericArgumentFactories: true)
class PaginatedResponse<T> with _$PaginatedResponse<T> {
  const factory PaginatedResponse({
    required List<T> data,
    required PaginationInfo pagination,
  }) = _PaginatedResponse<T>;
  
  factory PaginatedResponse.fromJson(
    Map<String, dynamic> json,
    T Function(Object? json) fromJsonT,
  ) => _$PaginatedResponseFromJson(json, fromJsonT);
}

@freezed
class PaginationInfo with _$PaginationInfo {
  const factory PaginationInfo({
    required int page,
    required int limit,
    required int total,
    required int totalPages,
  }) = _PaginationInfo;
  
  factory PaginationInfo.fromJson(Map<String, dynamic> json) => _$PaginationInfoFromJson(json);
}
