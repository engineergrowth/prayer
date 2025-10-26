import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:dio/dio.dart';
import '../../../core/providers/dio_provider.dart';
import '../../../core/models/message.dart';

// Provider for all messages
final messagesProvider = FutureProvider<List<Message>>((ref) async {
  final dio = ref.watch(dioProvider);

  try {
    final response = await dio.get('/api/messages');
    final List<dynamic> messagesData = response.data['messages'] ?? [];
    return messagesData
        .map((json) => Message.fromJson({
              ...json,
              'counts': json['_count'] != null
                  ? {
                      'likes': json['_count']['likes'] ?? 0,
                      'comments': json['_count']['comments'] ?? 0,
                    }
                  : {'likes': 0, 'comments': 0},
            }))
        .toList();
  } catch (e) {
    print('Error fetching messages: $e');
    throw Exception('Failed to fetch messages');
  }
});

// Provider for a specific message with details
final messageDetailsProvider =
    FutureProvider.family<MessageWithDetails, String>((ref, messageId) async {
  final dio = ref.watch(dioProvider);

  try {
    final response = await dio.get('/api/messages/$messageId');
    final data = response.data['message'];
    return MessageWithDetails.fromJson({
      ...data,
      'comments': data['comments'] ?? [],
      'counts': data['_count'] != null
          ? {
              'likes': data['_count']['likes'] ?? 0,
              'comments': data['_count']['comments'] ?? 0,
            }
          : {'likes': 0, 'comments': 0},
    });
  } catch (e) {
    print('Error fetching message details: $e');
    throw Exception('Failed to fetch message details');
  }
});

// Provider to check if user liked a message
final messageLikeProvider =
    FutureProvider.family<bool, String>((ref, messageId) async {
  final dio = ref.watch(dioProvider);

  try {
    final response = await dio.get('/api/messages/$messageId/user-like');
    return response.data['liked'] ?? false;
  } catch (e) {
    print('Error checking message like: $e');
    return false;
  }
});

// Like/unlike message
Future<void> toggleMessageLike(Dio dio, String messageId) async {
  try {
    await dio.post('/api/messages/$messageId/like');
  } catch (e) {
    print('Error toggling message like: $e');
    throw Exception('Failed to like/unlike message');
  }
}

// Post a comment
Future<void> postComment(Dio dio, String messageId, String content) async {
  try {
    await dio.post('/api/messages/$messageId/comments', data: {
      'content': content,
    });
  } catch (e) {
    if (e is DioException) {
      final errorMessage = e.response?.data['error'] ?? 'Failed to post comment';
      throw Exception(errorMessage);
    }
    throw Exception('Failed to post comment');
  }
}
