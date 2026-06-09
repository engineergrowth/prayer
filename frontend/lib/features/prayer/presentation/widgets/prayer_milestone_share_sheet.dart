import 'dart:math';
import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:share_plus/share_plus.dart';
import '../../../bible/presentation/widgets/verse_share_theme.dart';

class PrayerMilestoneData {
  final int totalPrayed;
  final String? prayedForName;
  final String? prayedForLocation;

  const PrayerMilestoneData({
    required this.totalPrayed,
    this.prayedForName,
    this.prayedForLocation,
  });

  static PrayerMilestoneData? fromResponse(Map<String, dynamic>? data) {
    if (data == null) return null;
    final isMilestone = data['isMilestone'] as bool? ?? false;
    if (!isMilestone) return null;
    return PrayerMilestoneData(
      totalPrayed: data['totalPrayed'] as int? ?? 0,
      prayedForName: data['prayedForName'] as String?,
      prayedForLocation: data['prayedForLocation'] as String?,
    );
  }
}

class PrayerMilestoneShareSheet extends StatefulWidget {
  final PrayerMilestoneData milestone;

  const PrayerMilestoneShareSheet({super.key, required this.milestone});

  static Future<void> show(BuildContext context, PrayerMilestoneData milestone) {
    return showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      useSafeArea: true,
      builder: (_) => PrayerMilestoneShareSheet(milestone: milestone),
    );
  }

  @override
  State<PrayerMilestoneShareSheet> createState() => _PrayerMilestoneShareSheetState();
}

class _PrayerMilestoneShareSheetState extends State<PrayerMilestoneShareSheet> {
  final _cardKey = GlobalKey();
  bool _isSharing = false;
  String? _backgroundAsset;

  @override
  void initState() {
    super.initState();
    VerseShareTheme.ensureBackgroundsLoaded().then((backgrounds) {
      if (mounted && backgrounds.isNotEmpty) {
        setState(() {
          _backgroundAsset = backgrounds[Random().nextInt(backgrounds.length)];
        });
      }
    });
  }

  String _ordinal(int n) {
    if (n >= 11 && n <= 13) return '${n}th';
    switch (n % 10) {
      case 1:
        return '${n}st';
      case 2:
        return '${n}nd';
      case 3:
        return '${n}rd';
      default:
        return '${n}th';
    }
  }

  String get _prayerLine {
    final name = widget.milestone.prayedForName;
    final location = widget.milestone.prayedForLocation;
    if (name != null && location != null) return 'I prayed for $name from $location.';
    if (name != null) return 'I prayed for $name today.';
    return 'I just prayed for someone today.';
  }

  String get _milestoneLine {
    return 'This was my ${_ordinal(widget.milestone.totalPrayed)} prayer on Christ Growth.';
  }

  Future<void> _share() async {
    setState(() => _isSharing = true);
    try {
      final boundary = _cardKey.currentContext!.findRenderObject() as RenderRepaintBoundary;
      final ui.Image image = await boundary.toImage(pixelRatio: 3.0);
      final ByteData? byteData = await image.toByteData(format: ui.ImageByteFormat.png);
      final Uint8List pngBytes = byteData!.buffer.asUint8List();

      final xFile = XFile.fromData(pngBytes, name: 'prayer_milestone.png', mimeType: 'image/png');
      await Share.shareXFiles(
        [xFile],
        text: '$_prayerLine $_milestoneLine Come pray with me on Christ Growth.',
      );
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Could not share: ${e.toString()}')),
        );
      }
    } finally {
      if (mounted) setState(() => _isSharing = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return Container(
      decoration: BoxDecoration(
        color: theme.scaffoldBackgroundColor,
        borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
      ),
      child: SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              margin: const EdgeInsets.only(top: 12, bottom: 16),
              width: 40,
              height: 4,
              decoration: BoxDecoration(
                color: theme.colorScheme.onSurface.withOpacity(0.15),
                borderRadius: BorderRadius.circular(2),
              ),
            ),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 20),
              child: Text(
                'Share Your Milestone 🙏',
                style: theme.textTheme.titleLarge?.copyWith(fontWeight: FontWeight.bold),
              ),
            ),
            const SizedBox(height: 4),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 20),
              child: Text(
                'Invite others to join you in prayer.',
                style: theme.textTheme.bodyMedium?.copyWith(
                  color: theme.colorScheme.onSurface.withOpacity(0.6),
                ),
              ),
            ),
            const SizedBox(height: 20),

            // The shareable card
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 20),
              child: RepaintBoundary(
                key: _cardKey,
                child: AspectRatio(
                  aspectRatio: 1.0,
                  child: ClipRRect(
                    borderRadius: BorderRadius.circular(16),
                    child: Stack(
                      fit: StackFit.expand,
                      children: [
                        if (_backgroundAsset != null)
                          Image.asset(_backgroundAsset!, fit: BoxFit.cover)
                        else
                          Container(color: const Color(0xFF1A3A2A)),
                        // Dark gradient overlay
                        Container(
                          decoration: const BoxDecoration(
                            gradient: LinearGradient(
                              begin: Alignment.topCenter,
                              end: Alignment.bottomCenter,
                              colors: [
                                Color(0x33000000),
                                Color(0xCC000000),
                              ],
                            ),
                          ),
                        ),
                        // Text content
                        Padding(
                          padding: const EdgeInsets.all(28),
                          child: Column(
                            mainAxisAlignment: MainAxisAlignment.center,
                            crossAxisAlignment: CrossAxisAlignment.center,
                            children: [
                              const Text('🙏', style: TextStyle(fontSize: 36)),
                              const SizedBox(height: 16),
                              Text(
                                _prayerLine,
                                textAlign: TextAlign.center,
                                style: const TextStyle(
                                  color: Colors.white,
                                  fontSize: 18,
                                  fontWeight: FontWeight.w500,
                                  height: 1.4,
                                  shadows: [Shadow(color: Colors.black54, blurRadius: 4)],
                                ),
                              ),
                              const SizedBox(height: 12),
                              Text(
                                _milestoneLine,
                                textAlign: TextAlign.center,
                                style: const TextStyle(
                                  color: Colors.white,
                                  fontSize: 15,
                                  fontWeight: FontWeight.w400,
                                  height: 1.4,
                                  shadows: [Shadow(color: Colors.black54, blurRadius: 4)],
                                ),
                              ),
                              const SizedBox(height: 20),
                              const Text(
                                'Come pray with me.',
                                textAlign: TextAlign.center,
                                style: TextStyle(
                                  color: Color(0xFFFFD700),
                                  fontSize: 15,
                                  fontWeight: FontWeight.w600,
                                  letterSpacing: 0.5,
                                  shadows: [Shadow(color: Colors.black54, blurRadius: 4)],
                                ),
                              ),
                              const SizedBox(height: 6),
                              const Text(
                                'Christ Growth',
                                textAlign: TextAlign.center,
                                style: TextStyle(
                                  color: Color(0xAAFFFFFF),
                                  fontSize: 12,
                                  letterSpacing: 1.5,
                                ),
                              ),
                              const SizedBox(height: 4),
                              const Text(
                                'www.christgrowth.com',
                                textAlign: TextAlign.center,
                                style: TextStyle(
                                  color: Color(0x88FFFFFF),
                                  fontSize: 11,
                                  letterSpacing: 0.5,
                                ),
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

            const SizedBox(height: 20),

            // Action buttons
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 20),
              child: SizedBox(
                width: double.infinity,
                child: ElevatedButton.icon(
                  onPressed: _isSharing ? null : _share,
                  icon: _isSharing
                      ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                      : const Icon(Icons.share_outlined),
                  label: Text(_isSharing ? 'Sharing...' : 'Share'),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: theme.colorScheme.primary,
                    foregroundColor: Colors.white,
                    padding: const EdgeInsets.symmetric(vertical: 16),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                  ),
                ),
              ),
            ),
            const SizedBox(height: 8),
            TextButton(
              onPressed: () => Navigator.of(context).pop(),
              child: Text(
                'Maybe later',
                style: TextStyle(color: theme.colorScheme.onSurface.withOpacity(0.5)),
              ),
            ),
            const SizedBox(height: 8),
          ],
        ),
      ),
    );
  }
}
