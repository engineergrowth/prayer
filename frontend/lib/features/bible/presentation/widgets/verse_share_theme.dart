import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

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
}
