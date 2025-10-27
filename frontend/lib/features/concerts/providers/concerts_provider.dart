import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/di/injection.dart';
import '../../../core/network/api_client.dart';
import '../../../core/models/concert.dart';

final concertsProvider = FutureProvider<List<Concert>>((ref) async {
  final apiClient = getIt<ApiClient>();
  final response = await apiClient.getConcerts();

  final List<dynamic> concertsJson = response.data['concerts'] as List<dynamic>;
  return concertsJson
      .map((json) => Concert.fromJson(json as Map<String, dynamic>))
      .toList();
});

final featuredConcertsProvider = FutureProvider<List<Concert>>((ref) async {
  final apiClient = getIt<ApiClient>();
  final response = await apiClient.getFeaturedConcerts();

  final List<dynamic> concertsJson = response.data['concerts'] as List<dynamic>;
  return concertsJson
      .map((json) => Concert.fromJson(json as Map<String, dynamic>))
      .toList();
});
