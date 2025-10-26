import 'package:freezed_annotation/freezed_annotation.dart';

part 'concert.freezed.dart';
part 'concert.g.dart';

@freezed
class Concert with _$Concert {
  const factory Concert({
    required String id,
    required String artist,
    String? tourName,
    required String city,
    required String state,
    required String country,
    required String ticketUrl,
    String? imageUrl,
    required DateTime date,
    required bool isFeatured,
    int? featuredOrder,
    required DateTime createdAt,
    required DateTime updatedAt,
  }) = _Concert;

  factory Concert.fromJson(Map<String, dynamic> json) => _$ConcertFromJson(json);
}
