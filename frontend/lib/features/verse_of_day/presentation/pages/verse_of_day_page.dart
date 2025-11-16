import 'dart:math';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../../../core/di/injection.dart';
import '../../../../core/models/verse_of_day.dart';
import '../../../bible/presentation/widgets/verse_share_theme.dart';
import '../../../bible/presentation/widgets/verse_sharing_sheet.dart';
import '../../providers/verse_of_day_provider.dart';

class VerseOfDayPage extends ConsumerStatefulWidget {
  const VerseOfDayPage({super.key});

  @override
  ConsumerState<VerseOfDayPage> createState() => _VerseOfDayPageState();
}

class _VerseOfDayPageState extends ConsumerState<VerseOfDayPage> {
  static const _prefsKeyPrefix = 'verse_of_day_visual_';
  final Random _random = Random();

  String? _appearanceKey;
  int _backgroundIndex = 0;
  int _fontIndex = 0;
  bool _appearanceReady = false;

  SharedPreferences get _prefs => getIt<SharedPreferences>();

  Future<void> _ensureAppearance(DateTime date) async {
    final key = _dateKey(date);
    if (_appearanceKey == key && _appearanceReady) {
      return;
    }

    final stored = _prefs.getString('$_prefsKeyPrefix$key');
    int backgroundIndex;
    int fontIndex;

    if (stored != null) {
      final parts = stored.split('|');
      backgroundIndex = int.tryParse(parts.isNotEmpty ? parts[0] : '') ?? 0;
      fontIndex = int.tryParse(parts.length > 1 ? parts[1] : '') ?? 0;
    } else {
      backgroundIndex = _random.nextInt(VerseShareTheme.backgroundImages.length);
      fontIndex = _random.nextInt(VerseShareTheme.fontNames.length);
      await _prefs.setString('$_prefsKeyPrefix$key', '$backgroundIndex|$fontIndex');
    }

    if (!mounted) return;
    setState(() {
      _appearanceKey = key;
      _backgroundIndex = backgroundIndex;
      _fontIndex = fontIndex;
      _appearanceReady = true;
    });
  }

  Future<void> _shuffleAppearance(DateTime date) async {
    final key = _dateKey(date);
    final backgroundIndex = _random.nextInt(VerseShareTheme.backgroundImages.length);
    final fontIndex = _random.nextInt(VerseShareTheme.fontNames.length);
    await _prefs.setString('$_prefsKeyPrefix$key', '$backgroundIndex|$fontIndex');

    if (!mounted) return;
    setState(() {
      _appearanceKey = key;
      _backgroundIndex = backgroundIndex;
      _fontIndex = fontIndex;
      _appearanceReady = true;
    });
  }

  void _scheduleAppearance(DateTime date) {
    final key = _dateKey(date);
    if (_appearanceKey == key && _appearanceReady) {
      return;
    }
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _ensureAppearance(date);
    });
  }

  String _dateKey(DateTime date) {
    final local = date.toLocal();
    return '${local.year}-${local.month}-${local.day}';
  }

  void _showShareSheet(VerseOfDay verse) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (_) => SizedBox(
        height: MediaQuery.of(context).size.height,
        child: VerseSharingSheet(
          verseReference: verse.verseRef,
          verseText: verse.verseText,
          bibleVersion: verse.translation,
        ),
      ),
    );
  }

  Widget _buildVerseCard(VerseOfDay verse) {
    final backgroundAsset = VerseShareTheme.backgroundImages[_backgroundIndex];
    final textStyle = VerseShareTheme.textStyleForIndex(
      _fontIndex,
      24,
      fontWeight: FontWeight.w600,
    );

    return AspectRatio(
      aspectRatio: 3 / 4,
      child: Container(
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(32),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withOpacity(0.15),
              blurRadius: 30,
              offset: const Offset(0, 20),
            ),
          ],
        ),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(32),
          child: Stack(
            fit: StackFit.expand,
            children: [
              Image.asset(
                backgroundAsset,
                fit: BoxFit.cover,
              ),
              Container(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.topCenter,
                    end: Alignment.bottomCenter,
                    colors: [
                      Colors.black.withOpacity(0.2),
                      Colors.black.withOpacity(0.4),
                    ],
                  ),
                ),
              ),
              Padding(
                padding: const EdgeInsets.all(32.0),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      verse.verseRef,
                      style: textStyle.copyWith(
                        fontSize: 20,
                        color: Colors.white.withOpacity(0.9),
                      ),
                    ),
                    const Spacer(),
                    Text(
                      verse.verseText,
                      style: textStyle.copyWith(
                        fontSize: 26,
                        height: 1.5,
                      ),
                    ),
                    const SizedBox(height: 16),
                    Text(
                      verse.translation,
                      style: textStyle.copyWith(
                        fontSize: 16,
                        letterSpacing: 1.5,
                        color: Colors.white70,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildContent(VerseOfDay verse) {
    final formattedDate = DateFormat('MMMM d, yyyy').format(verse.date.toLocal());

    return RefreshIndicator(
      onRefresh: () async {
        ref.invalidate(verseOfDayProvider);
        await ref.read(verseOfDayProvider.future);
      },
      child: ListView(
        padding: const EdgeInsets.fromLTRB(24, 24, 24, 48),
        physics: const AlwaysScrollableScrollPhysics(),
        children: [
          Text(
            'Verse of the Day',
            style: Theme.of(context).textTheme.displaySmall?.copyWith(
                  fontWeight: FontWeight.bold,
                  letterSpacing: -0.5,
                  color: Theme.of(context).colorScheme.primary,
                ),
          ),
          const SizedBox(height: 8),
          Text(
            'Same verse for our community, shown in your preferred translation.',
            style: Theme.of(context).textTheme.bodyLarge?.copyWith(
                  color: const Color(0xFF4B5563),
                ),
          ),
          const SizedBox(height: 24),
          _buildVerseCard(verse),
          const SizedBox(height: 24),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    formattedDate,
                    style: Theme.of(context).textTheme.labelLarge?.copyWith(
                          color: const Color(0xFF6B7280),
                        ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    'Background • ${VerseShareTheme.fontNames[_fontIndex]}',
                    style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                          color: const Color(0xFF9CA3AF),
                        ),
                  ),
                ],
              ),
              IconButton(
                onPressed: () => _shuffleAppearance(verse.date),
                style: IconButton.styleFrom(
                  backgroundColor: Theme.of(context).colorScheme.primary.withOpacity(0.1),
                ),
                icon: Icon(
                  Icons.casino,
                  color: Theme.of(context).colorScheme.primary,
                ),
                tooltip: 'Shuffle look',
              ),
            ],
          ),
          const SizedBox(height: 24),
          SizedBox(
            width: double.infinity,
            child: ElevatedButton.icon(
              onPressed: () => _showShareSheet(verse),
              icon: const Icon(Icons.share),
              label: const Text('Share this verse'),
              style: ElevatedButton.styleFrom(
                padding: const EdgeInsets.symmetric(vertical: 18),
                textStyle: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(16),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final verseAsync = ref.watch(verseOfDayProvider);

    return SafeArea(
      child: verseAsync.when(
        data: (verse) {
          _scheduleAppearance(verse.date);
          if (!_appearanceReady) {
            return const Center(child: CircularProgressIndicator());
          }
          return _buildContent(verse);
        },
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (error, stack) => Padding(
          padding: const EdgeInsets.all(24.0),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              const Icon(Icons.error_outline, size: 48, color: Colors.red),
              const SizedBox(height: 16),
              Text(
                'Unable to load the verse of the day.',
                style: Theme.of(context).textTheme.titleMedium,
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 8),
              Text(
                '$error',
                style: Theme.of(context).textTheme.bodySmall?.copyWith(color: Colors.grey),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 24),
              ElevatedButton(
                onPressed: () => ref.invalidate(verseOfDayProvider),
                child: const Text('Try again'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
