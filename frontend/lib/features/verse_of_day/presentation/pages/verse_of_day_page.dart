import 'dart:math';
import 'dart:ui' as ui;

import 'package:auto_size_text/auto_size_text.dart';
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:share_plus/share_plus.dart';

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
  final GlobalKey _cardKey = GlobalKey();

  String? _appearanceKey;
  int _backgroundIndex = 0;
  int _fontIndex = 0;
  int _styleIndex = 0;
  bool _appearanceReady = false;
  bool _isSharingQuick = false;

  SharedPreferences get _prefs => getIt<SharedPreferences>();

  String _appearanceStorageKey(VerseOfDay verse) => verse.verseRef;

  int _randomStyleIndex() {
    final total = VerseShareTheme.styles.length;
    if (total <= 1) {
      return 0;
    }
    return _random.nextInt(total);
  }

  @override
  void initState() {
    super.initState();
    VerseShareTheme.ensureBackgroundsLoaded().then((_) {
      if (mounted) {
        setState(() {});
      }
    });
  }

  Future<void> _ensureAppearance(VerseOfDay verse) async {
    final key = _appearanceStorageKey(verse);
    if (_appearanceKey == key && _appearanceReady) {
      return;
    }

    await VerseShareTheme.ensureBackgroundsLoaded();
    final backgrounds = VerseShareTheme.backgroundImages;
    final hasBackgrounds = backgrounds.isNotEmpty;

    final stored = _prefs.getString('$_prefsKeyPrefix$key');
    int backgroundIndex;
    int fontIndex;
    int styleIndex;

    if (stored != null) {
      final parts = stored.split('|');
      backgroundIndex = int.tryParse(parts.isNotEmpty ? parts[0] : '') ?? 0;
      fontIndex = int.tryParse(parts.length > 1 ? parts[1] : '') ?? 0;
      styleIndex = parts.length > 2
          ? int.tryParse(parts[2]) ?? _randomStyleIndex()
          : _randomStyleIndex();
      if (parts.length <= 2) {
        await _prefs.setString(
          '$_prefsKeyPrefix$key',
          '$backgroundIndex|$fontIndex|$styleIndex',
        );
      }

      if (hasBackgrounds) {
        backgroundIndex = backgroundIndex % backgrounds.length;
      } else if (!hasBackgrounds) {
        backgroundIndex = 0;
      }
    } else {
      backgroundIndex =
          hasBackgrounds ? _random.nextInt(backgrounds.length) : 0;
      fontIndex = _random.nextInt(VerseShareTheme.fontNames.length);
      styleIndex = _randomStyleIndex();
      await _prefs.setString(
        '$_prefsKeyPrefix$key',
        '$backgroundIndex|$fontIndex|$styleIndex',
      );
    }

    final fontCount = VerseShareTheme.fontNames.length;
    if (fontCount > 0) {
      fontIndex = fontIndex % fontCount;
    } else {
      fontIndex = 0;
    }

    final styleCount = VerseShareTheme.styles.length;
    if (styleCount > 0) {
      styleIndex = styleIndex % styleCount;
    }

    if (!mounted) return;
    setState(() {
      _appearanceKey = key;
      _backgroundIndex = backgroundIndex;
      _fontIndex = fontIndex;
      _styleIndex = styleIndex;
      _appearanceReady = true;
    });
  }

  List<Widget> _buildStyledChildren(
    VerseShareStyle style,
    VerseOfDay verse,
    TextStyle baseTextStyle,
  ) {
    Alignment _alignmentFromTextAlign(TextAlign align) {
      switch (align) {
        case TextAlign.center:
          return Alignment.center;
        case TextAlign.right:
          return Alignment.centerRight;
        case TextAlign.left:
        default:
          return Alignment.centerLeft;
      }
    }

    Widget _alignText({
      required String text,
      required TextStyle styleOverride,
      required TextAlign align,
      int? maxLines,
    }) {
      return Align(
        alignment: _alignmentFromTextAlign(align),
        child: Text(
          text,
          style: styleOverride,
          textAlign: align,
          maxLines: maxLines,
          overflow: maxLines != null ? TextOverflow.ellipsis : null,
        ),
      );
    }

    final reference = _alignText(
      text: verse.verseRef,
      align: style.referenceTextAlign,
      styleOverride: baseTextStyle.copyWith(
        fontSize: 18 * style.referenceFontScale,
        color: Colors.white.withOpacity(0.9),
      ),
    );

    final verseFontSize = VerseShareTheme.calculateVerseFontSize(
      verse.verseText,
      26,
      styleScale: style.verseFontScale,
    );

    final verseWidget = Align(
      alignment: _alignmentFromTextAlign(style.verseTextAlign),
      child: AutoSizeText(
        verse.verseText,
        style: baseTextStyle.copyWith(
          fontSize: verseFontSize,
          height: 1.35,
        ),
        textAlign: style.verseTextAlign,
        maxLines: VerseShareTheme.maxLinesForText(verse.verseText),
        minFontSize: 12,
        overflowReplacement: AutoSizeText(
          verse.verseText,
          style: baseTextStyle.copyWith(
            fontSize: 12,
            height: 1.35,
          ),
          textAlign: style.verseTextAlign,
          maxLines: 12,
        ),
      ),
    );

    final verseBlock = Expanded(child: verseWidget);

    final translation = _alignText(
      text: VerseShareTheme.getDisplayName(verse.translation),
      align: style.referenceTextAlign,
      styleOverride: baseTextStyle.copyWith(
        fontSize: 15,
        letterSpacing: 1.5,
        color: Colors.white70,
      ),
    );

    final List<Widget> children = [];

    if (style.referenceBelowVerse) {
      children.addAll([
        verseBlock,
        SizedBox(height: style.spacing),
        reference,
      ]);
    } else {
      children.addAll([
        reference,
        SizedBox(height: style.spacing),
        verseBlock,
      ]);
    }

    children.addAll([
      SizedBox(height: style.spacing),
      translation,
    ]);

    return children;
  }

  void _primeAppearance(VerseOfDay verse) {
    final key = _appearanceStorageKey(verse);
    if (_appearanceKey == key && _appearanceReady) {
      return;
    }
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _ensureAppearance(verse);
    });
  }

  Future<void> _shareCurrentCard(VerseOfDay verse) async {
    if (_isSharingQuick) return;
    final boundary =
        _cardKey.currentContext?.findRenderObject() as RenderRepaintBoundary?;
    if (boundary == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Preview not ready yet.')),
      );
      return;
    }

    setState(() {
      _isSharingQuick = true;
    });

    try {
      final image = await boundary.toImage(pixelRatio: 2.0);
      final byteData = await image.toByteData(format: ui.ImageByteFormat.png);
      if (byteData == null) {
        throw Exception('Unable to capture verse card.');
      }

      final pngBytes = byteData.buffer.asUint8List();
      final xFile = XFile.fromData(
        pngBytes,
        name: 'verse-of-day-${DateTime.now().millisecondsSinceEpoch}.png',
        mimeType: 'image/png',
      );

      await Share.shareXFiles(
        [xFile],
        text: '${verse.verseRef} · ${VerseShareTheme.getDisplayName(verse.translation)}',
      );
    } catch (error) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Unable to share verse: $error')),
      );
    } finally {
      if (mounted) {
        setState(() {
          _isSharingQuick = false;
        });
      }
    }
  }

  void _showCustomizeSheet(VerseOfDay verse) {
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
          initialBackgroundIndex: _backgroundIndex,
          initialFontIndex: _fontIndex,
          initialStyleIndex: _styleIndex,
        ),
      ),
    );
  }

  Widget _buildVerseCard(VerseOfDay verse) {
    final backgrounds = VerseShareTheme.backgroundImages;
    final backgroundAsset = backgrounds.isNotEmpty
        ? backgrounds[_backgroundIndex % backgrounds.length]
        : null;

    final styles = VerseShareTheme.styles;
    final VerseShareStyle style = styles.isNotEmpty
        ? styles[_styleIndex % styles.length]
        : const VerseShareStyle(
            label: 'Default',
            mainAxisAlignment: MainAxisAlignment.center,
            crossAxisAlignment: CrossAxisAlignment.center,
            verseTextAlign: TextAlign.center,
            referenceTextAlign: TextAlign.center,
            referenceBelowVerse: true,
            padding: EdgeInsets.all(24),
          );
    final textStyle = VerseShareTheme.textStyleForIndex(
      _fontIndex,
      24,
      fontWeight: FontWeight.w600,
    );

    return AspectRatio(
      aspectRatio: 3 / 4,
      child: RepaintBoundary(
        key: _cardKey,
        child: Container(
          decoration: BoxDecoration(
            boxShadow: [
              BoxShadow(
                color: Colors.black.withOpacity(0.15),
                blurRadius: 30,
                offset: const Offset(0, 20),
              ),
            ],
          ),
          child: Stack(
            fit: StackFit.expand,
            children: [
              if (backgroundAsset != null)
                Image.asset(
                  backgroundAsset,
                  fit: BoxFit.cover,
                )
              else
                Container(color: Colors.black),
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
                padding: style.padding,
                child: Column(
                  mainAxisAlignment: style.mainAxisAlignment,
                  crossAxisAlignment: style.crossAxisAlignment,
                  children: _buildStyledChildren(
                    style,
                    verse,
                    textStyle,
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildActionButton({
    required String label,
    required IconData icon,
    required VoidCallback? onPressed,
    bool loading = false,
  }) {
    final primary = Theme.of(context).colorScheme.primary;
    return Container(
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            primary,
            primary.withOpacity(0.85),
          ],
        ),
        borderRadius: BorderRadius.circular(22),
        boxShadow: [
          BoxShadow(
            color: primary.withOpacity(0.3),
            blurRadius: 12,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: ElevatedButton(
        onPressed: loading ? null : onPressed,
        style: ElevatedButton.styleFrom(
          backgroundColor: Colors.transparent,
          shadowColor: Colors.transparent,
          padding: const EdgeInsets.symmetric(vertical: 20),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(22),
          ),
        ),
        child: loading
            ? const SizedBox(
                width: 22,
                height: 22,
                child: CircularProgressIndicator(
                  strokeWidth: 2.5,
                  color: Colors.white,
                ),
              )
            : Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Icon(icon, color: Colors.white),
                  const SizedBox(width: 12),
                  Text(
                    label,
                    style: Theme.of(context).textTheme.titleMedium?.copyWith(
                          color: Colors.white,
                          fontWeight: FontWeight.w600,
                        ),
                  ),
                ],
              ),
      ),
    );
  }

  Widget _buildContent(VerseOfDay verse) {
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
          const SizedBox(height: 24),
          _buildVerseCard(verse),
          const SizedBox(height: 24),
          _buildActionButton(
            label: _isSharingQuick ? 'Sharing...' : 'Share',
            icon: Icons.ios_share,
            onPressed: () => _shareCurrentCard(verse),
            loading: _isSharingQuick,
          ),
          const SizedBox(height: 16),
          _buildActionButton(
            label: 'Customize & Share',
            icon: Icons.tune,
            onPressed: () => _showCustomizeSheet(verse),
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
          _primeAppearance(verse);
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
                style: Theme.of(context)
                    .textTheme
                    .bodySmall
                    ?.copyWith(color: Colors.grey),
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
