import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/network/api_client.dart';
import '../../../../core/di/injection.dart';
import '../widgets/chapter_guide_bottom_sheet.dart';

class NavPage extends ConsumerStatefulWidget {
  const NavPage({super.key});

  @override
  ConsumerState<NavPage> createState() => _NavPageState();
}

class _NavPageState extends ConsumerState<NavPage> {
  bool _loading = false;


  // Comprehensive Topics - essential biblical themes for learning
  // Each section has 6 items for visual balance in 2-column grid
  final List<Map<String, dynamic>> _topicSections = const [
    {
      'title': 'Core Foundations',
      'items': [
        'Faith', 'Grace', 'The Gospel', 'Love',
        'Prayer', 'Worship'
      ],
    },
    {
      'title': 'Growing in Christ',
      'items': [
        'Obedience', 'Holiness', 'Humility', 'Service',
        'Wisdom', 'Patience'
      ],
    },
    {
      'title': 'Facing Challenges',
      'items': [
        'Peace', 'Hope', 'Comfort', 'Perseverance',
        'Suffering', 'Guidance'
      ],
    },
    {
      'title': 'Living Together',
      'items': [
        'Community', 'Family', 'Unity', 'Encouragement',
        'Justice', 'Mercy'
      ],
    },
    {
      'title': 'Understanding God',
      'items': [
        'God\'s Character', 'God\'s Promises', 'God\'s Will',
        'Salvation', 'Redemption', 'Eternal Life'
      ],
    },
    {
      'title': 'Daily Living',
      'items': [
        'Forgiveness', 'Thankfulness', 'Contentment',
        'Courage', 'Strength', 'Rest'
      ],
    },
  ];

  Future<void> _openSubjectVerses(BuildContext context, String subject, String type) async {
    if (_loading) return;
    setState(() { _loading = true; });
    try {
      final api = getIt<ApiClient>();
      final resp = await api.getSubjectChapters(subject: subject, type: type);
      if (resp.statusCode == 200 && (resp.data as Map<String, dynamic>)['success'] == true) {
        final data = resp.data as Map<String, dynamic>;

        // New format: 1 chapter with background
        final chapter = data['chapter'] as Map<String, dynamic>?;
        final background = data['background'] as Map<String, dynamic>?;

        if (chapter != null && background != null) {
          if (!mounted) return;
          final String? subtitle = null;

          await showModalBottomSheet(
            context: context,
            isScrollControlled: true,
            backgroundColor: Colors.transparent,
            builder: (_) => ChapterGuideBottomSheet(
              title: subject,
              subtitle: subtitle,
              chapterRef: chapter['ref'] as String? ?? '',
              background: background,
            ),
          );
        } else {
          if (!mounted) return;
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Unable to fetch chapter. Please try again.')),
          );
        }
      } else {
        if (!mounted) return;
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Unable to fetch chapter. Please try again.')),
        );
      }
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Error: $e')),
      );
    } finally {
      if (mounted) setState(() { _loading = false; });
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return SafeArea(
      child: SingleChildScrollView(
        child: Padding(
          padding: const EdgeInsets.all(24.0),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const SizedBox(height: 12),
              Text(
                'Chapter Guide',
                style: theme.textTheme.displaySmall?.copyWith(
                  fontWeight: FontWeight.bold,
                  color: theme.colorScheme.primary,
                  letterSpacing: -0.5,
                  fontSize: 32,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                'Discover chapters to learn about biblical topics',
                style: theme.textTheme.bodyLarge?.copyWith(
                  color: theme.colorScheme.onSurface.withOpacity(0.7),
                  fontSize: 16,
                  height: 1.35,
                ),
              ),
              const SizedBox(height: 24),
              ..._topicSections.map((s) => Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      _subsectionTitle(context, s['title'] as String),
                      const SizedBox(height: 10),
                      _grid(
                        context,
                        items: (s['items'] as List<dynamic>).cast<String>(),
                        onTap: (label) => _openSubjectVerses(context, label, 'topic'),
                      ),
                      const SizedBox(height: 18),
                    ],
                  )),
              const SizedBox(height: 24),
            ],
          ),
        ),
      ),
    );
  }

  Widget _subsectionTitle(BuildContext context, String title) {
    final theme = Theme.of(context);
    return Center(
      child: Text(
        title,
        style: theme.textTheme.titleLarge?.copyWith(
              fontWeight: FontWeight.w700,
              color: theme.colorScheme.primary,
              letterSpacing: 0.1,
              fontSize: 18,
            ) ?? const TextStyle(
              fontSize: 18,
              fontWeight: FontWeight.w700,
              color: Color(0xFF1B5E20),
            ),
      ),
    );
  }

  Widget _grid(
    BuildContext context, {
    required List<String> items,
    required void Function(String label) onTap,
  }) {
    return GridView.builder(
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
        crossAxisCount: 2,
        crossAxisSpacing: 12,
        mainAxisSpacing: 12,
        childAspectRatio: 2.4, // Taller cards to accommodate longer text and prevent cutoff
      ),
      itemCount: items.length,
      itemBuilder: (context, index) {
        final label = items[index];
        final theme = Theme.of(context);
        
        return InkWell(
          onTap: _loading ? null : () => onTap(label),
          borderRadius: BorderRadius.circular(16),
          child: Container(
            decoration: BoxDecoration(
              color: theme.colorScheme.surface, // Consistent surface color for all cards
              borderRadius: BorderRadius.circular(16),
              border: Border.all(
                color: theme.colorScheme.primary.withOpacity(0.15),
                width: 1.5,
              ),
              boxShadow: [
                BoxShadow(
                  color: theme.colorScheme.primary.withOpacity(0.08),
                  blurRadius: 12,
                  offset: const Offset(0, 4),
                ),
              ],
            ),
            child: Stack(
              children: [
                // Consistent subtle pattern on all cards - diagonal accent
                Positioned(
                  right: 0,
                  top: 0,
                  child: ClipRRect(
                    borderRadius: const BorderRadius.only(
                      topRight: Radius.circular(16),
                      bottomLeft: Radius.circular(40),
                    ),
                    child: Container(
                      width: 60,
                      height: 60,
                      decoration: BoxDecoration(
                        gradient: LinearGradient(
                          begin: Alignment.topRight,
                          end: Alignment.bottomLeft,
                          colors: [
                            theme.colorScheme.primary.withOpacity(0.08),
                            theme.colorScheme.primary.withOpacity(0.03),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
                // Centered label with icon
                Center(
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        // Small icon accent - consistent across all cards
                        Icon(
                          Icons.book_outlined,
                          size: 20,
                          color: theme.colorScheme.primary.withOpacity(0.6),
                        ),
                        const SizedBox(height: 8),
                        Text(
                          label,
                          textAlign: TextAlign.center,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: theme.textTheme.titleMedium?.copyWith(
                                fontWeight: FontWeight.w600,
                                letterSpacing: 0.2,
                                color: theme.colorScheme.onSurface,
                                fontSize: 14,
                                height: 1.3,
                              ) ?? TextStyle(
                                fontSize: 14,
                                fontWeight: FontWeight.w600,
                                letterSpacing: 0.2,
                                color: theme.colorScheme.onSurface,
                                height: 1.3,
                              ),
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            ),
          ),
        );
      },
    );
  }
}
