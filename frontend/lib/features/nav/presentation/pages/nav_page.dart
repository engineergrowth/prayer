import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/network/api_client.dart';
import '../../../../core/di/injection.dart';
import '../../../bible/providers/bible_provider.dart';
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
    final versionsAsync = ref.watch(bibleVersionsProvider);
    final currentVersionAsync = ref.watch(currentBibleVersionProvider);
    final currentVersion = currentVersionAsync.value ?? 'NLT';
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
              const SizedBox(height: 16),
              Align(
                alignment: Alignment.centerRight,
                child: versionsAsync.when(
                  data: (versions) => _buildTranslationSelector(
                    context,
                    versions,
                    currentVersion,
                  ),
                  loading: () => const SizedBox.shrink(),
                  error: (_, __) => const SizedBox.shrink(),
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

  Widget _grid(
    BuildContext context, {
    required List<String> items,
    required void Function(String label) onTap,
  }) {
    final screenWidth = MediaQuery.of(context).size.width;
    final isTablet = screenWidth > 600;
    final textSize = isTablet ? 17.0 : 15.0;

    final gradients = [
      [const Color(0xFFF0F7F2), const Color(0xFFE0F1E6)],
      [const Color(0xFFEDF6F0), const Color(0xFFDCEDE3)],
      [const Color(0xFFF2F9F4), const Color(0xFFE3F2E7)],
      [const Color(0xFFEEF7F1), const Color(0xFFDDEFE5)],
    ];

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

        return Material(
          color: Colors.transparent,
          child: InkWell(
            onTap: _loading ? null : () => onTap(label),
            borderRadius: BorderRadius.circular(12),
            child: Container(
              decoration: BoxDecoration(
                color: const Color(0xFFE8F2EB),
                borderRadius: BorderRadius.circular(16),
                border: Border.all(
                  color: const Color(0xFF9FBEAA),
                  width: 1,
                ),
                boxShadow: [
                  BoxShadow(
                    color: Colors.black.withOpacity(0.03),
                    blurRadius: 6,
                    offset: const Offset(0, 2),
                  ),
                ],
              ),
              child: Padding(
                padding: const EdgeInsets.all(12),
                child: Row(
                  children: [
                    Expanded(
                      child: Center(
                        child: Text(
                          label,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: theme.textTheme.bodyMedium?.copyWith(
                            fontWeight: FontWeight.w600,
                            color: theme.colorScheme.primary,
                            fontSize: textSize,
                            height: 1.4,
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

  Widget _buildTranslationSelector(
    BuildContext context,
    List<Map<String, String>> versions,
    String currentVersion,
  ) {
    return InkWell(
      onTap: () => _showTranslationPicker(context, versions, currentVersion),
      borderRadius: BorderRadius.circular(10),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
        decoration: BoxDecoration(
          color: Theme.of(context).colorScheme.primary.withOpacity(0.1),
          borderRadius: BorderRadius.circular(10),
          border: Border.all(
            color: Theme.of(context).colorScheme.primary.withOpacity(0.2),
            width: 1,
          ),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              _formatAbbreviation(currentVersion),
              style: TextStyle(
                fontSize: 14,
                fontWeight: FontWeight.w600,
                color: Theme.of(context).colorScheme.primary,
              ),
            ),
            const SizedBox(width: 6),
            Icon(
              Icons.arrow_drop_down,
              color: Theme.of(context).colorScheme.primary,
              size: 20,
            ),
          ],
        ),
      ),
    );
  }

  void _showTranslationPicker(
    BuildContext context,
    List<Map<String, String>> versions,
    String currentVersion,
  ) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      constraints: BoxConstraints(
        maxHeight: MediaQuery.of(context).size.height * 0.85,
      ),
      builder: (context) => Container(
        decoration: const BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
        ),
        child: SafeArea(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                padding: const EdgeInsets.fromLTRB(24, 20, 20, 16),
                decoration: BoxDecoration(
                  border: Border(
                    bottom: BorderSide(
                      color: const Color(0xFFE5E7EB),
                      width: 1,
                    ),
                  ),
                ),
                child: Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.all(8),
                      decoration: BoxDecoration(
                        color: Theme.of(context).colorScheme.primary.withOpacity(0.1),
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: Icon(
                        Icons.menu_book,
                        size: 20,
                        color: Theme.of(context).colorScheme.primary,
                      ),
                    ),
                    const SizedBox(width: 12),
                    Text(
                      'Choose Translation',
                      style: Theme.of(context).textTheme.titleLarge?.copyWith(
                            fontWeight: FontWeight.w700,
                            letterSpacing: -0.3,
                          ),
                    ),
                    const Spacer(),
                    IconButton(
                      icon: const Icon(Icons.close, size: 24),
                      onPressed: () => Navigator.of(context).pop(),
                      color: const Color(0xFF9CA3AF),
                    ),
                  ],
                ),
              ),
              Flexible(
                child: ListView.builder(
                  shrinkWrap: true,
                  padding: const EdgeInsets.all(16),
                  itemCount: versions.length,
                  itemBuilder: (context, index) {
                    final version = versions[index];
                    final isSelected = version['abbreviation']! == currentVersion;
                    return Padding(
                      padding: const EdgeInsets.only(bottom: 8),
                      child: Material(
                        color: Colors.transparent,
                        child: InkWell(
                          onTap: () async {
                            final service = ref.read(bibleServiceProvider);
                            await service.updateVersion(version['abbreviation']!);
                            ref.invalidate(bibleBooksProvider);
                            ref.invalidate(currentBibleVersionProvider);
                            if (context.mounted) {
                              Navigator.of(context).pop();
                            }
                          },
                          borderRadius: BorderRadius.circular(12),
                          child: Container(
                            padding: const EdgeInsets.all(16),
                            decoration: BoxDecoration(
                              color: isSelected
                                  ? Theme.of(context).colorScheme.primary.withOpacity(0.08)
                                  : const Color(0xFFF8FAF9),
                              borderRadius: BorderRadius.circular(12),
                              border: Border.all(
                                color: isSelected
                                    ? Theme.of(context).colorScheme.primary.withOpacity(0.3)
                                    : const Color(0xFFE5E7EB),
                                width: isSelected ? 2 : 1,
                              ),
                            ),
                            child: Row(
                              children: [
                                Container(
                                  width: 24,
                                  height: 24,
                                  decoration: BoxDecoration(
                                    color: isSelected
                                        ? Theme.of(context).colorScheme.primary
                                        : Colors.transparent,
                                    shape: BoxShape.circle,
                                    border: isSelected
                                        ? null
                                        : Border.all(
                                            color: const Color(0xFFE5E7EB),
                                            width: 2,
                                          ),
                                  ),
                                  child: isSelected
                                      ? const Icon(Icons.check, size: 16, color: Colors.white)
                                      : null,
                                ),
                                const SizedBox(width: 16),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        version['abbreviation']!,
                                        style: Theme.of(context).textTheme.titleMedium?.copyWith(
                                              fontWeight: FontWeight.w700,
                                              color: isSelected
                                                  ? Theme.of(context).colorScheme.primary
                                                  : const Color(0xFF1F2937),
                                            ),
                                      ),
                                      const SizedBox(height: 2),
                                      Text(
                                        version['name'] ?? '',
                                        style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                                              color: const Color(0xFF6B7280),
                                              height: 1.4,
                                            ),
                                      ),
                                    ],
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ),
                    );
                  },
                ),
              ),
              const SizedBox(height: 16),
            ],
          ),
        ),
      ),
    );
  }

  String _formatAbbreviation(String abbreviation) {
    if (abbreviation.length <= 3) return abbreviation.toUpperCase();
    return abbreviation.substring(0, 3).toUpperCase();
  }
}
