import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

import '../../../../core/models/prayer.dart';

class PrayerTaskCard extends StatefulWidget {
  final PrayerTask task;
  final VoidCallback onCompleted;
  final VoidCallback? onSkipped;
  final VoidCallback? onReported;
  final int skipsRemaining;

  const PrayerTaskCard({
    super.key,
    required this.task,
    required this.onCompleted,
    this.onSkipped,
    this.onReported,
    this.skipsRemaining = 0,
  });

  @override
  State<PrayerTaskCard> createState() => _PrayerTaskCardState();
}

class _PrayerTaskCardState extends State<PrayerTaskCard> {
  bool _isCompleting = false;

  Future<void> _completeTask() async {
    setState(() {
      _isCompleting = true;
    });

    try {
      // TODO: Call API to complete prayer match
      await Future.delayed(const Duration(seconds: 1));
      
      if (mounted) {
        widget.onCompleted();
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Thank you for praying. God bless you!'),
            backgroundColor: Colors.green,
          ),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Failed to complete prayer: ${e.toString()}'),
            backgroundColor: Theme.of(context).colorScheme.error,
          ),
        );
      }
    } finally {
      if (mounted) {
        setState(() {
          _isCompleting = false;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final request = widget.task.request;
    
    final skipIconButton = (widget.onSkipped != null && widget.skipsRemaining > 0)
        ? IconButton(
            onPressed: widget.onSkipped,
            icon: const Icon(Icons.skip_next, size: 18),
            tooltip: 'Skip (${widget.skipsRemaining} remaining)',
            padding: const EdgeInsets.all(4),
            constraints: const BoxConstraints(),
            color: Theme.of(context).colorScheme.secondary,
          )
        : null;

    final reportButton = IconButton(
      onPressed: widget.onReported,
      icon: const Icon(Icons.flag_outlined, size: 18),
      tooltip: 'Report this request',
      padding: const EdgeInsets.all(4),
      constraints: const BoxConstraints(),
      color: Theme.of(context).colorScheme.secondary,
    );

    return Card(
      child: Padding(
            padding: const EdgeInsets.all(20),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                // Header
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Container(
                      padding: const EdgeInsets.all(8),
                      decoration: BoxDecoration(
                        color: Theme.of(context).colorScheme.primary.withOpacity(0.1),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Icon(
                        Icons.favorite,
                        color: Theme.of(context).colorScheme.primary,
                        size: 20,
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Pray for ${request.user.displayName}',
                            style: Theme.of(context).textTheme.titleMedium?.copyWith(
                              fontWeight: FontWeight.w600,
                            ),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                          const SizedBox(height: 4),
                          Text(
                            'Posted ${DateFormat('MMM d, y').format(request.createdAt)}',
                            style: Theme.of(context).textTheme.bodySmall?.copyWith(
                              color: Theme.of(context).colorScheme.onSurface.withOpacity(0.6),
                            ),
                          ),
                        ],
                      ),
                    ),
                        // Compact icon-only controls (flag + skip) top-right
                        Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            reportButton,
                            if (skipIconButton != null) Padding(
                              padding: const EdgeInsets.only(left: 8),
                              child: skipIconButton,
                            ),
                          ],
                        ),
                  ],
                ),

                const SizedBox(height: 16),

                Text(
                  request.details?.trim().isNotEmpty == true
                      ? request.details!.trim()
                      : 'Prayer request',
                  style: Theme.of(context).textTheme.bodyLarge?.copyWith(
                        fontWeight: FontWeight.w600,
                      ),
                  maxLines: 3,
                  overflow: TextOverflow.ellipsis,
                ),
            
            const SizedBox(height: 20),
            
            // Instructions
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: Theme.of(context).colorScheme.secondary.withOpacity(0.1),
                borderRadius: BorderRadius.circular(8),
                border: Border.all(
                  color: Theme.of(context).colorScheme.secondary.withOpacity(0.3),
                ),
              ),
              child: Row(
                children: [
                  Icon(
                    Icons.info_outline,
                    color: Theme.of(context).colorScheme.secondary,
                    size: 20,
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Text(
                      'Take a moment to pray for this request. When you\'re done, tap "I Prayed" to let us know you\'ve prayed.',
                      style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                        color: Theme.of(context).colorScheme.secondary,
                      ),
                    ),
                  ),
                ],
              ),
            ),
            
            const SizedBox(height: 20),
            
            // Complete button
            SizedBox(
              width: double.infinity,
              child: ElevatedButton.icon(
                onPressed: _isCompleting ? null : _completeTask,
                icon: _isCompleting
                    ? const SizedBox(
                        width: 16,
                        height: 16,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : const Icon(Icons.check),
                label: Text(_isCompleting ? 'Completing...' : 'I Prayed'),
                style: ElevatedButton.styleFrom(
                  backgroundColor: Theme.of(context).colorScheme.primary,
                  foregroundColor: Colors.white,
                  padding: const EdgeInsets.symmetric(vertical: 16),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
