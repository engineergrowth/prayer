import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/network/api_client.dart';
import '../../../../core/di/injection.dart';
import '../../../bible/providers/bible_provider.dart';
import '../../../bible/presentation/widgets/translation_picker_sheet.dart';
import '../widgets/chapter_guide_bottom_sheet.dart';

class NavPage extends ConsumerStatefulWidget {
  const NavPage({super.key});

  @override
  ConsumerState<NavPage> createState() => _NavPageState();
}

class _NavPageState extends ConsumerState<NavPage> {
  bool _loading = false;
  String _selectedFeelingsTag = '';
  String _selectedChallengesTag = '';
  String _selectedLifeStagesTag = '';

  // Comprehensive Topics - essential biblical themes for learning
  // Each section has 6 items for visual balance in 2-column grid
  final List<Map<String, dynamic>> _topicSections = const [
    {
      'title': 'Core Foundations',
      'items': ['Faith', 'Grace', 'The Gospel', 'Love', 'Prayer', 'Worship'],
    },
    {
      'title': 'Growing in Christ',
      'items': [
        'Obedience',
        'Holiness',
        'Humility',
        'Service',
        'Wisdom',
        'Patience'
      ],
    },
    {
      'title': 'Facing Challenges',
      'items': [
        'Peace',
        'Hope',
        'Comfort',
        'Perseverance',
        'Suffering',
        'Guidance'
      ],
    },
    {
      'title': 'Living Together',
      'items': [
        'Community',
        'Family',
        'Unity',
        'Encouragement',
        'Justice',
        'Mercy'
      ],
    },
    {
      'title': 'Understanding God',
      'items': [
        'God\'s Character',
        'God\'s Promises',
        'God\'s Will',
        'Salvation',
        'Redemption',
        'Eternal Life'
      ],
    },
    {
      'title': 'Daily Living',
      'items': [
        'Forgiveness',
        'Thankfulness',
        'Contentment',
        'Courage',
        'Strength',
        'Rest'
      ],
    },
  ];

  // Feelings - Tags with 4+ chapters (excluding Numb: 2 chapters)
  final List<String> _feelings = const [
    'Joyful', 'Peaceful', 'Grateful', 'Hopeful', 'Encouraged', 'Content',
    'Anxious', 'Sad', 'Angry', 'Frustrated', 'Overwhelmed', 'Discouraged',
    'Confused', 'Lonely', 'Afraid', 'Restless', 'Uncertain'
  ];

  // Challenges - Tags with 4+ chapters (excluding: Cravings: 1, Job Loss: 1, Relapse: 2, Loneliness: 3)
  final List<String> _challenges = const [
    'Sobriety', 'Addiction', 'Recovery', 'Temptation',
    'Depression', 'Anxiety', 'Trauma', 'Grief', 'Loss',
    'Conflict', 'Divorce', 'Betrayal', 'Heartbreak',
    'Financial Stress', 'Health Issues', 'Major Decisions',
    'Doubt', 'Spiritual Dryness', 'Unanswered Prayer'
  ];

  // Life Stages - Tags with 4+ chapters (excluding: Midlife: 1, Retirement: 2)
  final List<String> _lifeStages = const [
    'New Believer', 'Seeking', 'Questioning Faith',
    'Dating', 'Engaged', 'Newlywed', 'Marriage', 'Parenting', 'Empty Nest',
    'Career', 'Illness', 'Aging',
    'Moving', 'Loss of Loved One', 'New Job', 'Crisis'
  ];

  Future<void> _openSubjectVerses(
      BuildContext context, String subject, String type) async {
    if (_loading) return;
    setState(() {
      _loading = true;
    });
    try {
      final api = getIt<ApiClient>();
      final resp = await api.getSubjectChapters(subject: subject, type: type);
      if (resp.statusCode == 200 &&
          (resp.data as Map<String, dynamic>)['success'] == true) {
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
            const SnackBar(
                content: Text('Unable to fetch chapter. Please try again.')),
          );
        }
      } else {
        if (!mounted) return;
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
              content: Text('Unable to fetch chapter. Please try again.')),
        );
      }
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Error: $e')),
      );
    } finally {
      if (mounted)
        setState(() {
          _loading = false;
        });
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
                        onTap: (label) =>
                            _openSubjectVerses(context, label, 'topic'),
                      ),
                      const SizedBox(height: 18),
                    ],
                  )),
              const SizedBox(height: 24),

              // Feelings Section with chips
              _subsectionTitle(context, 'Feelings'),
              const SizedBox(height: 8),
              Text(
                'Find chapters that speak to how you\'re feeling right now',
                style: theme.textTheme.bodyMedium?.copyWith(
                  color: theme.colorScheme.onSurface.withOpacity(0.6),
                  fontSize: 14,
                ),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 12),
              _buildChipSection(
                context,
                items: _feelings,
                selectedTag: _selectedFeelingsTag,
                onTap: (tag) {
                  setState(() {
                    _selectedFeelingsTag = tag;
                  });
                  _openSubjectVerses(context, tag, 'mood');
                },
              ),
              const SizedBox(height: 28),

              // Challenges Section with chips
              _subsectionTitle(context, 'Challenges'),
              const SizedBox(height: 8),
              Text(
                'Discover wisdom for the struggles you\'re facing',
                style: theme.textTheme.bodyMedium?.copyWith(
                  color: theme.colorScheme.onSurface.withOpacity(0.6),
                  fontSize: 14,
                ),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 12),
              _buildChipSection(
                context,
                items: _challenges,
                selectedTag: _selectedChallengesTag,
                onTap: (tag) {
                  setState(() {
                    _selectedChallengesTag = tag;
                  });
                  _openSubjectVerses(context, tag, 'challenge');
                },
              ),
              const SizedBox(height: 28),

              // Life Stages Section with chips
              _subsectionTitle(context, 'Life Stages'),
              const SizedBox(height: 8),
              Text(
                'Find guidance for your current season of life',
                style: theme.textTheme.bodyMedium?.copyWith(
                  color: theme.colorScheme.onSurface.withOpacity(0.6),
                  fontSize: 14,
                ),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 12),
              _buildChipSection(
                context,
                items: _lifeStages,
                selectedTag: _selectedLifeStagesTag,
                onTap: (tag) {
                  setState(() {
                    _selectedLifeStagesTag = tag;
                  });
                  _openSubjectVerses(context, tag, 'lifeStage');
                },
              ),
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
            ) ??
            const TextStyle(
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
    showTranslationPickerSheet(
      context: context,
      versions: versions,
      currentVersion: currentVersion,
      onVersionSelected: (abbreviation) async {
        final service = ref.read(bibleServiceProvider);
        await service.updateVersion(abbreviation);
        ref.invalidate(bibleBooksProvider);
        ref.invalidate(currentBibleVersionProvider);
      },
    );
  }

  String _formatAbbreviation(String abbreviation) {
    if (abbreviation.length <= 3) return abbreviation.toUpperCase();
    return abbreviation.substring(0, 3).toUpperCase();
  }

  Widget _buildChipSection(
    BuildContext context, {
    required List<String> items,
    required String selectedTag,
    required void Function(String tag) onTap,
  }) {
    final theme = Theme.of(context);

    return Wrap(
      spacing: 10,
      runSpacing: 10,
      alignment: WrapAlignment.center,
      children: items.map((tag) {
        final isSelected = tag == selectedTag;
        return GestureDetector(
          onTap: _loading ? null : () => onTap(tag),
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
            decoration: BoxDecoration(
              color: isSelected
                  ? theme.colorScheme.primary
                  : Colors.white,
              borderRadius: BorderRadius.circular(20),
              border: Border.all(
                color: isSelected
                    ? theme.colorScheme.primary
                    : const Color(0xFFE5E7EB),
                width: 1,
              ),
            ),
            child: Text(
              tag,
              style: theme.textTheme.labelMedium?.copyWith(
                color: isSelected
                    ? Colors.white
                    : const Color(0xFF6B7280),
                fontWeight: FontWeight.w600,
                fontSize: 13,
              ),
            ),
          ),
        );
      }).toList(),
    );
  }
}
