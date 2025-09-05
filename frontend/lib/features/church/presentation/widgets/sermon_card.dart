import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../../core/models/church.dart';

class SermonCard extends StatelessWidget {
  final Sermon sermon;

  const SermonCard({
    super.key,
    required this.sermon,
  });

  @override
  Widget build(BuildContext context) {
    final isUpcoming = sermon.startsAt.isAfter(DateTime.now());
    
    return Card(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Image
          if (sermon.imageUrl != null) ...[
            ClipRRect(
              borderRadius: const BorderRadius.vertical(top: Radius.circular(12)),
              child: Image.network(
                sermon.imageUrl!,
                height: 200,
                width: double.infinity,
                fit: BoxFit.cover,
                errorBuilder: (context, error, stackTrace) {
                  return Container(
                    height: 200,
                    color: Theme.of(context).colorScheme.surface,
                    child: Icon(
                      Icons.church,
                      size: 60,
                      color: Theme.of(context).colorScheme.primary.withOpacity(0.5),
                    ),
                  );
                },
              ),
            ),
          ],
          
          Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                // Church name and mode
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        sermon.church.name,
                        style: Theme.of(context).textTheme.titleMedium?.copyWith(
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                      decoration: BoxDecoration(
                        color: _getModeColor(context).withOpacity(0.1),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Text(
                        _getModeText(),
                        style: Theme.of(context).textTheme.labelSmall?.copyWith(
                          color: _getModeColor(context),
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                    ),
                  ],
                ),
                
                const SizedBox(height: 8),
                
                // Sermon title
                if (sermon.title != null) ...[
                  Text(
                    sermon.title!,
                    style: Theme.of(context).textTheme.headlineSmall?.copyWith(
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  const SizedBox(height: 8),
                ],
                
                // Description
                if (sermon.description != null) ...[
                  Text(
                    sermon.description!,
                    style: Theme.of(context).textTheme.bodyMedium,
                    maxLines: 3,
                    overflow: TextOverflow.ellipsis,
                  ),
                  const SizedBox(height: 12),
                ],
                
                // Date and time
                Row(
                  children: [
                    Icon(
                      isUpcoming ? Icons.schedule : Icons.history,
                      size: 16,
                      color: Theme.of(context).colorScheme.onSurface.withOpacity(0.6),
                    ),
                    const SizedBox(width: 4),
                    Text(
                      DateFormat('MMM d, y • h:mm a').format(sermon.startsAt),
                      style: Theme.of(context).textTheme.bodySmall?.copyWith(
                        color: Theme.of(context).colorScheme.onSurface.withOpacity(0.6),
                      ),
                    ),
                    if (sermon.endsAt != null) ...[
                      Text(
                        ' - ${DateFormat('h:mm a').format(sermon.endsAt!)}',
                        style: Theme.of(context).textTheme.bodySmall?.copyWith(
                          color: Theme.of(context).colorScheme.onSurface.withOpacity(0.6),
                        ),
                      ),
                    ],
                  ],
                ),
                
                // Location
                if (sermon.locationText != null) ...[
                  const SizedBox(height: 4),
                  Row(
                    children: [
                      Icon(
                        Icons.location_on,
                        size: 16,
                        color: Theme.of(context).colorScheme.onSurface.withOpacity(0.6),
                      ),
                      const SizedBox(width: 4),
                      Expanded(
                        child: Text(
                          sermon.locationText!,
                          style: Theme.of(context).textTheme.bodySmall?.copyWith(
                            color: Theme.of(context).colorScheme.onSurface.withOpacity(0.6),
                          ),
                        ),
                      ),
                    ],
                  ),
                ],
                
                const SizedBox(height: 16),
                
                // Action buttons
                Row(
                  children: [
                    if (isUpcoming && sermon.livestreamUrl != null) ...[
                      Expanded(
                        child: OutlinedButton.icon(
                          onPressed: () => _launchUrl(sermon.livestreamUrl!),
                          icon: const Icon(Icons.play_arrow),
                          label: const Text('Watch Live'),
                        ),
                      ),
                      const SizedBox(width: 8),
                    ],
                    if (!isUpcoming && sermon.videoUrl != null) ...[
                      Expanded(
                        child: OutlinedButton.icon(
                          onPressed: () => _launchUrl(sermon.videoUrl!),
                          icon: const Icon(Icons.play_circle),
                          label: const Text('Watch'),
                        ),
                      ),
                      const SizedBox(width: 8),
                    ],
                    if (!isUpcoming && sermon.audioUrl != null) ...[
                      Expanded(
                        child: OutlinedButton.icon(
                          onPressed: () => _launchUrl(sermon.audioUrl!),
                          icon: const Icon(Icons.headphones),
                          label: const Text('Listen'),
                        ),
                      ),
                      const SizedBox(width: 8),
                    ],
                    if (sermon.church.website != null) ...[
                      Expanded(
                        child: OutlinedButton.icon(
                          onPressed: () => _launchUrl(sermon.church.website!),
                          icon: const Icon(Icons.language),
                          label: const Text('Website'),
                        ),
                      ),
                    ],
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  String _getModeText() {
    switch (sermon.mode) {
      case 'IN_PERSON':
        return 'In Person';
      case 'LIVESTREAM':
        return 'Livestream';
      case 'HYBRID':
        return 'Hybrid';
      default:
        return sermon.mode;
    }
  }

  Color _getModeColor(BuildContext context) {
    switch (sermon.mode) {
      case 'IN_PERSON':
        return Colors.blue;
      case 'LIVESTREAM':
        return Colors.red;
      case 'HYBRID':
        return Colors.purple;
      default:
        return Theme.of(context).colorScheme.primary;
    }
  }

  Future<void> _launchUrl(String url) async {
    final uri = Uri.parse(url);
    if (await canLaunchUrl(uri)) {
      await launchUrl(uri);
    }
  }
}
