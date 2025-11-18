import 'dart:ui' as ui;
import 'package:auto_size_text/auto_size_text.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:share_plus/share_plus.dart';

import 'verse_share_theme.dart';

class VerseSharingSheet extends StatefulWidget {
  final String verseReference;
  final String verseText;
  final String? bibleVersion;
  final int? initialBackgroundIndex;
  final int? initialFontIndex;
  final int? initialStyleIndex;

  const VerseSharingSheet({
    super.key,
    required this.verseReference,
    required this.verseText,
    this.bibleVersion,
    this.initialBackgroundIndex,
    this.initialFontIndex,
    this.initialStyleIndex,
  });

  @override
  State<VerseSharingSheet> createState() => _VerseSharingSheetState();
}

class _VerseSharingSheetState extends State<VerseSharingSheet> {
  final GlobalKey _previewKey = GlobalKey();

  int _selectedBackgroundIndex = 0;
  int _selectedFontIndex = 0;
  int _selectedStyleIndex = 0;
  bool _isSharing = false;

  List<String> get _backgrounds => VerseShareTheme.backgroundImages;

  String? get _currentBackgroundAsset {
    final backgrounds = _backgrounds;
    if (backgrounds.isEmpty) {
      return null;
    }
    return backgrounds[_selectedBackgroundIndex % backgrounds.length];
  }

  @override
  void initState() {
    super.initState();
    _selectedBackgroundIndex = widget.initialBackgroundIndex ?? 0;
    _selectedFontIndex = widget.initialFontIndex ?? 0;
    _selectedStyleIndex = widget.initialStyleIndex ?? 0;
    _loadBackgroundAssets();
  }

  void _loadBackgroundAssets() {
    VerseShareTheme.ensureBackgroundsLoaded().then((_) {
      if (!mounted) return;
      final backgrounds = _backgrounds;
      setState(() {
        if (backgrounds.isEmpty) {
          _selectedBackgroundIndex = 0;
        } else {
          _selectedBackgroundIndex %= backgrounds.length;
        }
      });
    });
  }

  TextStyle _getSelectedFont(double fontSize,
      {FontWeight? fontWeight, Color? color}) {
    return VerseShareTheme.textStyleForIndex(
      _selectedFontIndex,
      fontSize,
      fontWeight: fontWeight,
      color: color,
    );
  }

  VerseShareStyle get _currentStyle {
    final styles = VerseShareTheme.styles;
    if (styles.isEmpty) {
      return const VerseShareStyle(
        label: 'Default',
        mainAxisAlignment: MainAxisAlignment.center,
        crossAxisAlignment: CrossAxisAlignment.center,
        verseTextAlign: TextAlign.center,
        referenceTextAlign: TextAlign.center,
        referenceBelowVerse: true,
        padding: EdgeInsets.all(24),
      );
    }
    return styles[_selectedStyleIndex % styles.length];
  }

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

  List<Widget> _buildStyledChildren() {
    final style = _currentStyle;
    final baseTextStyle = _getSelectedFont(24, fontWeight: FontWeight.w600);

    Widget _styledText({
      required String text,
      required TextStyle textStyle,
      required TextAlign align,
      int? maxLines,
    }) {
      return Align(
        alignment: _alignmentFromTextAlign(align),
        child: Text(
          text,
          style: textStyle,
          textAlign: align,
          maxLines: maxLines,
          overflow: maxLines != null ? TextOverflow.ellipsis : null,
        ),
      );
    }

    final reference = _styledText(
      text: widget.bibleVersion != null
          ? '${widget.verseReference} (${VerseShareTheme.getDisplayName(widget.bibleVersion!)})'
          : widget.verseReference,
      textStyle: baseTextStyle.copyWith(
        fontSize: 18 * style.referenceFontScale,
        color: Colors.white.withOpacity(0.9),
      ),
      align: style.referenceTextAlign,
    );

    final verseFontSize = VerseShareTheme.calculateVerseFontSize(
      widget.verseText,
      26,
      styleScale: style.verseFontScale,
    );

    final verseWidget = Align(
      alignment: _alignmentFromTextAlign(style.verseTextAlign),
      child: AutoSizeText(
        '"${widget.verseText}"',
        style: baseTextStyle.copyWith(
          fontSize: verseFontSize,
          height: 1.35,
        ),
        textAlign: style.verseTextAlign,
        maxLines: VerseShareTheme.maxLinesForText(widget.verseText) + 1,
        minFontSize: 12,
        overflowReplacement: AutoSizeText(
          '"${widget.verseText}"',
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

    final brand = _styledText(
      text: 'Christ Growth App',
      textStyle: baseTextStyle.copyWith(
        fontSize: 13,
        color: Colors.white70,
        letterSpacing: 1.2,
      ),
      align: style.referenceTextAlign,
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
      brand,
    ]);

    return children;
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
      print(
          'Image size: ${(pngBytes.length / 1024 / 1024).toStringAsFixed(2)} MB');

      // Create XFile from bytes (works on all platforms including web)
      final xFile = XFile.fromData(
        pngBytes,
        name: 'verse_${DateTime.now().millisecondsSinceEpoch}.png',
        mimeType: 'image/png',
      );

      // Share the file
      await Share.shareXFiles(
        [xFile],
        text:
            '${widget.verseReference}\n\n"${widget.verseText}"\n\nShared via Christ Growth',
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
    final backgrounds = _backgrounds;
    final backgroundAsset = _currentBackgroundAsset;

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
                            color: Theme.of(context)
                                .colorScheme
                                .primary
                                .withOpacity(0.1),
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
                            style: Theme.of(context)
                                .textTheme
                                .titleLarge
                                ?.copyWith(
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
                        constraints:
                            const BoxConstraints(maxWidth: 400, maxHeight: 500),
                        child: RepaintBoundary(
                          key: _previewKey,
                          child: AspectRatio(
                            aspectRatio:
                                4 / 5, // Instagram portrait ratio (0.8)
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
                                    if (backgroundAsset != null)
                                      Image.asset(
                                        backgroundAsset,
                                        fit: BoxFit.cover,
                                      )
                                    else
                                      Container(color: Colors.black),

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
                                      padding: _currentStyle.padding,
                                      child: Column(
                                        mainAxisAlignment:
                                            _currentStyle.mainAxisAlignment,
                                        crossAxisAlignment:
                                            _currentStyle.crossAxisAlignment,
                                        children: _buildStyledChildren(),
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

                    Text(
                      'Layout Style',
                      style: Theme.of(context).textTheme.titleMedium?.copyWith(
                            fontWeight: FontWeight.w600,
                            color: const Color(0xFF111827),
                          ),
                    ),
                    const SizedBox(height: 12),

                    Wrap(
                      spacing: 12,
                      runSpacing: 12,
                      children:
                          List.generate(VerseShareTheme.styles.length, (index) {
                        final style = VerseShareTheme.styles[index];
                        final isSelected = index == _selectedStyleIndex;
                        return GestureDetector(
                          onTap: () {
                            setState(() {
                              _selectedStyleIndex = index;
                            });
                          },
                          child: Container(
                            width: 72,
                            height: 72,
                            alignment: Alignment.center,
                            decoration: BoxDecoration(
                              color: isSelected
                                  ? Theme.of(context).colorScheme.primary
                                  : Colors.white,
                              shape: BoxShape.circle,
                              border: Border.all(
                                color: isSelected
                                    ? Theme.of(context).colorScheme.primary
                                    : const Color(0xFFE5E7EB),
                                width: 2,
                              ),
                              boxShadow: isSelected
                                  ? [
                                      BoxShadow(
                                        color: Theme.of(context)
                                            .colorScheme
                                            .primary
                                            .withOpacity(0.25),
                                        blurRadius: 10,
                                        offset: const Offset(0, 4),
                                      ),
                                    ]
                                  : null,
                            ),
                            child: Text(
                              style.label,
                              style: Theme.of(context)
                                  .textTheme
                                  .titleLarge
                                  ?.copyWith(
                                    color: isSelected
                                        ? Colors.white
                                        : const Color(0xFF111827),
                                    fontWeight: FontWeight.w700,
                                  ),
                            ),
                          ),
                        );
                      }),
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

                    if (backgrounds.isEmpty)
                      Container(
                        width: double.infinity,
                        padding: const EdgeInsets.all(16),
                        decoration: BoxDecoration(
                          color: const Color(0xFFF3F4F6),
                          borderRadius: BorderRadius.circular(12),
                          border: Border.all(color: const Color(0xFFE5E7EB)),
                        ),
                        child: const Text(
                          'Add images to assets/images/background to see them here.',
                          style: TextStyle(
                            color: Color(0xFF6B7280),
                            fontSize: 14,
                          ),
                        ),
                      )
                    else
                      SizedBox(
                        height: 80,
                        child: ListView.builder(
                          scrollDirection: Axis.horizontal,
                          itemCount: backgrounds.length,
                          itemBuilder: (context, index) {
                            final isSelected =
                                index ==
                                    _selectedBackgroundIndex %
                                        backgrounds.length;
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
                                    backgrounds[index],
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
                      children: List.generate(VerseShareTheme.fontNames.length,
                          (index) {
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
                              VerseShareTheme.fontNames[index],
                              style: VerseShareTheme.textStyleForIndex(
                                index,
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
                              Theme.of(context)
                                  .colorScheme
                                  .primary
                                  .withOpacity(0.85),
                            ],
                          ),
                          borderRadius: BorderRadius.circular(16),
                          boxShadow: [
                            BoxShadow(
                              color: Theme.of(context)
                                  .colorScheme
                                  .primary
                                  .withOpacity(0.3),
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
                                      style: Theme.of(context)
                                          .textTheme
                                          .titleMedium
                                          ?.copyWith(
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
