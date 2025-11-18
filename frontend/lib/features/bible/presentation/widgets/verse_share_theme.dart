import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:google_fonts/google_fonts.dart';

class VerseShareStyle {
  final String label;
  final MainAxisAlignment mainAxisAlignment;
  final CrossAxisAlignment crossAxisAlignment;
  final TextAlign verseTextAlign;
  final TextAlign referenceTextAlign;
  final bool referenceBelowVerse;
  final EdgeInsets padding;
  final double verseFontScale;
  final double referenceFontScale;
  final double spacing;

  const VerseShareStyle({
    required this.label,
    required this.mainAxisAlignment,
    required this.crossAxisAlignment,
    required this.verseTextAlign,
    required this.referenceTextAlign,
    required this.referenceBelowVerse,
    required this.padding,
    this.verseFontScale = 1.0,
    this.referenceFontScale = 1.0,
    this.spacing = 16,
  });
}

class VerseShareTheme {
  static const _backgroundFolder = 'assets/images/background';
  static const _fallbackBackgrounds = [
    'assets/images/transparentnowords.jpg',
    'assets/images/whitenowords.jpg',
  ];

  /// Maps translation codes to display-friendly names
  static String getDisplayName(String translation) {
    const displayNames = {
      'NASB1995': 'NASB',
      // Add more mappings here as needed
    };
    return displayNames[translation] ?? translation;
  }

  static List<String>? _backgroundCache;
  static Future<List<String>>? _backgroundFuture;

  static List<String> get backgroundImages =>
      _backgroundCache ?? _fallbackBackgrounds;

  static Future<List<String>> ensureBackgroundsLoaded() {
    if (_backgroundCache != null) {
      return Future.value(_backgroundCache);
    }

    _backgroundFuture ??= _loadBackgroundsFromManifest();
    return _backgroundFuture!;
  }

  static Future<List<String>> _loadBackgroundsFromManifest() async {
    final Set<String> backgrounds = {};

    bool isBackgroundPath(String path) {
      return path.startsWith('$_backgroundFolder/') &&
          (path.toLowerCase().endsWith('.png') ||
              path.toLowerCase().endsWith('.jpg') ||
              path.toLowerCase().endsWith('.jpeg') ||
              path.toLowerCase().endsWith('.webp'));
    }

    Future<void> loadFromBinaryManifest() async {
      try {
        final manifest = await AssetManifest.loadFromAssetBundle(rootBundle);
        for (final asset in manifest.listAssets()) {
          if (isBackgroundPath(asset)) {
            backgrounds.add(asset);
          }
        }
      } catch (error) {
        debugPrint('Verse share: failed to load AssetManifest binary: $error');
      }
    }

    Future<void> loadFromJsonManifest() async {
      try {
        final manifestContent = await rootBundle.loadString('AssetManifest.json');
        final Map<String, dynamic> manifestMap = json.decode(manifestContent);

        for (final entry in manifestMap.entries) {
          final key = entry.key;
          if (isBackgroundPath(key)) {
            backgrounds.add(key);
          }

          final value = entry.value;
          if (value is List) {
            for (final variant in value) {
              if (variant is String && isBackgroundPath(variant)) {
                backgrounds.add(variant);
              }
            }
          }
        }
      } catch (error) {
        debugPrint('Verse share: failed to load AssetManifest.json: $error');
      }
    }

    await loadFromBinaryManifest();

    if (backgrounds.isEmpty) {
      await loadFromJsonManifest();
    }

    if (backgrounds.isNotEmpty) {
      _backgroundCache = backgrounds.toList()..sort();
    } else {
      _backgroundCache = _fallbackBackgrounds;
    }

    return _backgroundCache!;
  }

  static const fontNames = [
    'Literata',
    'Cormorant Garamond',
    'Crimson Text',
    'Playfair Display',
    'Montserrat',
  ];

  static const styles = [
    VerseShareStyle(
      label: '1',
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      crossAxisAlignment: CrossAxisAlignment.start,
      verseTextAlign: TextAlign.left,
      referenceTextAlign: TextAlign.left,
      referenceBelowVerse: false,
      padding: EdgeInsets.all(32),
    ),
    VerseShareStyle(
      label: '2',
      mainAxisAlignment: MainAxisAlignment.center,
      crossAxisAlignment: CrossAxisAlignment.center,
      verseTextAlign: TextAlign.center,
      referenceTextAlign: TextAlign.center,
      referenceBelowVerse: true,
      padding: EdgeInsets.symmetric(horizontal: 24, vertical: 32),
      verseFontScale: 1.1,
    ),
    VerseShareStyle(
      label: '3',
      mainAxisAlignment: MainAxisAlignment.end,
      crossAxisAlignment: CrossAxisAlignment.end,
      verseTextAlign: TextAlign.right,
      referenceTextAlign: TextAlign.right,
      referenceBelowVerse: false,
      padding: EdgeInsets.fromLTRB(32, 32, 32, 40),
    ),
    VerseShareStyle(
      label: '4',
      mainAxisAlignment: MainAxisAlignment.center,
      crossAxisAlignment: CrossAxisAlignment.start,
      verseTextAlign: TextAlign.left,
      referenceTextAlign: TextAlign.left,
      referenceBelowVerse: true,
      padding: EdgeInsets.symmetric(horizontal: 28, vertical: 36),
      verseFontScale: 1.2,
      spacing: 20,
    ),
  ];

  static TextStyle textStyleForIndex(
    int index,
    double fontSize, {
    FontWeight? fontWeight,
    Color? color,
  }) {
    final textShadows = [
      Shadow(
        color: Colors.black.withOpacity(0.3),
        blurRadius: 6,
        offset: Offset.zero,
      ),
    ];

    switch (index) {
      case 0:
        return GoogleFonts.literata(
          fontSize: fontSize,
          fontWeight: fontWeight ?? FontWeight.w600,
          color: color ?? Colors.white,
          height: 1.5,
          shadows: textShadows,
        );
      case 1:
        return GoogleFonts.cormorantGaramond(
          fontSize: fontSize,
          fontWeight: fontWeight ?? FontWeight.w600,
          color: color ?? Colors.white,
          height: 1.5,
          shadows: textShadows,
        );
      case 2:
        return GoogleFonts.crimsonText(
          fontSize: fontSize,
          fontWeight: fontWeight ?? FontWeight.w600,
          color: color ?? Colors.white,
          height: 1.5,
          shadows: textShadows,
        );
      case 3:
        return GoogleFonts.playfairDisplay(
          fontSize: fontSize,
          fontWeight: fontWeight ?? FontWeight.w600,
          color: color ?? Colors.white,
          height: 1.5,
          shadows: textShadows,
        );
      case 4:
        return GoogleFonts.montserrat(
          fontSize: fontSize,
          fontWeight: fontWeight ?? FontWeight.w600,
          color: color ?? Colors.white,
          height: 1.5,
          shadows: textShadows,
        );
      default:
        return GoogleFonts.literata(
          fontSize: fontSize,
          fontWeight: fontWeight ?? FontWeight.w600,
          color: color ?? Colors.white,
          height: 1.5,
          shadows: textShadows,
        );
    }
  }

  static double calculateVerseFontSize(
    String text,
    double baseSize, {
    double styleScale = 1.0,
  }) {
    final length = text.length;
    double multiplier = 1.0;

    if (length > 420) {
      multiplier = 0.6;
    } else if (length > 360) {
      multiplier = 0.68;
    } else if (length > 320) {
      multiplier = 0.75;
    } else if (length > 260) {
      multiplier = 0.82;
    } else if (length > 210) {
      multiplier = 0.9;
    }

    return baseSize * styleScale * multiplier;
  }

  static int maxLinesForText(String text) {
    final length = text.length;
    if (length > 440) return 12;
    if (length > 380) return 11;
    if (length > 320) return 10;
    if (length > 260) return 9;
    return 8;
  }
}
