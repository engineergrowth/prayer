import 'package:freezed_annotation/freezed_annotation.dart';

part 'book.freezed.dart';
part 'book.g.dart';

@freezed
class Book with _$Book {
  const factory Book({
    required String id,
    required String title,
    required String author,
    required String description,
    required String imageUrl,
    required String amazonLink,
    required String category,
    required bool isFeatured,
    int? featuredOrder,
    required DateTime createdAt,
    required DateTime updatedAt,
  }) = _Book;
  
  factory Book.fromJson(Map<String, dynamic> json) => _$BookFromJson(json);
}
