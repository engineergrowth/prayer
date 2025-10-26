import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/models/feed.dart';
import '../../../core/network/api_client.dart';

// Provider for all feed items
final feedProvider = FutureProvider<List<FeedItem>>((ref) async {
  final apiClient = ref.watch(apiClientProvider);
  final response = await apiClient.get('/feed');

  if (response.statusCode == 200 && response.data != null) {
    final List<dynamic> items = response.data as List<dynamic>;
    return items.map((item) => FeedItem.fromJson(item)).toList();
  }

  throw Exception('Failed to load feed');
});

// Provider for pinned app news only (max 4)
final pinnedFeedProvider = FutureProvider<List<FeedItem>>((ref) async {
  final apiClient = ref.watch(apiClientProvider);
  final response = await apiClient.get('/feed/pinned');

  if (response.statusCode == 200 && response.data != null) {
    final List<dynamic> items = response.data as List<dynamic>;
    return items.map((item) => FeedItem.fromJson(item)).toList();
  }

  return [];
});
