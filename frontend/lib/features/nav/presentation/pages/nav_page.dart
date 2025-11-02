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

  // Green-themed gradients matching app theme - variations of forest green
  final List<List<Color>> _palette = const [
    [Color(0xFFE8F5E9), Color(0xFFC8E6C9)], // Light green-50 to green-100 (forest green tint)
    [Color(0xFFF1F8E9), Color(0xFFDCEDC8)], // Light green-50 to light-green-100
    [Color(0xFFE8F5E9), Color(0xFFB2DFDB)], // Light green with subtle teal
    [Color(0xFFF5F5DC), Color(0xFFE8F5E9)], // Beige-green blend (subtle warmth)
    [Color(0xFFDCEDC8), Color(0xFFC8E6C9)], // Light-green-100 to green-100
    [Color(0xFFE0F2F1), Color(0xFFC8E6C9)], // Teal-green blend
    [Color(0xFFF1F8E9), Color(0xFFE8F5E9)], // Very light green gradient
    [Color(0xFFC8E6C9), Color(0xFFB2DFDB)], // Green-100 to teal-100 (darker green)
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
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
      decoration: BoxDecoration(
        color: theme.colorScheme.primary.withOpacity(0.06),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: const Color(0xFFE5E7EB)),
      ),
      child: Text(
        title,
        textAlign: TextAlign.center,
        style: theme.textTheme.titleMedium?.copyWith(
              fontWeight: FontWeight.w700,
              color: theme.colorScheme.primary,
              letterSpacing: 0.1,
              fontSize: 15,
            ) ?? const TextStyle(
              fontSize: 15,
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
        childAspectRatio: 2.8,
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
                  right: 12,
                  bottom: 8,
                  child: Text(
                    label.isNotEmpty ? label.characters.first.toUpperCase() : '',
                    style: TextStyle(
                      fontSize: 36,
                      fontWeight: FontWeight.w800,
                      color: Colors.black.withOpacity(0.06),
                      letterSpacing: -0.5,
                    ),
                  ),
                ),
                // Centered label
                Center(
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
                    child: Text(
                      label,
                      textAlign: TextAlign.center,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: Theme.of(context).textTheme.titleMedium?.copyWith(
                            fontWeight: FontWeight.w800,
                            letterSpacing: 0.1,
                            color: textColor,
                            fontSize: 16,
                          ) ?? const TextStyle(
                            fontSize: 16,
                            fontWeight: FontWeight.w800,
                            letterSpacing: 0.1,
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
