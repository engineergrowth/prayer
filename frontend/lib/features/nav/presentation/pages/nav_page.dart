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
  int _selectedLane = 0;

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
    'Depression', 'Trauma', 'Grief', 'Loss',
    'Conflict', 'Divorce', 'Betrayal', 'Heartbreak',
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
    if (_loading) {
      debugPrint('Compass: load in progress, ignoring tap on $subject');
      return;
    }
    _loading = true;
    if (mounted) {
      setState(() {});
    }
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

  Future<void> _openHistory(BuildContext context) async {
    // Use a stable context from the state to avoid using a disposed sheet context
    final rootContext = context;
    if (_loading) return;
    setState(() {
      _loading = true;
    });
    try {
      final api = getIt<ApiClient>();
      final resp = await api.getChapterGuideHistory();
      if (resp.statusCode == 200 && (resp.data as Map<String, dynamic>)['success'] == true) {
        final data = resp.data as Map<String, dynamic>;
        final history = data['history'] as List<dynamic>? ?? [];
        if (!mounted) return;
        if (history.isEmpty) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('No history yet.')),
          );
          return;
        }
        await showModalBottomSheet(
          context: rootContext,
          isScrollControlled: true,
          backgroundColor: Colors.transparent,
          builder: (ctx) {
            return DraggableScrollableSheet(
              initialChildSize: 0.6,
              minChildSize: 0.4,
              maxChildSize: 0.9,
              builder: (context, scrollController) {
                String labelForType(String t) {
                  switch (t) {
                    case 'mood':
                      return 'Feelings';
                    case 'challenge':
                      return 'Challenges';
                    case 'lifeStage':
                      return 'Life Stages';
                    default:
                      return 'Topics';
                  }
                }

                return Container(
                  decoration: BoxDecoration(
                    color: Theme.of(context).scaffoldBackgroundColor,
                    borderRadius: const BorderRadius.vertical(top: Radius.circular(20)),
                    boxShadow: [
                      BoxShadow(
                        color: Colors.black.withOpacity(0.08),
                        blurRadius: 16,
                        offset: const Offset(0, -4),
                      ),
                    ],
                  ),
                  child: SafeArea(
                    top: false,
                    child: Column(
                      children: [
                        Container(
                          margin: const EdgeInsets.only(top: 10, bottom: 8),
                          width: 40,
                          height: 4,
                          decoration: BoxDecoration(
                            color: Theme.of(context).colorScheme.onSurface.withOpacity(0.2),
                            borderRadius: BorderRadius.circular(2),
                          ),
                        ),
                        Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 8),
                          child: Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Text(
                                'Recent Compass picks',
                                style: Theme.of(context).textTheme.titleMedium?.copyWith(
                                      fontWeight: FontWeight.w800,
                                      color: Theme.of(context).colorScheme.primary,
                                    ),
                              ),
                              IconButton(
                                icon: const Icon(Icons.close),
                                onPressed: () => Navigator.of(context).pop(),
                              ),
                            ],
                          ),
                        ),
                        const Divider(height: 1),
                        Expanded(
                          child: ListView.separated(
                            controller: scrollController,
                            itemCount: history.length,
                            separatorBuilder: (_, __) => const Divider(height: 1),
                            itemBuilder: (ctx, i) {
                              final item = history[i] as Map<String, dynamic>;
                              final subject = item['subject'] as String? ?? '';
                              final type = item['type'] as String? ?? '';
                              final chapter = item['chapterRef'] as String? ?? '';
                              final typeLabel = labelForType(type);
                              return ListTile(
                                contentPadding: const EdgeInsets.symmetric(horizontal: 20, vertical: 6),
                                title: Text(
                                  subject,
                                  style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 16),
                                ),
                                subtitle: Text(
                                  '$typeLabel • ${chapter.isNotEmpty ? chapter : 'Chapter'}',
                                  style: TextStyle(color: Theme.of(context).colorScheme.onSurface.withOpacity(0.7)),
                                ),
                                trailing: const Icon(Icons.chevron_right),
                                onTap: () async {
                                  Navigator.of(ctx).pop();
                                  try {
                                    final api = getIt<ApiClient>();
                                    final resp = await api.getChapterGuideDetails(
                                      subject: subject,
                                      chapterRef: chapter,
                                      type: type.isNotEmpty ? type : 'topic',
                                    );
                                    if (resp.statusCode == 200 && (resp.data as Map<String, dynamic>)['success'] == true) {
                                      final data = resp.data as Map<String, dynamic>;
                                      final chapterData = data['chapter'] as Map<String, dynamic>?;
                                      final background = data['background'] as Map<String, dynamic>?;
                                      if (chapterData != null && background != null) {
                                        await showModalBottomSheet(
                                          context: rootContext,
                                          isScrollControlled: true,
                                          backgroundColor: Colors.transparent,
                                          builder: (_) => ChapterGuideBottomSheet(
                                            title: subject,
                                            subtitle: null,
                                            chapterRef: chapterData['ref'] as String? ?? chapter,
                                            background: background,
                                          ),
                                        );
                                        return;
                                      }
                                    }
                                    _openSubjectVerses(rootContext, subject, type.isNotEmpty ? type : 'topic');
                                  } catch (e) {
                                    _openSubjectVerses(rootContext, subject, type.isNotEmpty ? type : 'topic');
                                  }
                                },
                              );
                            },
                          ),
                        ),
                      ],
                    ),
                  ),
                );
              },
            );
          },
        );
      }
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Error loading history: $e')),
      );
    } finally {
      _loading = false;
      if (mounted) {
        setState(() {});
      }
    }
  }


  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final versionsAsync = ref.watch(bibleVersionsProvider);
    final currentVersionAsync = ref.watch(currentBibleVersionProvider);
    final currentVersion = currentVersionAsync.value ?? 'NLT';

    final lanes = [
      {
        'label': 'Topics',
        'type': 'topic',
        'subtitle': 'Explore essential biblical themes for spiritual growth',
        'items': _topics,
      },
      {
        'label': 'Feelings',
        'type': 'mood',
        'subtitle': 'Find chapters that speak to how you’re feeling right now',
        'items': _feelings,
      },
      {
        'label': 'Challenges',
        'type': 'challenge',
        'subtitle': 'Discover wisdom for the struggles you’re facing',
        'items': _challenges,
      },
      {
        'label': 'Life Stages',
        'type': 'lifeStage',
        'subtitle': 'Find guidance for your current season of life',
        'items': _lifeStages,
      },
    ];

    final activeLane = lanes[_selectedLane];
    final activeItems = List<String>.from(activeLane['items'] as List<String>)
      ..sort((a, b) => a.toLowerCase().compareTo(b.toLowerCase()));
    final activeType = activeLane['type'] as String;
    final activeSubtitle = activeLane['subtitle'] as String;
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

                            _buildLaneSelector(theme, lanes),
              const SizedBox(height: 16),
              Text(
                activeSubtitle,
                style: theme.textTheme.bodyMedium?.copyWith(
                  color: theme.colorScheme.onSurface.withOpacity(0.6),
                  fontSize: 14,
                ),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 16),
              _buildTileGrid(
                context,
                items: activeItems,
                onTap: (tag) => _openSubjectVerses(context, tag, activeType),
              ),
              const SizedBox(height: 24),
              Center(
                child: OutlinedButton.icon(
                  icon: const Icon(Icons.history, size: 18),
                  label: const Text('History'),
                  style: OutlinedButton.styleFrom(
                    padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 12),
                    side: BorderSide(
                      color: theme.colorScheme.primary.withOpacity(0.35),
                    ),
                    foregroundColor: theme.colorScheme.primary,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12),
                    ),
                  ),
                  onPressed: () => _openHistory(context),
                ),
              ),
              const SizedBox(height: 24),
            ],
          ),
        ),
      ),
    );
  }



  Widget _buildLaneSelector(ThemeData theme, List<Map<String, Object>> lanes) {
    return LayoutBuilder(
      builder: (context, constraints) {
        final isNarrow = constraints.maxWidth < 420;
        return Wrap(
          spacing: 10,
          runSpacing: 10,
          alignment: WrapAlignment.center,
          children: List.generate(lanes.length, (index) {
            final selected = _selectedLane == index;
            final label = lanes[index]['label'] as String;
            return SizedBox(
              width: isNarrow ? (constraints.maxWidth - 20) / 2 : null,
              child: OutlinedButton(
                style: OutlinedButton.styleFrom(
                  backgroundColor:
                      selected ? theme.colorScheme.primary : Colors.white,
                  foregroundColor:
                      selected ? Colors.white : theme.colorScheme.primary,
                  side: BorderSide(
                    color: selected
                        ? theme.colorScheme.primary
                        : theme.colorScheme.primary.withOpacity(0.35),
                  ),
                  padding:
                      const EdgeInsets.symmetric(vertical: 12, horizontal: 12),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(14),
                  ),
                ),
                onPressed: () {
                  setState(() {
                    _selectedLane = index;
                  });
                },
                child: Text(
                  label,
                  style: TextStyle(
                    fontWeight: FontWeight.w700,
                    color:
                        selected ? Colors.white : theme.colorScheme.primary,
                  ),
                ),
              ),
            );
          }),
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

  Widget _buildTileGrid(
    BuildContext context, {
    required List<String> items,
    required void Function(String tag) onTap,
  }) {
    final theme = Theme.of(context);

    return LayoutBuilder(
      builder: (context, constraints) {
        final spacing = 12.0;
        final columns = 2;
        final itemWidth =
            (constraints.maxWidth - (spacing * (columns - 1))) / columns;

        return Wrap(
          spacing: spacing,
          runSpacing: spacing,
          alignment: WrapAlignment.center,
          children: items.map((tag) {
            return SizedBox(
              width: itemWidth,
              child: Material(
                color: Colors.white,
                elevation: 0,
                borderRadius: BorderRadius.circular(14),
                child: InkWell(
                  onTap: _loading ? null : () => onTap(tag),
                  borderRadius: BorderRadius.circular(14),
                  child: Ink(
                    padding: const EdgeInsets.symmetric(
                        horizontal: 12, vertical: 10),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(
                        color: theme.colorScheme.primary.withOpacity(0.25),
                      ),
                      boxShadow: [
                        BoxShadow(
                          color: Colors.black.withOpacity(0.05),
                          blurRadius: 10,
                          offset: const Offset(0, 3),
                        ),
                      ],
                    ),
                    child: ConstrainedBox(
                      constraints: const BoxConstraints(minHeight: 60),
                      child: Center(
                        child: Text(
                          tag,
                          textAlign: TextAlign.center,
                          style: theme.textTheme.bodyLarge?.copyWith(
                                fontWeight: FontWeight.w700,
                                color: theme.colorScheme.primary,
                                height: 1.2,
                                fontSize: 15,
                              ) ??
                              TextStyle(
                                fontSize: 15,
                                fontWeight: FontWeight.w700,
                                color: theme.colorScheme.primary,
                                height: 1.2,
                              ),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            );
          }).toList(),
        );
      },
    );
  }
}
