import 'package:flutter/material.dart';

import '../../../../core/models/prayer.dart';

class PrayerCelebrationDialog extends StatelessWidget {
  final PrayerMessage message;
  final VoidCallback? onSeeMessage;

  const PrayerCelebrationDialog({
    super.key,
    required this.message,
    this.onSeeMessage,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final textTheme = theme.textTheme;

    return Dialog(
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24)),
      insetPadding: const EdgeInsets.symmetric(horizontal: 24, vertical: 24),
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.center,
          children: [
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: theme.colorScheme.primary.withOpacity(0.08),
                shape: BoxShape.circle,
              ),
              child: Icon(
                Icons.favorite,
                color: theme.colorScheme.primary,
                size: 40,
              ),
            ),
            const SizedBox(height: 20),
            Text(
              'Someone prayed for you!',
              style: textTheme.titleLarge?.copyWith(
                fontWeight: FontWeight.w700,
              ),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 12),
            Text(
              '${message.intercessorName} just lifted up your request “${message.requestTitle}”.',
              style: textTheme.bodyMedium?.copyWith(height: 1.4),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 24),
            Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                TextButton(
                  onPressed: () => Navigator.of(context).pop(),
                  child: const Text('Dismiss'),
                ),
                if (onSeeMessage != null) ...[
                  const SizedBox(width: 12),
                  FilledButton(
                    onPressed: onSeeMessage,
                    child: const Text('See message'),
                  ),
                ],
              ],
            ),
          ],
        ),
      ),
    );
  }
}

