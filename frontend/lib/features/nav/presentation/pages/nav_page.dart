import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/network/api_client.dart';
import '../../../../core/di/injection.dart';
import '../widgets/verses_bottom_sheet.dart';

class NavPage extends ConsumerStatefulWidget {
  const NavPage({super.key});

  @override
  ConsumerState<NavPage> createState() => _NavPageState();
}

class _NavPageState extends ConsumerState<NavPage> {
  bool _loading = false;

  final List<Map<String, String>> _topics = const [
    {'label': 'Faith'},
    {'label': 'Hope'},
    {'label': 'Love'},
    {'label': 'Forgiveness'},
    {'label': 'Guidance'},
    {'label': 'Strength'},
    {'label': 'Peace'},
    {'label': 'Healing'},
    {'label': 'Wisdom'},
    {'label': 'Gratitude'},
  ];

  final List<Map<String, String>> _moods = const [
    {'label': 'Joyful'},
    {'label': 'Thankful'},
    {'label': 'Anxious'},
    {'label': 'Lonely'},
    {'label': 'Sad'},
    {'label': 'Stressed'},
    {'label': 'Angry'},
    {'label': 'Weary'},
    {'label': 'Confused'},
    {'label': 'Hopeful'},
  ];

  Future<void> _openSubjectVerses(BuildContext context, String subject, String type) async {
    if (_loading) return;
    setState(() { _loading = true; });
    try {
      final api = getIt<ApiClient>();
      final resp = await api.getSubjectVerses(subject: subject, type: type);
      if (resp.statusCode == 200 && (resp.data as Map<String, dynamic>)['success'] == true) {
        final data = resp.data as Map<String, dynamic>;
        final verses = (data['verses'] as List<dynamic>)
            .map((e) => {'ref': e['ref'] as String? ?? '', 'text': e['text'] as String? ?? ''})
            .toList();
        if (!mounted) return;
        await showModalBottomSheet(
          context: context,
          isScrollControlled: true,
          backgroundColor: Colors.transparent,
          builder: (_) => VersesBottomSheet(
            title: '$subject — 3 Verses',
            verses: verses,
          ),
        );
      } else {
        if (!mounted) return;
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Unable to fetch verses. Please try again.')),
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
                'Bible Nav',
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
                style: theme.textTheme.bodyMedium?.copyWith(
                  color: const Color(0xFF9CA3AF),
                  fontSize: 15,
                ),
              ),
              const SizedBox(height: 24),
              _sectionTitle(context, 'Topics'),
              const SizedBox(height: 12),
              _grid(
                context,
                items: _topics,
                icon: Icons.book_outlined,
                onTap: (label) => _openSubjectVerses(context, label, 'topic'),
              ),
              const SizedBox(height: 24),
              _sectionTitle(context, 'Moods'),
              const SizedBox(height: 12),
              _grid(
                context,
                items: _moods,
                icon: Icons.sentiment_satisfied_alt_outlined,
                onTap: (label) => _openSubjectVerses(context, label, 'mood'),
              ),
              const SizedBox(height: 24),
            ],
          ),
        ),
      ),
    );
  }

  Widget _sectionTitle(BuildContext context, String title) {
    return Text(
      title,
      style: Theme.of(context).textTheme.titleLarge?.copyWith(
        fontWeight: FontWeight.w700,
        color: const Color(0xFF111827),
      ),
    );
  }

  Widget _grid(
    BuildContext context, {
    required List<Map<String, String>> items,
    required IconData icon,
    required void Function(String label) onTap,
  }) {
    return GridView.builder(
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
        crossAxisCount: 2,
        crossAxisSpacing: 12,
        mainAxisSpacing: 12,
        childAspectRatio: 1.9,
      ),
      itemCount: items.length,
      itemBuilder: (context, index) {
        final label = items[index]['label']!;
        return InkWell(
          onTap: _loading ? null : () => onTap(label),
          borderRadius: BorderRadius.circular(16),
          child: Container(
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: const Color(0xFFE5E7EB), width: 1),
            ),
            padding: const EdgeInsets.all(16),
            child: Row(
              children: [
                Container(
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                    color: Theme.of(context).colorScheme.primary.withOpacity(0.1),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Icon(icon, color: Theme.of(context).colorScheme.primary, size: 24),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Text(
                    label,
                    style: Theme.of(context).textTheme.titleMedium?.copyWith(
                      fontWeight: FontWeight.w700,
                      color: const Color(0xFF111827),
                    ),
                    overflow: TextOverflow.ellipsis,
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

