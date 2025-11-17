import 'package:flutter/material.dart';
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
  static const backgroundImages = [
    'assets/images/1_Cropped.jpg',
    'assets/images/2_Cropped.jpg',
    'assets/images/3_Cropped.jpg',
    'assets/images/5_Cropped.jpg',
    'assets/images/7_Cropped.jpg',
    'assets/images/9_Cropped.jpg',
    'assets/images/10_Cropped.jpg',
    'assets/images/11_Cropped.jpg',
    'assets/images/12_Cropped.jpg',
    'assets/images/15_Cropped.jpg',
    'assets/images/16_Cropped.jpg',
    'assets/images/18_Cropped.jpg',
    'assets/images/19_Cropped.jpg',
    'assets/images/20_Cropped.jpg',
  ];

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
