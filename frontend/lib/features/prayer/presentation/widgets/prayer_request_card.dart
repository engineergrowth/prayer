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
    final statusColor = _isAnswered ? Colors.green[700] ?? primary : primary;
    final borderColor = (_isAnswered ? Colors.green : primary).withOpacity(0.18);
    final detailsText = request.details?.trim();
    final titleText = request.title?.trim();

    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: borderColor),
        boxShadow: [
          BoxShadow(
            color: borderColor.withOpacity(0.3),
            blurRadius: 24,
            offset: const Offset(0, 12),
          ),
        ],
      ),
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                _StatusChip(
                  label: _isAnswered ? 'Answered' : 'In Prayer',
                  color: statusColor,
                  icon: _isAnswered ? Icons.check_circle : Icons.favorite,
                ),
                const Spacer(),
                Text(
                  DateFormat('MMM d, y').format(request.createdAt),
                  style: theme.textTheme.bodySmall?.copyWith(
                    color: theme.colorScheme.onSurface.withOpacity(0.55),
                    fontWeight: FontWeight.w500,
                  ),
                ),
                if (onDelete != null && request.status != 'CLOSED') ...[
                  const SizedBox(width: 8),
                  IconButton(
                    tooltip: 'Delete request',
                    onPressed: onDelete,
                    icon: const Icon(Icons.delete_outline),
                    color: theme.colorScheme.error.withOpacity(0.7),
                  ),
                ],
              ],
            ),
            const SizedBox(height: 18),
            if (titleText != null && titleText.isNotEmpty) ...[
              Text(
                titleText,
                style: theme.textTheme.titleLarge?.copyWith(
                  fontWeight: FontWeight.w700,
                  color: const Color(0xFF1F2937),
                ),
              ),
              const SizedBox(height: 12),
            ],
            if (detailsText != null && detailsText.isNotEmpty)
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(18),
                decoration: BoxDecoration(
                  color: primary.withOpacity(0.06),
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(color: primary.withOpacity(0.12)),
                ),
                child: Text(
                  detailsText,
                  style: theme.textTheme.bodyMedium?.copyWith(
                    height: 1.55,
                    color: const Color(0xFF1F2937),
                  ),
                ),
              )
            else
              Text(
                'Prayer request',
                style: theme.textTheme.bodyLarge?.copyWith(
                  fontWeight: FontWeight.w600,
                  color: const Color(0xFF1F2937),
                ),
              ),
            const SizedBox(height: 20),
            if (_hasMessages) ...[
              _LatestMessagePreview(message: _latestMessage!),
              const SizedBox(height: 16),
            ] else ...[
              Text(
                'No encouragement has been shared yet — your community will see this soon.',
                style: theme.textTheme.bodySmall?.copyWith(
                  color: theme.colorScheme.onSurface.withOpacity(0.6),
                ),
              ),
              const SizedBox(height: 16),
            ],
            Row(
              children: [
                if (_hasMessages) ...[
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                    decoration: BoxDecoration(
                      color: primary.withOpacity(0.1),
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Row(
                      children: [
                        Icon(Icons.message_rounded, size: 16, color: primary),
                        const SizedBox(width: 6),
                        Text(
                          '${messages.length} message${messages.length == 1 ? '' : 's'}',
                          style: theme.textTheme.labelMedium?.copyWith(
                            color: primary,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
                const Spacer(),
                OutlinedButton.icon(
                  onPressed: onViewMessages,
                  icon: const Icon(Icons.favorite_outline, size: 18),
                  label: Text(_hasMessages ? 'View messages' : 'Share with others'),
                  style: OutlinedButton.styleFrom(
                    foregroundColor: primary,
                    side: BorderSide(color: primary.withOpacity(0.4), width: 1.2),
                    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12),
                    ),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _StatusChip extends StatelessWidget {
  final String label;
  final Color color;
  final IconData icon;

  const _StatusChip({
    required this.label,
    required this.color,
    required this.icon,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
      decoration: BoxDecoration(
        color: color.withOpacity(0.12),
        borderRadius: BorderRadius.circular(16),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 16, color: color),
          const SizedBox(width: 6),
          Text(
            label,
            style: Theme.of(context).textTheme.labelSmall?.copyWith(
              color: color,
              fontWeight: FontWeight.w600,
            ),
          ),
        ],
      ),
    );
  }
}

class _LatestMessagePreview extends StatelessWidget {
  final PrayerMessage message;

  const _LatestMessagePreview({required this.message});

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

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final primary = theme.colorScheme.primary;

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: primary.withOpacity(0.05),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: primary.withOpacity(0.12)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Latest encouragement',
            style: theme.textTheme.titleSmall?.copyWith(
              color: primary,
              fontWeight: FontWeight.w600,
            ),
          ),
          const SizedBox(height: 12),
          Text(
            '"${message.message.trim()}"',
            style: theme.textTheme.bodyLarge?.copyWith(
              fontStyle: FontStyle.italic,
              height: 1.6,
              color: theme.colorScheme.onSurface.withOpacity(0.85),
            ),
          ),
          const SizedBox(height: 14),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Row(
                children: [
                  Icon(Icons.person_outline, size: 18, color: primary),
                  const SizedBox(width: 6),
                  Text(
                    message.intercessorName,
                    style: theme.textTheme.bodySmall?.copyWith(
                      color: primary,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ],
              ),
              Text(
                _relativeTime(message.createdAt),
                style: theme.textTheme.bodySmall?.copyWith(
                  color: theme.colorScheme.onSurface.withOpacity(0.6),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
