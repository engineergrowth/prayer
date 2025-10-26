import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/di/injection.dart';
import '../data/messages_service.dart';
import '../../../core/models/message.dart';

final messagesServiceProvider = Provider<MessagesService>((ref) {
  return getIt<MessagesService>();
});

// Provider for all messages
final messagesProvider = FutureProvider<List<Message>>((ref) async {
  final service = ref.watch(messagesServiceProvider);
  return await service.getMessages();
});

// Provider for a specific message with details
final messageDetailsProvider =
    FutureProvider.family<MessageWithDetails, String>((ref, messageId) async {
  final service = ref.watch(messagesServiceProvider);
  return await service.getMessage(messageId);
});
