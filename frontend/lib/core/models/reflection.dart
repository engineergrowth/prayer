import 'package:freezed_annotation/freezed_annotation.dart';

part 'reflection.freezed.dart';
part 'reflection.g.dart';

@freezed
class Reflection with _$Reflection {
  const factory Reflection({
    required String id,
    String? mood,
    required String text,
    required DateTime createdAt,
    ReflectionResponse? response,
  }) = _Reflection;
  
  factory Reflection.fromJson(Map<String, dynamic> json) => _$ReflectionFromJson(json);
}

@freezed
class ReflectionResponse with _$ReflectionResponse {
  const factory ReflectionResponse({
    required String scriptureRef,
    required String scriptureText,
    required String responseText,
  }) = _ReflectionResponse;
  
  factory ReflectionResponse.fromJson(Map<String, dynamic> json) => _$ReflectionResponseFromJson(json);
}

@freezed
class CreateReflectionRequest with _$CreateReflectionRequest {
  const factory CreateReflectionRequest({
    String? mood,
    required String text,
  }) = _CreateReflectionRequest;
  
  factory CreateReflectionRequest.fromJson(Map<String, dynamic> json) => _$CreateReflectionRequestFromJson(json);
  
  Map<String, dynamic> toJson() => _$CreateReflectionRequestToJson(this);
}
