import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/network/api_client.dart';
import '../../../../core/di/injection.dart';
import '../widgets/verses_bottom_sheet.dart';
import '../widgets/verse_guide_bottom_sheet.dart';

class NavPage extends ConsumerStatefulWidget {
  const NavPage({super.key});

  @override
  ConsumerState<NavPage> createState() => _NavPageState();
}

class _NavPageState extends ConsumerState<NavPage> {
  bool _loading = false;

  // Soft, varied gradients to avoid a wall of white
  final List<List<Color>> _palette = const [
    [Color(0xFFEEF2FF), Color(0xFFE0E7FF)], // indigo-50 to indigo-100
    [Color(0xFFE0F2FE), Color(0xFFBAE6FD)], // sky-100 to sky-200
    [Color(0xFFECFDF5), Color(0xFFD1FAE5)], // emerald-50 to emerald-200
    [Color(0xFFFFF7ED), Color(0xFFFEEBC8)], // orange-50 to orange-200
    [Color(0xFFFFF1F2), Color(0xFFFECACA)], // rose-50 to rose-200
    [Color(0xFFF0FDFA), Color(0xFFCCFBF1)], // teal-50 to teal-200
    [Color(0xFFF5F3FF), Color(0xFFEDE9FE)], // violet-50 to violet-100
    [Color(0xFFFFFBEB), Color(0xFFFEF3C7)], // amber-50 to amber-200
  ];

  // Sectioned Topics (balanced, faith-centric)
  final List<Map<String, dynamic>> _topicSections = const [
    {
      'title': 'Identity in Christ',
      'items': [
        'Adoption', 'New Creation', 'Grace', 'The Gospel',
        'Assurance', 'Freedom in Christ', 'Union with Christ', 'Faith'
      ],
    },
    {
      'title': 'Character & Virtue',
      'items': [
        'Obedience', 'Holiness', 'Sanctification', 'Humility',
        'Generosity', 'Stewardship', 'Gratitude', 'Self-Control'
      ],
    },
    {
      'title': 'Guidance & Wisdom',
      'items': [
        'Wisdom', 'Guidance', "God's Will", 'Discernment',
        'Patience', 'Trust in God', 'Understanding', 'Waiting'
      ],
    },
    {
      'title': 'Prayer & Worship',
      'items': [
        'Prayer', 'Fasting', 'Worship', 'Sabbath & Rest',
        'Scripture & Meditation', 'Community & Church', 'Praise', 'Thanksgiving'
      ],
    },
    {
      'title': 'Mission & Calling',
      'items': [
        'Surrender', 'Lordship of Christ', 'Discipleship', 'Calling',
        'Mission', 'Evangelism & Witness', 'Service', 'Hospitality'
      ],
    },
    {
      'title': 'Trials & Hope',
      'items': [
        'Perseverance', 'Suffering', 'Peace', 'Hope',
        'Providence', 'Sovereignty of God', 'Eternal Perspective', 'Comfort'
      ],
    },
    {
      'title': 'Mercy & Reconciliation',
      'items': [
        'Forgiveness', 'Reconciliation', 'Mercy', 'Justice',
        'Compassion', 'Healing', 'Restoration', 'Renewal'
      ],
    },
    {
      'title': 'Relationships & Love',
      'items': [
        'Marriage', 'Family', 'Friendship', 'Unity',
        'Love', 'Encouragement', 'Accountability', 'Community'
      ],
    },
  ];

  // Sectioned Moods/Feelings (balanced range)
  final List<Map<String, dynamic>> _moodSections = const [
    {
      'title': 'Seeking God',
      'items': [
        'Hungry for God', 'Zealous', 'Bold', 'Hopeful', 'Renewed', 'Surrendered', 'Peaceful', 'Joyful', 'Thankful', 'Secure', 'Content', 'Expectant'
      ],
    },
    {
      'title': 'Struggling',
      'items': [
        'Distant', 'Dry', 'Numb', 'Apathetic', 'Lukewarm', 'Indifferent'
      ],
    },
    {
      'title': 'Conviction & Return',
      'items': [
        'Convicted', 'Repentant', 'Ashamed', 'Guilty', 'Unworthy', 'Humbled'
      ],
    },
    {
      'title': 'Pressure & Fear',
      'items': [
        'Overwhelmed', 'Anxious', 'Afraid', 'Restless', 'Confused', 'Doubting', 'Torn', 'Uncertain'
      ],
    },
    {
      'title': 'Weary & Burdened',
      'items': [
        'Weary', 'Exhausted', 'Burned Out', 'Burdened', 'Stuck', 'Hopeless'
      ],
    },
    {
      'title': 'Relational Pain',
      'items': [
        'Lonely', 'Isolated', 'Rejected', 'Unseen', 'Forgotten', 'Unloved'
      ],
    },
    {
      'title': 'Grief & Anger',
      'items': [
        'Grieving', 'Mourning', 'Brokenhearted', 'Disappointed', 'Bitter', 'Resentful', 'Angry', 'Irritable', 'Impatient', 'Frustrated', 'Jealous', 'Envious'
      ],
    },
  ];

  Future<void> _openSubjectVerses(BuildContext context, String subject, String type) async {
    if (_loading) return;
    setState(() { _loading = true; });
    try {
      final api = getIt<ApiClient>();
      final resp = await api.getSubjectVerses(subject: subject, type: type);
      if (resp.statusCode == 200 && (resp.data as Map<String, dynamic>)['success'] == true) {
        final data = resp.data as Map<String, dynamic>;
        
        // New format: 1 verse with background
        final verse = data['verse'] as Map<String, dynamic>?;
        final background = data['background'] as Map<String, dynamic>?;
        
        if (verse != null && background != null) {
          if (!mounted) return;
          final subtitle = type == 'mood'
              ? "When you're feeling $subject, reflect on this."
              : 'Scripture on $subject';

          await showModalBottomSheet(
            context: context,
            isScrollControlled: true,
            backgroundColor: Colors.transparent,
            builder: (_) => VerseGuideBottomSheet(
              title: subject,
              subtitle: subtitle,
              verseRef: verse['ref'] as String? ?? '',
              verseText: verse['text'] as String? ?? '',
              background: background,
            ),
          );
        } else {
          // Fallback: try old format (shouldn't happen but just in case)
          final verses = (data['verses'] as List<dynamic>?)
              ?.map((e) => {'ref': e['ref'] as String? ?? '', 'text': e['text'] as String? ?? ''})
              .toList();
          if (verses != null && verses.isNotEmpty) {
            if (!mounted) return;
            final subtitle = type == 'mood'
                ? "When you're feeling $subject, reflect on these."
                : 'Scripture on $subject';

            await showModalBottomSheet(
              context: context,
              isScrollControlled: true,
              backgroundColor: Colors.transparent,
              builder: (_) => VersesBottomSheet(
                title: subject,
                subtitle: subtitle,
                verses: verses,
              ),
            );
          } else {
            if (!mounted) return;
            ScaffoldMessenger.of(context).showSnackBar(
              const SnackBar(content: Text('Unable to fetch verse. Please try again.')),
            );
          }
        }
      } else {
        if (!mounted) return;
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Unable to fetch verse. Please try again.')),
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
                'Verse Guide',
                style: theme.textTheme.displaySmall?.copyWith(
                  fontWeight: FontWeight.bold,
                  color: theme.colorScheme.primary,
                  letterSpacing: -0.5,
                  fontSize: 32,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                'Find verses by topic or mood',
                style: theme.textTheme.bodyLarge?.copyWith(
                  color: theme.colorScheme.onSurface.withOpacity(0.7),
                  fontSize: 16,
                  height: 1.35,
                ),
              ),
              const SizedBox(height: 24),
              _sectionTitle(context, 'Topics'),
              const SizedBox(height: 12),
              ..._topicSections.map((s) => Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      _subsectionTitle(context, s['title'] as String),
                      const SizedBox(height: 8),
                      _grid(
                        context,
                        items: (s['items'] as List<dynamic>).cast<String>(),
                        onTap: (label) => _openSubjectVerses(context, label, 'topic'),
                      ),
                      const SizedBox(height: 16),
                    ],
                  )),
              const SizedBox(height: 24),
              _sectionTitle(context, 'Moods'),
              const SizedBox(height: 12),
              ..._moodSections.map((s) => Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      _subsectionTitle(context, s['title'] as String),
                      const SizedBox(height: 8),
                      _grid(
                        context,
                        items: (s['items'] as List<dynamic>).cast<String>(),
                        onTap: (label) => _openSubjectVerses(context, label, 'mood'),
                      ),
                      const SizedBox(height: 16),
                    ],
                  )),
              const SizedBox(height: 24),
            ],
          ),
        ),
      ),
    );
  }

  Widget _sectionTitle(BuildContext context, String title) {
    final theme = Theme.of(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          title,
          style: theme.textTheme.headlineSmall?.copyWith(
            fontWeight: FontWeight.w800,
            letterSpacing: -0.2,
            color: theme.colorScheme.primary,
          ),
        ),
        const SizedBox(height: 8),
        Container(
          width: 42,
          height: 3,
          decoration: BoxDecoration(
            color: theme.colorScheme.primary.withOpacity(0.25),
            borderRadius: BorderRadius.circular(2),
          ),
        ),
      ],
    );
  }

  Widget _subsectionTitle(BuildContext context, String title) {
    final theme = Theme.of(context);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      decoration: BoxDecoration(
        color: theme.colorScheme.primary.withOpacity(0.06),
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: const Color(0xFFE5E7EB)),
      ),
      child: Text(
        title,
        style: theme.textTheme.titleMedium?.copyWith(
              fontWeight: FontWeight.w700,
              color: theme.colorScheme.primary,
              letterSpacing: 0.1,
              fontSize: 14,
            ) ?? const TextStyle(
              fontSize: 14,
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
        childAspectRatio: 2.1,
      ),
      itemCount: items.length,
      itemBuilder: (context, index) {
        final label = items[index];
        final colors = _palette[index % _palette.length];
        final textColor = const Color(0xFF0F172A); // dark slate for readability
        final subtle = Colors.black.withOpacity(0.04);

        return InkWell(
          onTap: _loading ? null : () => onTap(label),
          borderRadius: BorderRadius.circular(16),
          child: Container(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: colors,
              ),
              borderRadius: BorderRadius.circular(16),
              boxShadow: [
                BoxShadow(
                  color: Colors.black.withOpacity(0.06),
                  blurRadius: 10,
                  offset: const Offset(0, 4),
                ),
              ],
            ),
            child: Stack(
              children: [
                // Soft decorative circle in the corner for depth
                Positioned(
                  right: -12,
                  top: -12,
                  child: Container(
                    width: 80,
                    height: 80,
                    decoration: BoxDecoration(
                      color: subtle,
                      shape: BoxShape.circle,
                    ),
                  ),
                ),
                // Big faint initial as watermark
                Positioned(
                  right: 14,
                  bottom: 10,
                  child: Text(
                    label.isNotEmpty ? label.characters.first.toUpperCase() : '',
                    style: TextStyle(
                      fontSize: 42,
                      fontWeight: FontWeight.w800,
                      color: Colors.black.withOpacity(0.06),
                      letterSpacing: -0.5,
                    ),
                  ),
                ),
                // Centered label
                Center(
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 18),
                    child: Text(
                      label,
                      textAlign: TextAlign.center,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: Theme.of(context).textTheme.titleLarge?.copyWith(
                            fontWeight: FontWeight.w800,
                            letterSpacing: 0.2,
                            color: textColor,
                          ) ?? const TextStyle(
                            fontSize: 20,
                            fontWeight: FontWeight.w800,
                            letterSpacing: 0.2,
                            color: Color(0xFF0F172A),
                          ),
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
