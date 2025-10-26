import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/models/feed.dart';
import '../../../core/providers/auth_provider.dart';

// Provider for all feed items
final feedProvider = FutureProvider<List<FeedItem>>((ref) async {
  final apiClient = ref.watch(apiClientProvider);
  final response = await apiClient.getFeed();

  if (response.statusCode == 200 && response.data != null) {
    final data = response.data as Map<String, dynamic>;
    final List<dynamic> items = data['feedItems'] as List<dynamic>;
    return items.map((item) => FeedItem.fromJson(item)).toList();
  }

  throw Exception('Failed to load feed');
});

// Provider for pinned app news only (max 4)
final pinnedFeedProvider = FutureProvider<List<FeedItem>>((ref) async {
  final apiClient = ref.watch(apiClientProvider);
  final response = await apiClient.getPinnedFeed();

  if (response.statusCode == 200 && response.data != null) {
    final data = response.data as Map<String, dynamic>;
    final List<dynamic> items = data['feedItems'] as List<dynamic>;
    return items.map((item) => FeedItem.fromJson(item)).toList();
  }

  return [];
});
