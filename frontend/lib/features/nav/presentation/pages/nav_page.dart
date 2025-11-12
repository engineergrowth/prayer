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
              fontSize: 20,
            ) ?? const TextStyle(
              fontSize: 20,
              fontWeight: FontWeight.w700,
              color: Color(0xFF1B5E20),
            ),
      ),
    );
  }

  List<Map<String, Color>> _getGradientColors() {
    return [
      {'start': const Color(0xFFE8F5E9), 'end': const Color(0xFFC8E6C9)}, // Very light mint to soft sage
      {'start': const Color(0xFFE8F5E9), 'end': const Color(0xFFA5D6A7)}, // Light mint to soft emerald
      {'start': const Color(0xFFF1F8E9), 'end': const Color(0xFFDCEDC8)}, // Soft lime to light olive
      {'start': const Color(0xFFE8F5E9), 'end': const Color(0xFF81C784)}, // Pale mint to medium green
      {'start': const Color(0xFFF1F8E9), 'end': const Color(0xFFC5E1A5)}, // Light pistachio to soft moss
      {'start': const Color(0xFFF1F8E9), 'end': const Color(0xFFAED581)}, // Light lime to fresh green
    ];
  }

  Widget _grid(
    BuildContext context, {
    required List<String> items,
    required void Function(String label) onTap,
  }) {
    final gradients = _getGradientColors();
    final screenWidth = MediaQuery.of(context).size.width;
    final isTablet = screenWidth > 600;

    // Scale up for tablets
    final circleSize = isTablet ? 42.0 : 32.0;
    final letterSize = isTablet ? 20.0 : 16.0;
    final textSize = isTablet ? 17.0 : 14.0;

    return GridView.builder(
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
        crossAxisCount: 2,
        crossAxisSpacing: 10,
        mainAxisSpacing: 10,
        childAspectRatio: 2.5,
      ),
      itemCount: items.length,
      itemBuilder: (context, index) {
        final label = items[index];
        final theme = Theme.of(context);
        final gradient = gradients[index % gradients.length];
        final firstLetter = label.isNotEmpty ? label[0].toUpperCase() : '';

        return Material(
          color: Colors.transparent,
          child: InkWell(
            onTap: _loading ? null : () => onTap(label),
            borderRadius: BorderRadius.circular(12),
            child: Container(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                  colors: [gradient['start']!, gradient['end']!],
                ),
                borderRadius: BorderRadius.circular(12),
                boxShadow: [
                  BoxShadow(
                    color: gradient['end']!.withOpacity(0.3),
                    blurRadius: 8,
                    offset: const Offset(0, 3),
                  ),
                ],
              ),
              child: Padding(
                padding: const EdgeInsets.all(12),
                child: Row(
                  children: [
                    Container(
                      width: circleSize,
                      height: circleSize,
                      decoration: BoxDecoration(
                        color: theme.colorScheme.primary.withOpacity(0.15),
                        shape: BoxShape.circle,
                      ),
                      child: Center(
                        child: Text(
                          firstLetter,
                          style: TextStyle(
                            fontSize: letterSize,
                            fontWeight: FontWeight.bold,
                            color: theme.colorScheme.primary,
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: FittedBox(
                        fit: BoxFit.scaleDown,
                        alignment: Alignment.centerLeft,
                        child: Text(
                          label,
                          textAlign: TextAlign.left,
                          maxLines: 1,
                          style: theme.textTheme.bodyMedium?.copyWith(
                            fontWeight: FontWeight.w600,
                            color: theme.colorScheme.primary,
                            fontSize: textSize,
                            height: 1.3,
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        );
      },
    );
  }
}
