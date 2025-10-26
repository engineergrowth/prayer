import '../../../core/network/api_client.dart';
import '../../../core/models/message.dart';

class MessagesService {
  final ApiClient _apiClient;

  MessagesService(this._apiClient);

  Future<List<Message>> getMessages() async {
    final response = await _apiClient.getMessages();
    final data = response.data as Map<String, dynamic>;
    final messagesList = data['messages'] as List;
    return messagesList
        .map((json) {
          final messageJson = json as Map<String, dynamic>;
          return Message.fromJson({
            ...messageJson,
            'counts': {
              'likes': messageJson['likeCount'] ?? 0,
              'comments': messageJson['commentCount'] ?? 0,
            },
          });
        })
        .toList();
  }

  Future<MessageWithDetails> getMessage(String messageId) async {
    final response = await _apiClient.getMessage(messageId);
    final data = response.data['message'] as Map<String, dynamic>;
    return MessageWithDetails.fromJson({
      ...data,
      'comments': data['comments'] ?? [],
      'counts': {
        'likes': data['likeCount'] ?? 0,
        'comments': data['commentCount'] ?? 0,
      },
    });
  }

  Future<Map<String, dynamic>> likeMessage(String messageId) async {
    final response = await _apiClient.likeMessage(messageId);
    return response.data as Map<String, dynamic>;
  }

  Future<Map<String, dynamic>> unlikeMessage(String messageId) async {
    final response = await _apiClient.unlikeMessage(messageId);
    return response.data as Map<String, dynamic>;
  }

  Future<void> postComment(String messageId, String content) async {
    await _apiClient.postComment(messageId, content);
  }
}
