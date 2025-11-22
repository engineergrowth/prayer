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

  // Topics - Essential biblical themes for learning (matches database exactly)
  final List<String> _topics = const [
    'Faith', 'Grace', 'The Gospel', 'Love', 'Prayer', 'Worship',
    'Obedience', 'Holiness', 'Humility', 'Service', 'Wisdom', 'Patience',
    'Peace', 'Hope', 'Comfort', 'Perseverance', 'Suffering', 'Guidance',
    'Community', 'Family', 'Unity', 'Encouragement', 'Justice', 'Mercy',
    'God\'s Character', 'God\'s Promises', 'God\'s Will', 'Salvation', 'Redemption', 'Eternal Life',
    'Forgiveness', 'Thankfulness', 'Contentment', 'Courage', 'Strength', 'Rest'
  ];

  // Feelings - Tags with 4+ chapters (all 18 tags have 4+)
  final List<String> _feelings = const [
    'Joyful', 'Peaceful', 'Grateful', 'Hopeful', 'Encouraged', 'Content',
    'Anxious', 'Sad', 'Angry', 'Frustrated', 'Overwhelmed', 'Discouraged',
    'Confused', 'Lonely', 'Afraid', 'Numb', 'Restless', 'Uncertain'
  ];

  // Challenges - Tags with 4+ chapters (excluding: Cravings: 1, Job Loss: 1)
  final List<String> _challenges = const [
    'Sobriety', 'Addiction', 'Temptation', 'Relapse',
    'Depression', 'Anxiety', 'Trauma', 'Grief', 'Loss',
    'Conflict', 'Loneliness', 'Divorce', 'Betrayal', 'Heartbreak',
    'Financial Stress', 'Health Issues', 'Major Decisions',
    'Doubt', 'Spiritual Dryness', 'Unanswered Prayer'
  ];

  // Life Stages - Tags with 4+ chapters (excluding: Midlife: 1, Retirement: 2, Empty Nest not in database)
  final List<String> _lifeStages = const [
    'New Believer', 'Seeking', 'Questioning Faith',
    'Dating', 'Engaged', 'Newlywed', 'Marriage', 'Parenting',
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
              // Version picker in top-right corner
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
              const SizedBox(height: 16),
              Center(
                child: Text(
                  'Chapter Compass',
                  style: theme.textTheme.displaySmall?.copyWith(
                    fontWeight: FontWeight.bold,
                    color: theme.colorScheme.primary,
                    letterSpacing: -0.5,
                    fontSize: 32,
                  ),
                ),
              ),
              const SizedBox(height: 24),

              // Topics Section with chips
              _subsectionTitle(context, 'Topics'),
              const SizedBox(height: 8),
              Text(
                'Explore essential biblical themes for spiritual growth',
                style: theme.textTheme.bodyMedium?.copyWith(
                  color: theme.colorScheme.onSurface.withOpacity(0.6),
                  fontSize: 14,
                ),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 12),
              _buildChipSection(
                context,
                items: _topics,
                onTap: (tag) => _openSubjectVerses(context, tag, 'topic'),
              ),
              const SizedBox(height: 28),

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
                onTap: (tag) => _openSubjectVerses(context, tag, 'mood'),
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
                onTap: (tag) => _openSubjectVerses(context, tag, 'challenge'),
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
                onTap: (tag) => _openSubjectVerses(context, tag, 'lifeStage'),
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
    required void Function(String tag) onTap,
  }) {
    final theme = Theme.of(context);

    return Wrap(
      spacing: 10,
      runSpacing: 10,
      alignment: WrapAlignment.center,
      children: items.map((tag) {
        return GestureDetector(
          onTap: _loading ? null : () => onTap(tag),
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
            decoration: BoxDecoration(
              color: theme.colorScheme.primary.withOpacity(0.1),
              borderRadius: BorderRadius.circular(20),
              border: Border.all(
                color: theme.colorScheme.primary.withOpacity(0.3),
                width: 1,
              ),
            ),
            child: Text(
              tag,
              style: theme.textTheme.labelMedium?.copyWith(
                color: theme.colorScheme.primary,
                fontWeight: FontWeight.w600,
                fontSize: 14,
              ),
            ),
          ),
        );
      }).toList(),
    );
  }
}
