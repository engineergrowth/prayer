import 'package:flutter/material.dart';

class PrayerNeedDialog extends StatelessWidget {
  final VoidCallback onYes;
  final VoidCallback onNo;

  const PrayerNeedDialog({
    super.key,
    required this.onYes,
    required this.onNo,
  });

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: const Row(
        children: [
          Icon(Icons.favorite, color: Colors.red),
          SizedBox(width: 8),
          Text('Prayer Request'),
        ],
      ),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(
            Icons.favorite_border,
            size: 64,
            color: Theme.of(context).colorScheme.primary,
          ),
          const SizedBox(height: 16),
          Text(
            'Do you need prayer today?',
            style: Theme.of(context).textTheme.headlineSmall,
            textAlign: TextAlign.center,
          ),
          const SizedBox(height: 8),
          Text(
            'Share your prayer request with the community and let others pray for you.',
            style: Theme.of(context).textTheme.bodyMedium?.copyWith(
              color: Theme.of(context).colorScheme.onSurface.withOpacity(0.7),
            ),
            textAlign: TextAlign.center,
          ),
        ],
      ),
      actions: [
        TextButton(
          onPressed: onNo,
          child: const Text('Not today'),
        ),
        ElevatedButton(
          onPressed: onYes,
          child: const Text('Yes, I need prayer'),
        ),
      ],
    );
  }
}
