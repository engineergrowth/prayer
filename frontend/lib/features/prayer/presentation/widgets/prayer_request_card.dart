import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

import '../../../../core/models/prayer.dart';

class PrayerRequestCard extends StatelessWidget {
  final PrayerRequest request;
  final List<PrayerMessage> messages;
  final VoidCallback? onViewMessages;
  final VoidCallback? onDelete;

  const PrayerRequestCard({
    super.key,
    required this.request,
    this.messages = const [],
    this.onViewMessages,
    this.onDelete,
  });

  bool get _isAnswered => request.isAnswered == true;
  bool get _hasMessages => messages.isNotEmpty;
  PrayerMessage? get _latestMessage => _hasMessages ? messages.first : null;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final primary = theme.colorScheme.primary;
    final detailsText = request.details?.trim();
    final titleText = request.title?.trim();

    return Container(
      margin: const EdgeInsets.only(bottom: 16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: const Color(0xFFE5E7EB),
        ),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withOpacity(0.04),
            blurRadius: 8,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Header row with status, date, and delete
            Row(
              children: [
                // Status badge
                Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(
                      _isAnswered ? Icons.check_circle : Icons.favorite_outline,
                      size: 14,
                      color: _isAnswered ? primary : Colors.grey.shade600,
                    ),
                    const SizedBox(width: 6),
                    Text(
                      _isAnswered ? 'Answered' : 'Requested',
                      style: theme.textTheme.labelSmall?.copyWith(
                        color: _isAnswered ? primary : Colors.grey.shade700,
                        fontWeight: FontWeight.w600,
                        fontSize: 12,
                      ),
                    ),
                  ],
                ),
                const Spacer(),
                // Date
                Text(
                  DateFormat('MMM d, y').format(request.createdAt),
                  style: theme.textTheme.bodySmall?.copyWith(
                    color: const Color(0xFF6B7280),
                    fontWeight: FontWeight.w500,
                    fontSize: 13,
                  ),
                ),
                // Delete button
                if (onDelete != null && request.status != 'CLOSED') ...[
                  const SizedBox(width: 12),
                  InkWell(
                    onTap: onDelete,
                    borderRadius: BorderRadius.circular(6),
                    child: Padding(
                      padding: const EdgeInsets.all(4),
                      child: Icon(
                        Icons.close,
                        size: 18,
                        color: const Color(0xFF9CA3AF),
                      ),
                    ),
                  ),
                ],
              ],
            ),

            const SizedBox(height: 16),

            // Prayer request text
            if (titleText != null && titleText.isNotEmpty) ...[
              Text(
                titleText,
                style: theme.textTheme.titleMedium?.copyWith(
                  fontWeight: FontWeight.w600,
                  color: const Color(0xFF111827),
                  fontSize: 16,
                ),
              ),
              const SizedBox(height: 8),
            ],
            if (detailsText != null && detailsText.isNotEmpty)
              Text(
                detailsText,
                style: theme.textTheme.bodyLarge?.copyWith(
                  height: 1.6,
                  color: const Color(0xFF374151),
                  fontSize: 15,
                ),
              )
            else
              Text(
                'Prayer request',
                style: theme.textTheme.bodyLarge?.copyWith(
                  fontWeight: FontWeight.w600,
                  color: const Color(0xFF111827),
                ),
              ),

            // Message section - clean and simple
            if (_hasMessages && _latestMessage != null) ...[
              const SizedBox(height: 20),
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: primary.withOpacity(0.05),
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(
                    color: primary.withOpacity(0.15),
                  ),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Icon(
                          Icons.favorite,
                          size: 16,
                          color: primary,
                        ),
                        const SizedBox(width: 8),
                        Text(
                          'Message Received',
                          style: theme.textTheme.labelMedium?.copyWith(
                            color: primary,
                            fontWeight: FontWeight.w600,
                            fontSize: 13,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 12),
                    Text(
                      _latestMessage!.message.trim(),
                      style: theme.textTheme.bodyMedium?.copyWith(
                        height: 1.5,
                        color: const Color(0xFF374151),
                        fontSize: 14,
                      ),
                    ),
                    const SizedBox(height: 12),
                    Row(
                      children: [
                        Icon(
                          Icons.person_outline,
                          size: 14,
                          color: primary,
                        ),
                        const SizedBox(width: 6),
                        Text(
                          _latestMessage!.intercessorName,
                          style: theme.textTheme.bodySmall?.copyWith(
                            color: primary,
                            fontWeight: FontWeight.w600,
                            fontSize: 12,
                          ),
                        ),
                        const Spacer(),
                        Text(
                          _relativeTime(_latestMessage!.createdAt),
                          style: theme.textTheme.bodySmall?.copyWith(
                            color: const Color(0xFF6B7280),
                            fontSize: 12,
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }

  String _relativeTime(DateTime date) {
    final now = DateTime.now();
    final difference = now.difference(date);

    if (difference.inDays >= 1) {
      final days = difference.inDays;
      return '$days day${days == 1 ? '' : 's'} ago';
    } else if (difference.inHours >= 1) {
      final hours = difference.inHours;
      return '$hours hour${hours == 1 ? '' : 's'} ago';
    } else if (difference.inMinutes >= 1) {
      final minutes = difference.inMinutes;
      return '$minutes minute${minutes == 1 ? '' : 's'} ago';
    }
    return 'Just now';
  }
}
