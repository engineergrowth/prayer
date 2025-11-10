import 'dart:ui' as ui;
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:share_plus/share_plus.dart';

class VerseSharingSheet extends StatefulWidget {
  final String verseReference;
  final String verseText;
  final String? bibleVersion;

  const VerseSharingSheet({
    super.key,
    required this.verseReference,
    required this.verseText,
    this.bibleVersion,
  });

  @override
  State<VerseSharingSheet> createState() => _VerseSharingSheetState();
}

class _VerseSharingSheetState extends State<VerseSharingSheet> {
  final GlobalKey _previewKey = GlobalKey();

  // Available background images (matching the cropped images in assets)
  final List<String> _backgroundImages = [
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

  // Font options
  final List<String> _fontNames = [
    'Literata', // Already used in app
    'Cormorant Garamond', // Elegant serif
    'Crimson Text', // Classic readable
    'Playfair Display', // High-contrast elegant
    'Montserrat', // Modern sans-serif
  ];

  int _selectedBackgroundIndex = 0;
  int _selectedFontIndex = 0;
  bool _isSharing = false;

  TextStyle _getSelectedFont(double fontSize, {FontWeight? fontWeight, Color? color}) {
    final textShadows = [
      Shadow(
        color: Colors.black.withOpacity(0.3),
        blurRadius: 6,
        offset: Offset.zero,
      ),
    ];

    switch (_selectedFontIndex) {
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

  Future<void> _shareVerse() async {
    setState(() {
      _isSharing = true;
    });

    try {
      // Capture the preview as an image at 2x resolution (good quality, reasonable file size)
      final RenderRepaintBoundary boundary = _previewKey.currentContext!
          .findRenderObject() as RenderRepaintBoundary;

      final ui.Image image = await boundary.toImage(pixelRatio: 2.0);
      final ByteData? byteData =
          await image.toByteData(format: ui.ImageByteFormat.png);
      final Uint8List pngBytes = byteData!.buffer.asUint8List();

      // Check file size for debugging
      print('Image size: ${(pngBytes.length / 1024 / 1024).toStringAsFixed(2)} MB');

      // Create XFile from bytes (works on all platforms including web)
      final xFile = XFile.fromData(
        pngBytes,
        name: 'verse_${DateTime.now().millisecondsSinceEpoch}.png',
        mimeType: 'image/png',
      );

      // Share the file
      await Share.shareXFiles(
        [xFile],
        text: '${widget.verseReference}\n\n"${widget.verseText}"\n\nShared via Christ Growth',
      );
    } catch (e) {
      print('Error sharing verse: $e');
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Failed to share verse: ${e.toString()}'),
            backgroundColor: Theme.of(context).colorScheme.error,
          ),
        );
      }
    } finally {
      if (mounted) {
        setState(() {
          _isSharing = false;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: const BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      child: SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            // Handle bar
            Container(
              margin: const EdgeInsets.only(top: 12, bottom: 8),
              width: 40,
              height: 4,
              decoration: BoxDecoration(
                color: const Color(0xFFE5E7EB),
                borderRadius: BorderRadius.circular(2),
              ),
            ),

            Expanded(
              child: SingleChildScrollView(
                padding: const EdgeInsets.fromLTRB(20, 16, 20, 24),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    // Header
                    Row(
                      children: [
                        Container(
                          padding: const EdgeInsets.all(8),
                          decoration: BoxDecoration(
                            color: Theme.of(context).colorScheme.primary.withOpacity(0.1),
                            borderRadius: BorderRadius.circular(8),
                          ),
                          child: Icon(
                            Icons.share,
                            color: Theme.of(context).colorScheme.primary,
                            size: 20,
                          ),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Text(
                            'Share Verse',
                            style: Theme.of(context).textTheme.titleLarge?.copyWith(
                              fontWeight: FontWeight.bold,
                              color: Theme.of(context).colorScheme.primary,
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 24),

                    // Preview
                    Text(
                      'Preview',
                      style: Theme.of(context).textTheme.titleMedium?.copyWith(
                        fontWeight: FontWeight.w600,
                        color: const Color(0xFF111827),
                      ),
                    ),
                    const SizedBox(height: 12),

                    Center(
                      child: ConstrainedBox(
                        constraints: const BoxConstraints(maxWidth: 400, maxHeight: 500),
                        child: RepaintBoundary(
                          key: _previewKey,
                          child: AspectRatio(
                            aspectRatio: 4 / 5, // Instagram portrait ratio (0.8)
                            child: Container(
                              decoration: BoxDecoration(
                                borderRadius: BorderRadius.circular(16),
                                boxShadow: [
                                  BoxShadow(
                                    color: Colors.black.withOpacity(0.1),
                                    blurRadius: 15,
                                    offset: const Offset(0, 4),
                                  ),
                                ],
                              ),
                              child: ClipRRect(
                                borderRadius: BorderRadius.circular(16),
                                child: Stack(
                                  fit: StackFit.expand,
                                  children: [
                                    // Background image
                                    Image.asset(
                                      _backgroundImages[_selectedBackgroundIndex],
                                      fit: BoxFit.cover,
                                    ),

                                    // Dark overlay for text readability
                                    Container(
                                      decoration: BoxDecoration(
                                        gradient: LinearGradient(
                                          begin: Alignment.topCenter,
                                          end: Alignment.bottomCenter,
                                          colors: [
                                            Colors.black.withOpacity(0.3),
                                            Colors.black.withOpacity(0.5),
                                          ],
                                        ),
                                      ),
                                    ),

                                    // Verse text
                                    Padding(
                                      padding: const EdgeInsets.all(20.0),
                                      child: Column(
                                        mainAxisAlignment: MainAxisAlignment.center,
                                        crossAxisAlignment: CrossAxisAlignment.center,
                                        children: [
                                          Flexible(
                                            child: Text(
                                              '"${widget.verseText}"',
                                              style: _getSelectedFont(16),
                                              textAlign: TextAlign.center,
                                              maxLines: 8,
                                              overflow: TextOverflow.ellipsis,
                                            ),
                                          ),
                                          const SizedBox(height: 12),
                                          Text(
                                            widget.bibleVersion != null
                                                ? '${widget.verseReference} (${widget.bibleVersion})'
                                                : widget.verseReference,
                                            style: _getSelectedFont(14, fontWeight: FontWeight.w700),
                                            textAlign: TextAlign.center,
                                          ),
                                          const SizedBox(height: 8),
                                          Text(
                                            'Christ Growth App',
                                            style: _getSelectedFont(11, fontWeight: FontWeight.w500),
                                            textAlign: TextAlign.center,
                                          ),
                                        ],
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ),
                          ),
                        ),
                      ),
                    ),

                    const SizedBox(height: 28),

                    // Background selector
                    Text(
                      'Choose Background',
                      style: Theme.of(context).textTheme.titleMedium?.copyWith(
                        fontWeight: FontWeight.w600,
                        color: const Color(0xFF111827),
                      ),
                    ),
                    const SizedBox(height: 12),

                    SizedBox(
                      height: 80,
                      child: ListView.builder(
                        scrollDirection: Axis.horizontal,
                        itemCount: _backgroundImages.length,
                        itemBuilder: (context, index) {
                          final isSelected = index == _selectedBackgroundIndex;
                          return GestureDetector(
                            onTap: () {
                              setState(() {
                                _selectedBackgroundIndex = index;
                              });
                            },
                            child: Container(
                              width: 80,
                              margin: const EdgeInsets.only(right: 12),
                              decoration: BoxDecoration(
                                borderRadius: BorderRadius.circular(12),
                                border: Border.all(
                                  color: isSelected
                                      ? Theme.of(context).colorScheme.primary
                                      : const Color(0xFFE5E7EB),
                                  width: isSelected ? 3 : 2,
                                ),
                                boxShadow: isSelected
                                    ? [
                                        BoxShadow(
                                          color: Theme.of(context)
                                              .colorScheme
                                              .primary
                                              .withOpacity(0.3),
                                          blurRadius: 8,
                                          offset: const Offset(0, 2),
                                        ),
                                      ]
                                    : null,
                              ),
                              child: ClipRRect(
                                borderRadius: BorderRadius.circular(10),
                                child: Image.asset(
                                  _backgroundImages[index],
                                  fit: BoxFit.cover,
                                ),
                              ),
                            ),
                          );
                        },
                      ),
                    ),

                    const SizedBox(height: 28),

                    // Font selector
                    Text(
                      'Choose Font',
                      style: Theme.of(context).textTheme.titleMedium?.copyWith(
                        fontWeight: FontWeight.w600,
                        color: const Color(0xFF111827),
                      ),
                    ),
                    const SizedBox(height: 12),

                    Wrap(
                      spacing: 8,
                      runSpacing: 8,
                      children: List.generate(_fontNames.length, (index) {
                        final isSelected = index == _selectedFontIndex;
                        return GestureDetector(
                          onTap: () {
                            setState(() {
                              _selectedFontIndex = index;
                            });
                          },
                          child: Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 20,
                              vertical: 12,
                            ),
                            decoration: BoxDecoration(
                              color: isSelected
                                  ? Theme.of(context).colorScheme.primary
                                  : Colors.white,
                              borderRadius: BorderRadius.circular(12),
                              border: Border.all(
                                color: isSelected
                                    ? Theme.of(context).colorScheme.primary
                                    : const Color(0xFFE5E7EB),
                                width: 2,
                              ),
                            ),
                            child: Text(
                              _fontNames[index],
                              style: _getSelectedFont(
                                14,
                                fontWeight: FontWeight.w600,
                                color: isSelected
                                    ? Colors.white
                                    : const Color(0xFF111827),
                              ),
                            ),
                          ),
                        );
                      }),
                    ),

                    const SizedBox(height: 32),

                    // Share button
                    SizedBox(
                      width: double.infinity,
                      child: Container(
                        decoration: BoxDecoration(
                          gradient: LinearGradient(
                            begin: Alignment.topLeft,
                            end: Alignment.bottomRight,
                            colors: [
                              Theme.of(context).colorScheme.primary,
                              Theme.of(context).colorScheme.primary.withOpacity(0.85),
                            ],
                          ),
                          borderRadius: BorderRadius.circular(16),
                          boxShadow: [
                            BoxShadow(
                              color: Theme.of(context).colorScheme.primary.withOpacity(0.3),
                              blurRadius: 12,
                              offset: const Offset(0, 4),
                            ),
                          ],
                        ),
                        child: ElevatedButton(
                          onPressed: _isSharing ? null : _shareVerse,
                          style: ElevatedButton.styleFrom(
                            backgroundColor: Colors.transparent,
                            foregroundColor: Colors.white,
                            shadowColor: Colors.transparent,
                            padding: const EdgeInsets.symmetric(vertical: 20),
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(16),
                            ),
                          ),
                          child: _isSharing
                              ? const SizedBox(
                                  height: 20,
                                  width: 20,
                                  child: CircularProgressIndicator(
                                    color: Colors.white,
                                    strokeWidth: 2.5,
                                  ),
                                )
                              : Row(
                                  mainAxisAlignment: MainAxisAlignment.center,
                                  children: [
                                    const Icon(Icons.share, size: 20),
                                    const SizedBox(width: 12),
                                    Text(
                                      'Share Verse',
                                      style: Theme.of(context).textTheme.titleMedium?.copyWith(
                                        color: Colors.white,
                                        fontWeight: FontWeight.w600,
                                      ),
                                    ),
                                  ],
                                ),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
