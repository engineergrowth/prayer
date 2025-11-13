import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/di/injection.dart';
import '../../../core/models/app_content.dart';
import '../../../core/network/api_client.dart';

final appNewsProvider = FutureProvider<List<AppNewsItem>>((ref) async {
  final apiClient = getIt<ApiClient>();
  final response = await apiClient.getAppNews();
  final data = response.data as Map<String, dynamic>? ?? {};
  final items = (data['news'] as List<dynamic>? ?? [])
      .map((item) => AppNewsItem.fromJson(Map<String, dynamic>.from(item as Map<dynamic, dynamic>)))
      .toList();
  return items;
});

final appAttributionsProvider = FutureProvider<List<AppAttributionItem>>((ref) async {
  final apiClient = getIt<ApiClient>();
  final response = await apiClient.getAppAttributions();
  final data = response.data as Map<String, dynamic>? ?? {};
  final items = (data['attributions'] as List<dynamic>? ?? [])
      .map((item) => AppAttributionItem.fromJson(Map<String, dynamic>.from(item as Map<dynamic, dynamic>)))
      .toList();
  return items;
});
