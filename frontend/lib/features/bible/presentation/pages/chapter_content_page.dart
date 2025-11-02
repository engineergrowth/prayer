import 'package:flutter/gestures.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:flutter_html/flutter_html.dart';
import '../../providers/bible_provider.dart';
import '../../providers/verse_notes_provider.dart';
import '../../../../core/di/injection.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/storage/preferences_service.dart';
import '../../../main/presentation/widgets/bottom_navigation.dart';

class ChapterContentPage extends ConsumerStatefulWidget {
  final String chapterId;
  final String reference;

  const ChapterContentPage({
    super.key,
    required this.chapterId,
    required this.reference,
  });

  @override
  ConsumerState<ChapterContentPage> createState() => _ChapterContentPageState();
}

class _ChapterContentPageState extends ConsumerState<ChapterContentPage> {
  double _fontSize = 18.0;
  final Map<String, String> _verseTextsBySid = {}; // Stores verse SID -> text
  Set<String> _versesWithNotes = {}; // Track which verses have notes

  String get bookId => widget.chapterId.split('.')[0];

  @override
  void initState() {
    super.initState();
    _loadFontPreference();
    _loadNotes();
  }

  Future<void> _loadFontPreference() async {
    try {
      final prefs = getIt<PreferencesService>();
      final fs = prefs.getBibleFontSize();
      if (mounted) {
        setState(() {
          _fontSize = fs;
        });
      }
    } catch (e) {
      print('Error loading local bible font size: $e');
    }
  }

  void _loadNotes() async {
    try {
      final notes = await ref.read(verseNotesServiceProvider).getNotes(chapterId: widget.chapterId);
      print('Loaded ${notes.length} notes for chapter ${widget.chapterId}');

      setState(() {
        _versesWithNotes = notes.map((note) {
          // Extract verse number from verseRef like "Genesis 1:3" -> "3"
          final parts = note.verseRef.split(':');
          final verseNum = parts.length > 1 ? parts[1].trim() : '';
          print('Note verseRef: ${note.verseRef} -> extracted: $verseNum');
          return verseNum;
        }).where((v) => v.isNotEmpty).toSet();

        print('Verses with notes: $_versesWithNotes');
      });
    } catch (e) {
      print('Error loading notes: $e');
    }
  }

  String _wrapVersesAsAnchors(String html) {
    final spanRegex = RegExp(
      r'(<span[^>]*class="[^"]*\bv\b[^"]*"[^>]*>.*?</span>)([\s\S]*?)(?=(<span[^>]*class="[^"]*\bv\b[^"]*"[^>]*data-sid="[^"]+"[^>]*>|$))',
      caseSensitive: false,
      multiLine: true,
    );

    _verseTextsBySid.clear();

    final spanMatches = spanRegex.allMatches(html).toList();
    if (spanMatches.isNotEmpty) {
      return html.replaceAllMapped(spanRegex, (match) {
        final verseSpan = match.group(1)!;
        final sid = match.group(2)!;
        final verseRemainder = match.group(3) ?? '';
        final verseHtml = '$verseSpan$verseRemainder';

        final verseText = _stripHtmlTags(verseHtml);
        _verseTextsBySid[sid] = verseText;

        final verseNumber = sid.split('.').last;
        final hasNote = _versesWithNotes.contains(verseNumber);
        final classes = hasNote ? 'verse has-note' : 'verse';

        return '<a class="$classes" data-sid="$sid" data-verse="$verseNumber" href="verse:$sid">$verseHtml</a>';
      });
    }

    // Fallback: handle chapters that only include superscript digits for verse markers.
    final buffer = StringBuffer();
    final verseHtmlBuffer = StringBuffer();
    String? currentSid;
    bool insideVerse = false;

    int i = 0;
    while (i < html.length) {
      final char = html[i];

      if (_isSuperscriptDigit(char)) {
        // Close the previous verse, if any.
        if (insideVerse && currentSid != null) {
          _verseTextsBySid[currentSid] = _stripHtmlTags(verseHtmlBuffer.toString());
          verseHtmlBuffer.clear();
          buffer.write('</a>');
          insideVerse = false;
        }

        // Collect the full superscript (may be multiple digits).
        final superscriptBuffer = StringBuffer();
        int j = i;
        while (j < html.length && _isSuperscriptDigit(html[j])) {
          superscriptBuffer.write(html[j]);
          j++;
        }
        final superscriptDigits = superscriptBuffer.toString();
        final verseNumber = _superscriptToNormal(superscriptDigits);
        final sid = '${widget.chapterId}.$verseNumber';
        final hasNote = _versesWithNotes.contains(verseNumber);
        final classes = hasNote ? 'verse has-note' : 'verse';

        buffer.write('<a class="$classes" data-sid="$sid" data-verse="$verseNumber" href="verse:$sid">');
        buffer.write(superscriptDigits);
        verseHtmlBuffer.write(superscriptDigits);

        insideVerse = true;
        currentSid = sid;
        i = j;
        continue;
      }

      if (insideVerse) {
        verseHtmlBuffer.write(char);
      }
      buffer.write(char);
      i++;
    }

    if (insideVerse && currentSid != null) {
      _verseTextsBySid[currentSid] = _stripHtmlTags(verseHtmlBuffer.toString());
      buffer.write('</a>');
    }

    return buffer.toString();
  }

  String _stripHtmlTags(String html) {
    final withoutTags = html
        .replaceAll(RegExp(r'<[^>]*>'), ' ')
        .replaceAll('&nbsp;', ' ')
        .replaceAll('&amp;', '&')
        .replaceAll('&lt;', '<')
        .replaceAll('&gt;', '>');

    return withoutTags.replaceAll(RegExp(r'\s+'), ' ').trim();
  }

  String _colorToCss(Color color) {
    final rgb = color.value.toRadixString(16).padLeft(8, '0').substring(2);
    return '#$rgb';
  }

  String _applyHeadingStyles(String html, ThemeData theme) {
    final s1Color = _colorToCss(theme.colorScheme.primary);
    final s2Color = _colorToCss(theme.colorScheme.primary.withOpacity(0.85));
    const referenceColor = '#9CA3AF';

    String wrapWithStyle(String html, RegExp regex, String style) {
      return html.replaceAllMapped(regex, (match) {
        final open = match.group(1)!;
        final inner = match.group(2)!;
        final close = match.group(3)!;

        // If the inner already has a span wrapper, avoid nesting multiple times.
        if (inner.trimLeft().startsWith('<span data-styled="true"')) {
          return match.group(0)!;
        }

        return '$open<span data-styled="true" style="$style">$inner</span>$close';
      });
    }

    html = wrapWithStyle(
      html,
      RegExp(r'(<p[^>]*class="[^"]*\bs1\b[^>]*">)([\s\S]*?)(</p>)'),
      'display:block;color:$s1Color;font-weight:700;font-size:${_fontSize + 6}px;margin-top:20px;margin-bottom:10px;letter-spacing:-0.5px;'
      'font-family:inherit;',
    );

    html = wrapWithStyle(
      html,
      RegExp(r'(<p[^>]*class="[^"]*\bs2\b[^>]*">)([\s\S]*?)(</p>)'),
      'display:block;color:$s2Color;font-weight:600;font-size:${_fontSize + 3}px;margin-top:16px;margin-bottom:8px;letter-spacing:-0.3px;'
      'font-family:inherit;',
    );

    html = wrapWithStyle(
      html,
      RegExp(r'(<p[^>]*class="[^"]*\br\b[^>]*">)([\s\S]*?)(</p>)'),
      'display:block;color:$referenceColor;font-style:italic;font-size:${_fontSize - 2}px;margin-top:2px;margin-bottom:10px;'
      'font-family:inherit;',
    );

    return html;
  }

  // Superscript digits for verse numbers
  static const _superscriptDigits = '⁰¹²³⁴⁵⁶⁷⁸⁹';
  static const _normalDigits = '0123456789';

  String _superscriptToNormal(String superscript) {
    return superscript.split('').map((char) {
      final index = _superscriptDigits.indexOf(char);
      return index >= 0 ? _normalDigits[index] : char;
    }).join();
  }

  bool _isSuperscriptDigit(String char) {
    return _superscriptDigits.contains(char);
  }

  void _showVerseActions(String verseNumber, String verseText) async {
    // Check if there's an existing note and load it
    final hasNote = _versesWithNotes.contains(verseNumber);
    String? existingNoteText;

    if (hasNote) {
      try {
        final notes = await ref.read(verseNotesServiceProvider).getNotes(chapterId: widget.chapterId);
        final existingNote = notes.where((note) =>
          note.verseRef == '${widget.reference}:$verseNumber'
        ).firstOrNull;

        if (existingNote != null) {
          existingNoteText = existingNote.note;
        }
      } catch (e) {
        print('Error loading note: $e');
      }
    }

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (context) => Container(
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
        ),
        padding: const EdgeInsets.symmetric(vertical: 28, horizontal: 24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Premium header
            Row(
              children: [
                Container(
                  padding: const EdgeInsets.all(8),
                  decoration: BoxDecoration(
                    color: Theme.of(context).colorScheme.primary.withOpacity(0.1),
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: Icon(
                    Icons.menu_book,
                    color: Theme.of(context).colorScheme.primary,
                    size: 20,
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Text(
                    '${widget.reference}:$verseNumber',
                    style: Theme.of(context).textTheme.titleMedium?.copyWith(
                      fontWeight: FontWeight.bold,
                      color: Theme.of(context).colorScheme.primary,
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 20),

            // Verse preview or existing note
            if (existingNoteText != null) ...[
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: Theme.of(context).colorScheme.primary.withOpacity(0.05),
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(
                    color: Theme.of(context).colorScheme.primary.withOpacity(0.2),
                  ),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Icon(
                          Icons.note,
                          size: 16,
                          color: Theme.of(context).colorScheme.primary,
                        ),
                        const SizedBox(width: 6),
                        Text(
                          'Your Note',
                          style: Theme.of(context).textTheme.labelMedium?.copyWith(
                            color: Theme.of(context).colorScheme.primary,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    Text(
                      existingNoteText,
                      style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                        color: const Color(0xFF374151),
                      ),
                    ),
                  ],
                ),
              ),
            ] else ...[
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: const Color(0xFFF9FAFB),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Text(
                  verseText.trim().replaceAll('\n', ' '),
                  style: Theme.of(context).textTheme.bodyLarge?.copyWith(
                    color: const Color(0xFF6B7280),
                    fontStyle: FontStyle.italic,
                    height: 1.6,
                    fontSize: 16,
                  ),
                  maxLines: 3,
                  overflow: TextOverflow.ellipsis,
                ),
              ),
            ],

            const SizedBox(height: 24),

            // Premium action buttons
            _buildActionButton(
              context: context,
              icon: hasNote ? Icons.edit_note : Icons.note_add,
              title: hasNote ? 'Edit Note' : 'Add Note',
              subtitle: hasNote ? 'Update your thoughts' : 'Capture your insights',
              onTap: () {
                Navigator.pop(context);
                _showNoteDialog(verseNumber, verseText);
              },
            ),
            const SizedBox(height: 12),
            _buildActionButton(
              context: context,
              icon: Icons.bolt,
              title: 'Jump Start',
              subtitle: 'Quick background on this verse',
              onTap: () {
                Navigator.pop(context);
                _showExploreDialog(verseNumber, verseText);
              },
            ),
            const SizedBox(height: 24),
          ],
        ),
      ),
    );
  }

  Widget _buildActionButton({
    required BuildContext context,
    required IconData icon,
    required String title,
    required String subtitle,
    required VoidCallback onTap,
  }) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(12),
      child: Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          border: Border.all(
            color: const Color(0xFFE5E7EB),
          ),
          borderRadius: BorderRadius.circular(12),
        ),
        child: Row(
          children: [
            Container(
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: Theme.of(context).colorScheme.primary.withOpacity(0.1),
                borderRadius: BorderRadius.circular(10),
              ),
              child: Icon(
                icon,
                color: Theme.of(context).colorScheme.primary,
                size: 22,
              ),
            ),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    style: Theme.of(context).textTheme.titleMedium?.copyWith(
                          fontWeight: FontWeight.w700,
                          color: const Color(0xFF111827),
                          fontSize: 16,
                        ) ?? const TextStyle(fontSize: 16, fontWeight: FontWeight.w700, color: Color(0xFF111827)),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    subtitle,
                    style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                          color: const Color(0xFF6B7280),
                          fontSize: 14,
                        ) ?? const TextStyle(fontSize: 14, color: Color(0xFF6B7280)),
                  ),
                ],
              ),
            ),
            Icon(
              Icons.arrow_forward_ios,
              size: 16,
              color: const Color(0xFF9CA3AF),
            ),
          ],
        ),
      ),
    );
  }

  void _showCompanionDialog(String verseNumber, String verseText) async {
    final questionController = TextEditingController();
    String? aiAnswer;
    bool isLoading = false;
    bool isRejected = false;

    showDialog(
      context: context,
      builder: (context) => StatefulBuilder(
        builder: (context, setState) => Dialog(
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(20),
          ),
          child: Container(
            padding: const EdgeInsets.all(28.0),
            child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                // Premium header
                Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.all(8),
                      decoration: BoxDecoration(
                        color: Theme.of(context).colorScheme.primary.withOpacity(0.1),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: Icon(
                        Icons.question_answer,
                        color: Theme.of(context).colorScheme.primary,
                        size: 20,
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Text(
                        '${widget.reference}:$verseNumber',
                        style: Theme.of(context).textTheme.titleMedium?.copyWith(
                          fontWeight: FontWeight.bold,
                          color: Theme.of(context).colorScheme.primary,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 20),
                // Verse text
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    color: const Color(0xFFF9FAFB),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Text(
                    verseText.trim().replaceAll('\n', ' '),
                    style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                      fontStyle: FontStyle.italic,
                      color: const Color(0xFF6B7280),
                      height: 1.5,
                    ),
                  ),
                ),
                const SizedBox(height: 20),
                if (aiAnswer == null) ...[
                  TextField(
                    controller: questionController,
                    decoration: InputDecoration(
                      hintText: 'What does this verse mean?',
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(12),
                        borderSide: const BorderSide(color: Color(0xFFE5E7EB)),
                      ),
                      enabledBorder: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(12),
                        borderSide: const BorderSide(color: Color(0xFFE5E7EB)),
                      ),
                      focusedBorder: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(12),
                        borderSide: BorderSide(
                          color: Theme.of(context).colorScheme.primary,
                          width: 2,
                        ),
                      ),
                      filled: true,
                      fillColor: Colors.white,
                      contentPadding: const EdgeInsets.all(16),
                    ),
                    maxLines: 3,
                    maxLength: 500,
                    enabled: !isLoading,
                    autofocus: true,
                    onChanged: (_) => setState(() {}),
                  ),
                ] else ...[
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.all(20),
                    decoration: BoxDecoration(
                      color: Theme.of(context).colorScheme.primary.withOpacity(0.05),
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(
                        color: Theme.of(context).colorScheme.primary.withOpacity(0.2),
                      ),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Icon(
                              isRejected ? Icons.info_outline : Icons.lightbulb,
                              size: 20,
                              color: Theme.of(context).colorScheme.primary,
                            ),
                            const SizedBox(width: 8),
                            Text(
                              isRejected ? 'Unable to answer' : 'Biblical Insight',
                              style: Theme.of(context).textTheme.titleSmall?.copyWith(
                                fontWeight: FontWeight.bold,
                                color: Theme.of(context).colorScheme.primary,
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 12),
                        Text(
                          aiAnswer!,
                          style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                            color: const Color(0xFF374151),
                            height: 1.6,
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 20),
                  OutlinedButton.icon(
                    icon: Icon(Icons.refresh, color: Theme.of(context).colorScheme.primary),
                    label: Text(
                      'Ask Another Question',
                      style: TextStyle(color: Theme.of(context).colorScheme.primary),
                    ),
                    style: OutlinedButton.styleFrom(
                      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
                      side: BorderSide(color: Theme.of(context).colorScheme.primary),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(10),
                      ),
                    ),
                    onPressed: () {
                      setState(() {
                        aiAnswer = null;
                        isRejected = false;
                        questionController.clear();
                      });
                    },
                  ),
                ],
                const SizedBox(height: 24),
                // Action buttons
                Row(
                  mainAxisAlignment: MainAxisAlignment.end,
                  children: [
                    TextButton(
                      onPressed: isLoading ? null : () => Navigator.pop(context),
                      style: TextButton.styleFrom(
                        padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
                      ),
                      child: const Text('Close'),
                    ),
                    if (aiAnswer == null) ...[
                      const SizedBox(width: 12),
                      ElevatedButton(
                        onPressed: isLoading || questionController.text.trim().isEmpty
                            ? null
                            : () async {
                        setState(() => isLoading = true);
                        try {
                          final apiClient = getIt<ApiClient>();
                          final response = await apiClient.askBibleCompanion(
                            verseRef: '${widget.reference}:$verseNumber',
                            verseText: verseText,
                            question: questionController.text.trim(),
                          );

                          final data = response.data as Map<String, dynamic>;
                          setState(() {
                            aiAnswer = data['answer'] as String? ?? 'Sorry, I encountered an error trying to answer your question.';
                            isRejected = data['isRejected'] as bool? ?? true;
                            isLoading = false;
                          });
                        } catch (e) {
                          setState(() => isLoading = false);
                          if (context.mounted) {
                            ScaffoldMessenger.of(context).showSnackBar(
                              SnackBar(content: Text('Error: ${e.toString()}')),
                            );
                          }
                        }
                      },
                        style: ElevatedButton.styleFrom(
                          padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 12),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(10),
                          ),
                        ),
                        child: isLoading
                            ? const SizedBox(
                                width: 16,
                                height: 16,
                                child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                              )
                            : const Text('Ask'),
                      ),
                    ],
                  ],
                ),
              ],
            ),
            ),
          ),
        ),
      ),
    );
  }

  void _showExploreDialog(String verseNumber, String verseText) async {
    Map<String, dynamic>? exploreData;
    bool isLoading = false;
    int exploresRemaining = 100;
    bool isLoadingLimits = true;

    showDialog(
      context: context,
      builder: (context) => StatefulBuilder(
        builder: (context, setState) {
          final isSmallScreen = MediaQuery.of(context).size.width < 600;
          
          // Load explore limits on first build
          if (isLoadingLimits) {
            Future.microtask(() async {
              try {
                final apiClient = getIt<ApiClient>();
                final response = await apiClient.getBibleExploreLimits();
                final data = response.data as Map<String, dynamic>;
                if (context.mounted) {
                  setState(() {
                    exploresRemaining = data['remaining'] as int;
                    isLoadingLimits = false;
                  });
                }
              } catch (e) {
                if (context.mounted) {
                  setState(() {
                    isLoadingLimits = false;
                  });
                }
              }
            });
          }
          
          return Dialog(
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(20),
            ),
            insetPadding: isSmallScreen 
              ? const EdgeInsets.all(10.0)
              : const EdgeInsets.symmetric(horizontal: 16.0, vertical: 24.0),
            child: Container(
              width: double.infinity,
              padding: const EdgeInsets.all(28.0),
              child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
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
                          Icons.bolt,
                          color: Theme.of(context).colorScheme.primary,
                          size: 20,
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Text(
                          '${widget.reference}:$verseNumber',
                          style: Theme.of(context).textTheme.titleLarge?.copyWith(
                                fontWeight: FontWeight.bold,
                                color: Theme.of(context).colorScheme.primary,
                                fontSize: 18,
                              ) ?? const TextStyle(fontSize: 18, fontWeight: FontWeight.w700),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 20),
                  
                  // Verse text
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.all(20),
                    decoration: BoxDecoration(
                      color: Theme.of(context).colorScheme.primary.withOpacity(0.05),
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(
                        color: Theme.of(context).colorScheme.primary.withOpacity(0.2),
                        width: 1.5,
                      ),
                    ),
                    child: Text(
                      verseText.trim().replaceAll('\n', ' '),
                      style: Theme.of(context).textTheme.bodyLarge?.copyWith(
                        fontStyle: FontStyle.italic,
                        color: const Color(0xFF374151),
                        height: 1.7,
                        fontSize: 18,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                  const SizedBox(height: 20),

                  if (exploreData == null) ...[
                    // Show remaining explores count
                    if (!isLoadingLimits) ...[
                      Center(
                        child: Text(
                          exploresRemaining > 0 
                            ? 'You can explore $exploresRemaining more ${exploresRemaining == 1 ? "verse" : "verses"} today'
                            : 'You\'ve reached your daily limit of 100 explores',
                          style: Theme.of(context).textTheme.bodySmall?.copyWith(
                            color: exploresRemaining > 0 
                              ? const Color(0xFF6B7280)
                              : Theme.of(context).colorScheme.primary,
                            fontWeight: exploresRemaining > 0 ? FontWeight.normal : FontWeight.w600,
                          ),
                          textAlign: TextAlign.center,
                        ),
                      ),
                      const SizedBox(height: 16),
                    ],
                    
                    // Initial state - show explore button
                    Center(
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
                        onPressed: (isLoading || exploresRemaining <= 0)
                            ? null
                            : () async {
                          setState(() => isLoading = true);
                          try {
                            final apiClient = getIt<ApiClient>();
                            final response = await apiClient.getBibleBackground(
                              verseRef: '${widget.reference}:$verseNumber',
                              verseText: verseText,
                            );

                            final data = response.data as Map<String, dynamic>;
                            setState(() {
                              exploreData = data;
                              exploresRemaining = exploresRemaining - 1;
                              isLoading = false;
                            });
                          } catch (e) {
                            setState(() => isLoading = false);
                            if (context.mounted) {
                              final errorMessage = e.toString().contains('409') || e.toString().contains('Conflict')
                                ? 'You\'ve reached your daily limit of 100 explores. Come back tomorrow!'
                                : 'Error: ${e.toString()}';
                              ScaffoldMessenger.of(context).showSnackBar(
                                SnackBar(
                                  content: Text(errorMessage),
                                  backgroundColor: errorMessage.contains('limit') 
                                    ? Theme.of(context).colorScheme.primary 
                                    : null,
                                ),
                              );
                            }
                          }
                        },
                        style: ElevatedButton.styleFrom(
                          backgroundColor: Colors.transparent,
                          foregroundColor: Colors.white,
                          shadowColor: Colors.transparent,
                          padding: const EdgeInsets.symmetric(horizontal: 32, vertical: 20),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(16),
                          ),
                        ),
                        child: isLoading
                            ? const SizedBox(
                                width: 20,
                                height: 20,
                                child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                              )
                            : const Text(
                                'Jump Start',
                                style: TextStyle(
                                  fontSize: 17,
                                  fontWeight: FontWeight.w600,
                                  letterSpacing: 0.3,
                                ),
                              ),
                      ),
                    ),
                    ),
                  ] else ...[
                    // Show explore content
                    _buildBackgroundOrExploreContent(context, exploreData!),
                  ],

                  const SizedBox(height: 24),
                  
                  // Close button
                  Row(
                    mainAxisAlignment: MainAxisAlignment.end,
                    children: [
                      TextButton(
                        onPressed: isLoading ? null : () => Navigator.pop(context),
                        style: TextButton.styleFrom(
                          padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
                        ),
                        child: const Text('Close'),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
          );
        },
      ),
    );
  }

  Widget _buildBackgroundOrExploreContent(BuildContext context, Map<String, dynamic> data) {
    final isSmallScreen = MediaQuery.of(context).size.width < 600;
    final isBackground = data['textualContext'] != null;
    
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        // Background mode
        if (isBackground) ...[
          _buildExploreSection(
            context,
            'Textual Context',
            Icons.article_outlined,
            Container(
              width: double.infinity,
              padding: EdgeInsets.all(isSmallScreen ? 16 : 20),
              decoration: BoxDecoration(
                color: const Color(0xFFF8FAF9),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(
                  color: Theme.of(context).colorScheme.primary.withOpacity(0.2),
                ),
              ),
              child: Text(
                data['textualContext'] as String,
                style: Theme.of(context).textTheme.bodyLarge?.copyWith(
                      color: const Color(0xFF374151),
                      height: 1.7,
                      fontSize: 17,
                    ) ?? const TextStyle(fontSize: 17),
              ),
            ),
          ),
          _buildExploreSection(
            context,
            'Historical Context',
            Icons.public,
            Container(
              width: double.infinity,
              padding: EdgeInsets.all(isSmallScreen ? 16 : 20),
              decoration: BoxDecoration(
                color: const Color(0xFFF8FAF9),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(
                  color: Theme.of(context).colorScheme.primary.withOpacity(0.2),
                ),
              ),
              child: Text(
                data['historicalContext'] as String,
                style: Theme.of(context).textTheme.bodyLarge?.copyWith(
                      color: const Color(0xFF374151),
                      height: 1.7,
                      fontSize: 17,
                    ) ?? const TextStyle(fontSize: 17),
              ),
            ),
          ),
          // Debated Points (optional, but show section consistently)
          _buildExploreSection(
            context,
            'Debated Points',
            Icons.balance_outlined,
            Builder(
              builder: (context) {
                final hasDebates = data['debatedPoints'] != null &&
                    (data['debatedPoints'] as List).isNotEmpty;
                if (!hasDebates) {
                  return Container(
                    width: double.infinity,
                    padding: EdgeInsets.all(isSmallScreen ? 14 : 16),
                    decoration: BoxDecoration(
                      color: const Color(0xFFF9FAFB),
                      borderRadius: BorderRadius.circular(10),
                      border: Border.all(color: const Color(0xFFE5E7EB)),
                    ),
                    child: Text(
                      'No commonly noted debated points for this verse.',
                      style: Theme.of(context).textTheme.bodyLarge?.copyWith(
                            color: const Color(0xFF6B7280),
                            height: 1.6,
                            fontSize: 16,
                          ) ?? const TextStyle(fontSize: 16),
                    ),
                  );
                }
                return Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    for (final item in (data['debatedPoints'] as List)) ...[
                      Container(
                        margin: const EdgeInsets.only(bottom: 10),
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: const Color(0xFFF8FAF9),
                          borderRadius: BorderRadius.circular(10),
                          border: Border.all(color: const Color(0xFFE5E7EB)),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              (item as Map<String, dynamic>)['topic']?.toString() ?? '',
                              style: Theme.of(context).textTheme.labelLarge?.copyWith(
                                fontWeight: FontWeight.w800,
                                color: const Color(0xFF111827),
                              ),
                            ),
                            const SizedBox(height: 6),
                            Text(
                              (item as Map<String, dynamic>)['summary']?.toString() ?? '',
                              style: Theme.of(context).textTheme.bodySmall?.copyWith(
                                    color: const Color(0xFF374151),
                                    height: 1.5,
                                  ) ?? const TextStyle(fontSize: 12),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ],
                );
              },
            ),
          ),
          if (data['crossReferences'] != null && (data['crossReferences'] as List).isNotEmpty)
            _buildExploreSection(
              context,
              'Cross References',
              Icons.link,
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  for (final refStr in (data['crossReferences'] as List))
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                      decoration: BoxDecoration(
                        color: Theme.of(context).colorScheme.primary.withOpacity(0.08),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: Text(
                        refStr.toString(),
                        style: Theme.of(context).textTheme.labelSmall?.copyWith(
                          color: Theme.of(context).colorScheme.primary,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                ],
              ),
            ),
          if (data['studyQuestions'] != null && (data['studyQuestions'] as List).isNotEmpty)
            _buildExploreSection(
              context,
              'Study Questions',
              Icons.help_outline,
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  for (final topic in (data['studyQuestions'] as List))
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                      decoration: BoxDecoration(
                        color: const Color(0xFFF3F4F6),
                        borderRadius: BorderRadius.circular(8),
                        border: Border.all(color: const Color(0xFFE5E7EB)),
                      ),
                       child: Text(
                         topic.toString(),
                         style: Theme.of(context).textTheme.bodyLarge?.copyWith(
                               color: const Color(0xFF374151),
                               fontWeight: FontWeight.w700,
                               fontSize: 16,
                             ) ?? const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
                       ),
                    ),
                ],
              ),
            ),
        ],
        // Legacy Explore fallback
        if (!isBackground) ...[
        // Translations (legacy Explore)
        if (data['translations'] != null) ...[
          // User's current translation
          if (data['translations']['current'] != null) ...[
            _buildExploreSection(
              context,
              'Your Translation',
              Icons.bookmark,
              _buildTranslation(
                context,
                data['translations']['current']['version'],
                data['translations']['current']['text'],
                isCurrentVersion: true,
              ),
            ),
          ],
          
          // Other translations
          if (data['translations']['others'] != null && 
              (data['translations']['others'] as List).isNotEmpty) ...[
            _buildExploreSection(
              context,
              'Other Translations',
              Icons.translate,
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  for (var i = 0; i < (data['translations']['others'] as List).length; i++) ...[
                    if (i > 0) const SizedBox(height: 12),
                    _buildTranslation(
                      context,
                      data['translations']['others'][i]['version'],
                      data['translations']['others'][i]['text'],
                    ),
                  ],
                ],
              ),
            ),
          ],
        ],
        ],

        // Main Explanation
        if (data['explanation'] != null) ...[
          const SizedBox(height: 20),
          Row(
            children: [
              Icon(
                Icons.menu_book,
                size: 18,
                color: Theme.of(context).colorScheme.primary,
              ),
              const SizedBox(width: 8),
              Text(
                'Understanding This Verse',
                style: Theme.of(context).textTheme.titleSmall?.copyWith(
                  fontWeight: FontWeight.bold,
                  color: Theme.of(context).colorScheme.primary,
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Container(
            width: double.infinity,
            padding: EdgeInsets.all(isSmallScreen ? 16 : 24),
            decoration: BoxDecoration(
              color: const Color(0xFFF8FAF9),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(
                color: Theme.of(context).colorScheme.primary.withOpacity(0.2),
              ),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: _buildParagraphs(context, data['explanation'] as String),
            ),
          ),
        ],

        // Disclaimer
        const SizedBox(height: 20),
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: const Color(0xFFF3F4F6),
            borderRadius: BorderRadius.circular(8),
          ),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Icon(
                Icons.info_outline,
                size: 16,
                color: Theme.of(context).colorScheme.primary.withOpacity(0.7),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  'Jump Start is a helpful tool to begin your study. It should never replace personal study, prayer, or guidance from your church. Please double-check for accuracy.',
                  style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                        color: const Color(0xFF6B7280),
                        height: 1.5,
                        fontSize: 14,
                      ) ?? const TextStyle(fontSize: 14, color: Color(0xFF6B7280)),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  List<Widget> _buildParagraphs(BuildContext context, String text) {
    // Handle both actual newlines and escaped newlines from API
    final normalized = text.replaceAll('\\n\\n', '\n\n');
    final paragraphs = normalized.split('\n\n').where((p) => p.trim().isNotEmpty).toList();
    final widgets = <Widget>[];
    
    for (int i = 0; i < paragraphs.length; i++) {
      widgets.add(
        Text(
          paragraphs[i].trim(),
          style: Theme.of(context).textTheme.bodyLarge?.copyWith(
            color: const Color(0xFF374151),
            height: 1.7,
            fontSize: 16,
          ),
        ),
      );
      
      // Add spacing between paragraphs, but not after the last one
      if (i < paragraphs.length - 1) {
        widgets.add(const SizedBox(height: 20));
      }
    }
    
    return widgets;
  }

  Widget _buildExploreSection(BuildContext context, String title, IconData icon, Widget content) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const SizedBox(height: 20),
        Row(
          children: [
            Icon(
              icon,
              size: 18,
              color: Theme.of(context).colorScheme.primary,
            ),
            const SizedBox(width: 8),
            Text(
              title,
              style: Theme.of(context).textTheme.titleMedium?.copyWith(
                    fontWeight: FontWeight.bold,
                    color: Theme.of(context).colorScheme.primary,
                    fontSize: 16,
                  ) ?? const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
            ),
          ],
        ),
        const SizedBox(height: 12),
        content,
      ],
    );
  }

  Widget _buildTranslation(
    BuildContext context, 
    String version, 
    String? text, 
    {bool isCurrentVersion = false}
  ) {
    if (text == null) return const SizedBox.shrink();
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: isCurrentVersion 
          ? Theme.of(context).colorScheme.primary.withOpacity(0.05)
          : Colors.white,
        borderRadius: BorderRadius.circular(8),
        border: Border.all(
          color: isCurrentVersion
            ? Theme.of(context).colorScheme.primary.withOpacity(0.3)
            : const Color(0xFFE5E7EB),
          width: isCurrentVersion ? 2 : 1,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            version,
            style: Theme.of(context).textTheme.labelSmall?.copyWith(
              fontWeight: FontWeight.bold,
              color: Theme.of(context).colorScheme.primary,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            text,
            style: Theme.of(context).textTheme.bodySmall?.copyWith(
              color: const Color(0xFF6B7280),
              height: 1.5,
            ),
          ),
        ],
      ),
    );
  }

  void _showNoteDialog(String verseNumber, String verseText) async {
    final noteController = TextEditingController();

    // Try to load existing note
    try {
      final notes = await ref.read(verseNotesServiceProvider).getNotes(chapterId: widget.chapterId);
      final existingNote = notes.where((note) =>
        note.verseRef == '${widget.reference}:$verseNumber'
      ).firstOrNull;

      if (existingNote != null) {
        noteController.text = existingNote.note;
      }
    } catch (e) {
      print('Error loading existing note: $e');
    }

    showDialog(
      context: context,
      builder: (context) => Dialog(
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(20),
        ),
        child: Container(
          padding: const EdgeInsets.all(28.0),
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                // Premium header
                Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.all(8),
                      decoration: BoxDecoration(
                        color: Theme.of(context).colorScheme.primary.withOpacity(0.1),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: Icon(
                        Icons.note_add,
                        color: Theme.of(context).colorScheme.primary,
                        size: 20,
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Text(
                        '${widget.reference}:$verseNumber',
                        style: Theme.of(context).textTheme.titleMedium?.copyWith(
                          fontWeight: FontWeight.bold,
                          color: Theme.of(context).colorScheme.primary,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 20),
                // Verse text
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    color: const Color(0xFFF9FAFB),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Text(
                    verseText.trim(),
                    style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                      fontStyle: FontStyle.italic,
                      color: const Color(0xFF6B7280),
                      height: 1.5,
                    ),
                  ),
                ),
                const SizedBox(height: 20),
                // Note input
                TextField(
                  controller: noteController,
                  decoration: InputDecoration(
                    hintText: 'Write your note here...',
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(12),
                      borderSide: const BorderSide(color: Color(0xFFE5E7EB)),
                    ),
                    enabledBorder: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(12),
                      borderSide: const BorderSide(color: Color(0xFFE5E7EB)),
                    ),
                    focusedBorder: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(12),
                      borderSide: BorderSide(
                        color: Theme.of(context).colorScheme.primary,
                        width: 2,
                      ),
                    ),
                    filled: true,
                    fillColor: Colors.white,
                    contentPadding: const EdgeInsets.all(16),
                  ),
                  maxLines: 5,
                  autofocus: true,
                ),
                const SizedBox(height: 24),
                // Action buttons
                Row(
                  mainAxisAlignment: MainAxisAlignment.end,
                  children: [
                    TextButton(
                      onPressed: () => Navigator.pop(context),
                      style: TextButton.styleFrom(
                        padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
                      ),
                      child: const Text('Cancel'),
                    ),
                    const SizedBox(width: 12),
                    ElevatedButton(
                      onPressed: () async {
                        final noteText = noteController.text.trim();
                        if (noteText.isEmpty) {
                          Navigator.pop(context);
                          return;
                        }

                        try {
                          // Save note to backend
                          final service = ref.read(verseNotesServiceProvider);
                          await service.createOrUpdateNote(
                            verseRef: '${widget.reference}:$verseNumber',
                            verseText: verseText.trim(),
                            note: noteText,
                          );

                          if (context.mounted) {
                            Navigator.pop(context);
                            ScaffoldMessenger.of(context).showSnackBar(
                              const SnackBar(content: Text('Note saved successfully!')),
                            );
                            // Refresh notes for this chapter
                            ref.invalidate(chapterNotesProvider(widget.chapterId));
                            // Reload notes to update highlighting
                            _loadNotes();
                          }
                        } catch (e) {
                          if (context.mounted) {
                            Navigator.pop(context);
                            ScaffoldMessenger.of(context).showSnackBar(
                              SnackBar(content: Text('Error saving note: $e')),
                            );
                          }
                        }
                      },
                      style: ElevatedButton.styleFrom(
                        padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 12),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(10),
                        ),
                      ),
                      child: const Text('Save'),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  List<InlineSpan> _parseContent(String content, BuildContext context) {
    final spans = <InlineSpan>[];

    print('=== PARSING CONTENT ===');
    print('Content length: ${content.length}');
    print('First 200 chars: ${content.substring(0, content.length > 200 ? 200 : content.length)}');

    // Parse scripture.api.bible's clean HTML structure
    // They use simple class-based paragraphs
    content = content
        // Headings: <p class="s1"> → main title, <p class="s2"> → subtitle
        .replaceAllMapped(RegExp(r'<p class="s1">(.*?)</p>', dotAll: true), (m) => '##MAINTITLE##${m.group(1)}##/MAINTITLE##')
        .replaceAllMapped(RegExp(r'<p class="s2">(.*?)</p>', dotAll: true), (m) => '##SUBTITLE##${m.group(1)}##/SUBTITLE##')
        // Cross-references: <p class="r">
        .replaceAllMapped(RegExp(r'<p class="r">(.*?)</p>', dotAll: true), (m) => '##XREF##${m.group(1)}##/XREF##')
        // Poetry: <p class="q1"> and <p class="q2">
        .replaceAllMapped(RegExp(r'<p class="q1">(.*?)</p>', dotAll: true), (m) => '##POETRY1##${m.group(1)}##/POETRY1##')
        .replaceAllMapped(RegExp(r'<p class="q2">(.*?)</p>', dotAll: true), (m) => '##POETRY2##${m.group(1)}##/POETRY2##')
        // Blank lines: <p class="b">
        .replaceAll(RegExp(r'<p class="b"></p>'), '##BLANK##')
        // Regular paragraphs: <p class="m"> or plain <p>
        .replaceAll(RegExp(r'<p class="[^"]*">'), '\n')
        .replaceAll('<p>', '\n')
        .replaceAll('</p>', '');

    final combinedRegex = RegExp(
      r'##(MAINTITLE|SUBTITLE|XREF|POETRY1|POETRY2|BLANK)##(.*?)##/\1##|##BLANK##',
      dotAll: true,
    );

    // Debug: Check for title markers
    final matches = combinedRegex.allMatches(content);
    for (final match in matches) {
      print('Found marker: ${match.group(1)} - "${match.group(2)}"');
    }

    // Clear verse texts map before parsing
    _verseTextsBySid.clear();

    // Split by special markers first
    int lastIndex = 0;
    for (final match in combinedRegex.allMatches(content)) {
      // Parse text before marker (may contain verses)
      if (match.start > lastIndex) {
        final betweenText = content.substring(lastIndex, match.start)
            .replaceAll(RegExp(r'<div[^>]*>'), '')
            .replaceAll('</div>', '');
        spans.addAll(_parseVerses(betweenText, context));
      }

      // Check if this is a BLANK marker (no groups)
      if (match.group(0) == '##BLANK##') {
        spans.add(const TextSpan(text: '\n'));
        lastIndex = match.end;
        continue;
      }

      final type = match.group(1) ?? '';
      final text = match.group(2) ?? '';

      // Style based on type
      if (type == 'MAINTITLE') {
        // Main section heading
        spans.add(TextSpan(
          text: '\n$text',
          style: TextStyle(
            fontSize: _fontSize + 4,
            fontWeight: FontWeight.bold,
            color: Theme.of(context).colorScheme.primary,
            height: 1.3,
          ),
        ));
      } else if (type == 'SUBTITLE') {
        // Subheading
        spans.add(TextSpan(
          text: '\n$text',
          style: TextStyle(
            fontSize: _fontSize + 2,
            fontWeight: FontWeight.w600,
            color: Theme.of(context).colorScheme.primary.withOpacity(0.8),
            height: 1.25,
          ),
        ));
      } else if (type == 'XREF') {
        // Cross references
        spans.add(TextSpan(
          text: '\n$text\n',
          style: TextStyle(
            fontSize: _fontSize - 3,
            fontStyle: FontStyle.italic,
            color: Colors.grey[600],
            height: 1.4,
          ),
        ));
      } else if (type == 'POETRY1') {
        // Poetry line (normal indent)
        final lineSpans = _parseVerses(text, context);
        spans.addAll(lineSpans);
        spans.add(const TextSpan(text: '\n'));
      } else if (type == 'POETRY2') {
        // Poetry line (indented)
        spans.add(const TextSpan(text: '  '));  // Indent
        final lineSpans = _parseVerses(text, context);
        spans.addAll(lineSpans);
        spans.add(const TextSpan(text: '\n'));
      }

      lastIndex = match.end;
    }

    // Parse remaining text (may contain verses)
    if (lastIndex < content.length) {
      final remainingText = content.substring(lastIndex)
          .replaceAll(RegExp(r'<div[^>]*>'), '')
          .replaceAll('</div>', '');
      spans.addAll(_parseVerses(remainingText, context));
    }

    return spans;
  }

  List<InlineSpan> _parseVerses(String text, BuildContext context) {
    final spans = <InlineSpan>[];
    String? currentVerseNumber;
    String? currentSuperscriptNumber;
    final currentVerseText = StringBuffer();
    final prefixBuffer = StringBuffer(); // Text before first verse

    for (int i = 0; i < text.length; i++) {
      final char = text[i];

      // Check if this is a superscript digit (verse number)
      if (_isSuperscriptDigit(char)) {
        // If we have a previous verse, add it as a complete clickable span
        if (currentVerseNumber != null && currentVerseText.isNotEmpty) {
          final verseText = currentVerseText.toString();
          _verseTextsBySid[currentVerseNumber] = verseText.trim();

          // Add the complete verse (number + text) as one clickable span
          final verseNum = currentVerseNumber;
          final hasNote = _versesWithNotes.contains(verseNum);

          // Add verse number with special styling
          spans.add(TextSpan(
            text: currentSuperscriptNumber!,
            style: TextStyle(
              color: Theme.of(context).colorScheme.primary,
              fontWeight: FontWeight.bold,
              fontSize: _fontSize * 0.9,
              backgroundColor: hasNote ? Theme.of(context).colorScheme.primary.withOpacity(0.2) : null,
            ),
            recognizer: TapGestureRecognizer()
              ..onTap = () {
                print('Verse $verseNum tapped!');
                _showVerseActions(verseNum, verseText.trim());
              },
          ));

          // Add verse text with same tap handler - preserve formatting!
          spans.add(TextSpan(
            text: verseText,
            style: TextStyle(
              color: Colors.black,
              fontSize: _fontSize,
              backgroundColor: hasNote ? Theme.of(context).colorScheme.primary.withOpacity(0.2) : null,
            ),
            recognizer: TapGestureRecognizer()
              ..onTap = () {
                print('Verse $verseNum tapped!');
                _showVerseActions(verseNum, verseText.trim());
              },
          ));

          currentVerseText.clear();
        } else if (prefixBuffer.isNotEmpty) {
          // Add any text that appeared before the first verse
          spans.add(TextSpan(text: prefixBuffer.toString()));
          prefixBuffer.clear();
        }

        // Collect the full verse number (might be multiple digits like ¹²³)
        final verseNumberBuffer = StringBuffer();
        int j = i;
        while (j < text.length && _isSuperscriptDigit(text[j])) {
          verseNumberBuffer.write(text[j]);
          j++;
        }

        currentSuperscriptNumber = verseNumberBuffer.toString();
        currentVerseNumber = _superscriptToNormal(currentSuperscriptNumber);

        i = j - 1; // Skip the digits we just processed
      } else {
        // Accumulate text for current verse or prefix
        if (currentVerseNumber != null) {
          currentVerseText.write(char);
        } else {
          prefixBuffer.write(char);
        }
      }
    }

    // Add the last verse if we have one
    if (currentVerseNumber != null && currentVerseText.isNotEmpty) {
      final verseText = currentVerseText.toString();
      _verseTextsBySid[currentVerseNumber] = verseText.trim();

      final verseNum = currentVerseNumber;
      final hasNote = _versesWithNotes.contains(verseNum);

      // Add verse number with special styling
      spans.add(TextSpan(
        text: currentSuperscriptNumber!,
        style: TextStyle(
          color: Theme.of(context).colorScheme.primary,
          fontWeight: FontWeight.bold,
          fontSize: _fontSize * 0.9,
          backgroundColor: hasNote ? Theme.of(context).colorScheme.primary.withOpacity(0.2) : null,
        ),
        recognizer: TapGestureRecognizer()
          ..onTap = () {
            print('Verse $verseNum tapped!');
            _showVerseActions(verseNum, verseText.trim());
          },
      ));

      // Add verse text with same tap handler - preserve formatting!
      spans.add(TextSpan(
        text: verseText,
        style: TextStyle(
          color: Colors.black,
          fontSize: _fontSize,
          backgroundColor: hasNote ? Theme.of(context).colorScheme.primary.withOpacity(0.2) : null,
        ),
        recognizer: TapGestureRecognizer()
          ..onTap = () {
            print('Verse $verseNum tapped!');
            _showVerseActions(verseNum, verseText.trim());
          },
      ));
    }

    return spans;
  }

  void _showFontSizeDialog() {
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Text Size'),
        content: StatefulBuilder(
          builder: (context, setState) {
            return Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Text('A'),
                    Expanded(
                      child: Slider(
                        value: _fontSize,
                        min: 14.0,
                        max: 28.0,
                        divisions: 7,
                        label: _fontSize.round().toString(),
                        onChanged: (value) {
                          setState(() {
                            _fontSize = value;
                          });
                          this.setState(() {
                            _fontSize = value;
                          });
                        },
                      ),
                    ),
                    const Text(
                      'A',
                      style: TextStyle(fontSize: 20, fontWeight: FontWeight.bold),
                    ),
                  ],
                ),
                const SizedBox(height: 16),
                Text(
                  'Sample text',
                  style: TextStyle(fontSize: _fontSize),
                ),
              ],
            );
          },
        ),
        actions: [
          TextButton(
            onPressed: () async {
              try {
                final prefs = getIt<PreferencesService>();
                await prefs.setBibleFontSize(_fontSize);
              } catch (e) {
                print('Failed to save local bible font size: $e');
              }
              if (mounted) Navigator.pop(context);
            },
            child: const Text('Done'),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final contentAsync = ref.watch(chapterContentProvider(widget.chapterId));
    final chaptersAsync = ref.watch(bookChaptersProvider(bookId));

    final cleanReference = widget.reference.replaceAll('\n', ' ').trim();

    return Scaffold(
      body: SafeArea(
        child: Column(
          children: [
            // Premium header matching Reflect's "Your Journey" style
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 16),
              decoration: BoxDecoration(
                color: Colors.white,
                border: Border(
                  bottom: BorderSide(
                    color: const Color(0xFFE5E7EB),
                    width: 1,
                  ),
                ),
              ),
              child: Row(
                children: [
                  // Back button in circular green container
                  Container(
                    decoration: BoxDecoration(
                      color: Theme.of(context).colorScheme.primary.withOpacity(0.1),
                      shape: BoxShape.circle,
                    ),
                    child: IconButton(
                      icon: Icon(
                        Icons.arrow_back,
                        color: Theme.of(context).colorScheme.primary,
                      ),
                      onPressed: () => context.pop(),
                    ),
                  ),
                  const SizedBox(width: 16),
                  // Title and subtitle
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          cleanReference,
                          style: Theme.of(context).textTheme.titleLarge?.copyWith(
                            fontWeight: FontWeight.bold,
                            color: Theme.of(context).colorScheme.primary,
                            letterSpacing: -0.5,
                          ),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          'Tap any verse to interact',
                          style: Theme.of(context).textTheme.bodySmall?.copyWith(
                            color: const Color(0xFF6B7280),
                          ),
                        ),
                      ],
                    ),
                  ),
                  // Font size button
                  Container(
                    decoration: BoxDecoration(
                      color: Theme.of(context).colorScheme.primary.withOpacity(0.1),
                      shape: BoxShape.circle,
                    ),
                    child: IconButton(
                      icon: Icon(
                        Icons.text_fields,
                        color: Theme.of(context).colorScheme.primary,
                      ),
                      onPressed: _showFontSizeDialog,
                    ),
                  ),
                ],
              ),
            ),
            // Content
            Expanded(
              child: contentAsync.when(
                data: (content) {
                  final processedHtml = _wrapVersesAsAnchors(content.content);
                  final theme = Theme.of(context);
                  final themedHtml = _applyHeadingStyles(processedHtml, theme);
                  final verseTextColor = theme.textTheme.bodyMedium?.color ?? const Color(0xFF374151);
                  final verseHighlightColor = theme.colorScheme.primary.withOpacity(0.15);

                  return SingleChildScrollView(
                    padding: EdgeInsets.zero,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Container(
                          width: double.infinity,
                          padding: const EdgeInsets.all(24),
                          decoration: const BoxDecoration(
                            color: Color(0xFFF8FAF9),
                          ),
                          child: Html(
                            data: themedHtml,
                            style: {
                              "a.verse": Style(
                                textDecoration: TextDecoration.none,
                                color: verseTextColor,
                                margin: Margins.zero,
                                padding: HtmlPaddings.zero,
                              ),
                              "a.verse.has-note": Style(
                                backgroundColor: verseHighlightColor,
                                padding: HtmlPaddings.symmetric(horizontal: 4, vertical: 2),
                              ),
                              "body": Style(
                                margin: Margins.zero,
                                padding: HtmlPaddings.zero,
                                fontSize: FontSize(_fontSize),
                                lineHeight: LineHeight.number(1.7),
                                color: verseTextColor,
                              ),
                              "h1": Style(
                                fontSize: FontSize(_fontSize + 8),
                                fontWeight: FontWeight.w700,
                                color: Theme.of(context).colorScheme.primary,
                                margin: Margins.only(top: 24, bottom: 12),
                                letterSpacing: -0.5,
                              ),
                              "h2": Style(
                                fontSize: FontSize(_fontSize + 6),
                                fontWeight: FontWeight.w700,
                                color: Theme.of(context).colorScheme.primary,
                                margin: Margins.only(top: 20, bottom: 10),
                                letterSpacing: -0.5,
                              ),
                              "h3": Style(
                                fontSize: FontSize(_fontSize + 4),
                                fontWeight: FontWeight.w600,
                                color: Theme.of(context).colorScheme.primary.withOpacity(0.9),
                                margin: Margins.only(top: 18, bottom: 8),
                                letterSpacing: -0.3,
                              ),
                              // Main headings - bold, primary color
                              "p.s1": Style(
                                fontSize: FontSize(_fontSize + 6),
                                fontWeight: FontWeight.w700,
                                color: Theme.of(context).colorScheme.primary,
                                margin: Margins.only(top: 20, bottom: 10),
                                letterSpacing: -0.5,
                              ),
                              ".s1": Style(
                                fontSize: FontSize(_fontSize + 6),
                                fontWeight: FontWeight.w700,
                                color: Theme.of(context).colorScheme.primary,
                                margin: Margins.only(top: 20, bottom: 10),
                                letterSpacing: -0.5,
                              ),
                              // Subheadings - medium weight, primary
                              "p.s2": Style(
                                fontSize: FontSize(_fontSize + 3),
                                fontWeight: FontWeight.w600,
                                color: Theme.of(context).colorScheme.primary.withOpacity(0.85),
                                margin: Margins.only(top: 16, bottom: 8),
                                letterSpacing: -0.3,
                              ),
                              ".s2": Style(
                                fontSize: FontSize(_fontSize + 3),
                                fontWeight: FontWeight.w600,
                                color: Theme.of(context).colorScheme.primary.withOpacity(0.85),
                                margin: Margins.only(top: 16, bottom: 8),
                                letterSpacing: -0.3,
                              ),
                              // Cross-references - small, italic, gray
                              "p.r": Style(
                                fontSize: FontSize(_fontSize - 2),
                                fontStyle: FontStyle.italic,
                                color: const Color(0xFF9CA3AF),
                                margin: Margins.only(top: 2, bottom: 10),
                              ),
                              ".r": Style(
                                fontSize: FontSize(_fontSize - 2),
                                fontStyle: FontStyle.italic,
                                color: const Color(0xFF9CA3AF),
                                margin: Margins.only(top: 2, bottom: 10),
                              ),
                              // Poetry lines
                              "p.q1": Style(
                                margin: Margins.only(left: 0, bottom: 4),
                                fontSize: FontSize(_fontSize),
                                color: const Color(0xFF4B5563),
                                lineHeight: LineHeight.number(1.8),
                              ),
                              "p.q2": Style(
                                margin: Margins.only(left: 24, bottom: 4),
                                fontSize: FontSize(_fontSize),
                                color: const Color(0xFF4B5563),
                                lineHeight: LineHeight.number(1.8),
                              ),
                              // Psalm titles - italic, medium gray
                              "p.d": Style(
                                fontStyle: FontStyle.italic,
                                color: const Color(0xFF6B7280),
                                fontSize: FontSize(_fontSize - 1),
                                margin: Margins.only(bottom: 8),
                              ),
                              // Regular paragraphs
                              "p.m": Style(
                                margin: Margins.only(bottom: 12),
                                fontSize: FontSize(_fontSize),
                                color: const Color(0xFF374151),
                                lineHeight: LineHeight.number(1.7),
                              ),
                              // Blank lines
                              "p.b": Style(
                                margin: Margins.only(top: 12, bottom: 12),
                              ),
                            },
                            onLinkTap: (url, attributes, element) {
                              if (url == null || !url.startsWith('verse:')) {
                                return;
                              }

                              final sid = url.substring('verse:'.length);
                              final verseNumber = attributes['data-verse'] ?? sid.split('.').last;
                              final verseText = _verseTextsBySid[sid] ?? '';

                              _showVerseActions(verseNumber, verseText);
                            },
                          ),
                        ),
                        const SizedBox(height: 40),
                        chaptersAsync.when(
                          data: (chapters) {
                            final currentIndex = chapters.indexWhere((ch) => ch.id == widget.chapterId);
                            final hasPrevious = currentIndex > 0;
                            final hasNext = currentIndex < chapters.length - 1;

                            return Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                if (hasPrevious)
                                  IconButton(
                                    onPressed: () {
                                      final prevChapter = chapters[currentIndex - 1];
                                      context.go(
                                        '/main/bible/chapter/${prevChapter.id}',
                                        extra: prevChapter.reference,
                                      );
                                    },
                                    icon: const Icon(Icons.chevron_left),
                                    iconSize: 32,
                                    color: Theme.of(context).colorScheme.primary,
                                    style: IconButton.styleFrom(
                                      backgroundColor: Theme.of(context).colorScheme.primary.withOpacity(0.1),
                                      shape: const CircleBorder(),
                                    ),
                                  )
                                else
                                  const SizedBox(width: 48),
                                if (hasNext)
                                  IconButton(
                                    onPressed: () {
                                      final nextChapter = chapters[currentIndex + 1];
                                      context.go(
                                        '/main/bible/chapter/${nextChapter.id}',
                                        extra: nextChapter.reference,
                                      );
                                    },
                                    icon: const Icon(Icons.chevron_right),
                                    iconSize: 32,
                                    color: Theme.of(context).colorScheme.primary,
                                    style: IconButton.styleFrom(
                                      backgroundColor: Theme.of(context).colorScheme.primary.withOpacity(0.1),
                                      shape: const CircleBorder(),
                                    ),
                                  )
                                else
                                  const SizedBox(width: 48),
                              ],
                            );
                          },
                          loading: () => const SizedBox.shrink(),
                          error: (_, __) => const SizedBox.shrink(),
                        ),
                        const SizedBox(height: 20),
                      ],
                    ),
                  );
                },
                loading: () => const Center(child: CircularProgressIndicator()),
        error: (error, stack) => Center(
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              const Icon(Icons.error_outline, size: 48, color: Colors.red),
              const SizedBox(height: 16),
              Text('Error loading chapter: $error'),
              const SizedBox(height: 16),
              ElevatedButton(
                onPressed: () => ref.invalidate(chapterContentProvider(widget.chapterId)),
                child: const Text('Retry'),
              ),
            ],
          ),
        ),
              ),
            ),
          ],
        ),
      ),
      bottomNavigationBar: BottomNavigation(
        currentIndex: 3, // Bible tab (index 3)
        onTap: (index) {
          context.go('/main?tab=$index');
        },
      ),
    );
  }
}
