import 'package:flutter/gestures.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../providers/bible_provider.dart';
import '../../providers/verse_notes_provider.dart';
import '../../../../core/di/injection.dart';
import '../../../../core/network/api_client.dart';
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
  String? _selectedVerse;
  String? _selectedVerseText;
  final Map<String, String> _verseTexts = {}; // Store verse number -> text mapping
  Set<String> _versesWithNotes = {}; // Track which verses have notes

  String get bookId => widget.chapterId.split('.')[0];

  @override
  void initState() {
    super.initState();
    _loadNotes();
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
    setState(() {
      _selectedVerse = verseNumber;
      _selectedVerseText = verseText;
    });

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
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (context) => DraggableScrollableSheet(
        initialChildSize: 0.4,
        minChildSize: 0.2,
        maxChildSize: 0.9,
        expand: false,
        builder: (context, scrollController) => SingleChildScrollView(
          controller: scrollController,
          child: Container(
            padding: const EdgeInsets.symmetric(vertical: 24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
          children: [
            if (existingNoteText != null) ...[
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 24),
                child: Text(
                  '${widget.reference}:$verseNumber',
                  style: Theme.of(context).textTheme.titleSmall?.copyWith(
                    fontWeight: FontWeight.bold,
                    color: Theme.of(context).colorScheme.primary,
                  ),
                ),
              ),
              const SizedBox(height: 12),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 24),
                child: Container(
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    color: Colors.grey[100],
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Text(
                    existingNoteText,
                    style: Theme.of(context).textTheme.bodyMedium,
                  ),
                ),
              ),
            ] else ...[
              Padding(
                padding: const EdgeInsets.all(24),
                child: Text(
                  verseText.trim().replaceAll('\n', ' '),
                  style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                    color: Colors.grey[700],
                    fontStyle: FontStyle.italic,
                  ),
                  maxLines: 3,
                  overflow: TextOverflow.ellipsis,
                ),
              ),
            ],
            const Divider(height: 16),
            ListTile(
              leading: Icon(
                hasNote ? Icons.edit_note : Icons.note_add,
                color: Theme.of(context).colorScheme.primary,
              ),
              title: Text(hasNote ? 'Edit Note' : 'Add Note'),
              onTap: () {
                Navigator.pop(context);
                _showNoteDialog(verseNumber, verseText);
              },
            ),
            ListTile(
              leading: Icon(Icons.question_answer, color: Theme.of(context).colorScheme.primary),
              title: const Text('Ask a Question'),
              subtitle: const Text('Get help understanding this verse'),
              onTap: () {
                Navigator.pop(context);
                _showCompanionDialog(verseNumber, verseText);
              },
            ),
            ListTile(
              leading: Icon(Icons.share, color: Theme.of(context).colorScheme.primary),
              title: const Text('Share'),
              subtitle: const Text('Coming soon'),
              enabled: false,
            ),
          ],
            ),
          ),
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
        builder: (context, setState) => AlertDialog(
          title: Text('Ask about ${widget.reference}:$verseNumber'),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: Colors.grey[100],
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: Text(
                    verseText.trim().replaceAll('\n', ' '),
                    style: Theme.of(context).textTheme.bodySmall?.copyWith(
                      fontStyle: FontStyle.italic,
                    ),
                  ),
                ),
                const SizedBox(height: 16),
                if (aiAnswer == null) ...[
                  TextField(
                    controller: questionController,
                    decoration: const InputDecoration(
                      hintText: 'What does this verse mean?',
                      border: OutlineInputBorder(),
                    ),
                    maxLines: 3,
                    maxLength: 500,
                    enabled: !isLoading,
                    onChanged: (_) => setState(() {}), // Enable button when text changes
                  ),
                ] else ...[
                  Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: isRejected ? Colors.orange[50] : Colors.green[50],
                      borderRadius: BorderRadius.circular(8),
                      border: Border.all(
                        color: isRejected ? Colors.orange[200]! : Colors.green[300]!,
                      ),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        if (isRejected)
                          Padding(
                            padding: const EdgeInsets.only(bottom: 8),
                            child: Row(
                              children: [
                                Icon(Icons.info_outline, size: 20, color: Colors.orange[700]),
                                const SizedBox(width: 8),
                                Text(
                                  'Unable to answer',
                                  style: TextStyle(
                                    fontWeight: FontWeight.bold,
                                    color: Colors.orange[900],
                                  ),
                                ),
                              ],
                            ),
                          ),
                        Text(
                          aiAnswer!,
                          style: Theme.of(context).textTheme.bodyMedium,
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 16),
                  TextButton.icon(
                    icon: const Icon(Icons.refresh),
                    label: const Text('Ask Another Question'),
                    onPressed: () {
                      setState(() {
                        aiAnswer = null;
                        isRejected = false;
                        questionController.clear();
                      });
                    },
                  ),
                ],
              ],
            ),
          ),
          actions: [
            TextButton(
              onPressed: isLoading ? null : () => Navigator.pop(context),
              child: const Text('Close'),
            ),
            if (aiAnswer == null)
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
                child: isLoading
                    ? const SizedBox(
                        width: 16,
                        height: 16,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : const Text('Ask'),
              ),
          ],
        ),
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
      builder: (context) => AlertDialog(
        title: Text('Note for ${widget.reference}:$verseNumber'),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: Colors.grey[100],
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Text(
                  verseText.trim(),
                  style: TextStyle(
                    fontStyle: FontStyle.italic,
                    color: Colors.grey[800],
                    fontSize: 14,
                  ),
                ),
              ),
              const SizedBox(height: 16),
              TextField(
                controller: noteController,
                decoration: const InputDecoration(
                  hintText: 'Write your note here...',
                  border: OutlineInputBorder(),
                ),
                maxLines: 5,
                autofocus: true,
              ),
            ],
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('Cancel'),
          ),
          FilledButton(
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
            child: const Text('Save'),
          ),
        ],
      ),
    );
  }

  List<InlineSpan> _parseContent(String content, BuildContext context) {
    final spans = <InlineSpan>[];

    print('=== PARSING CONTENT ===');
    print('Content length: ${content.length}');
    print('First 200 chars: ${content.substring(0, content.length > 200 ? 200 : content.length)}');

    // Convert <p> tags to double newlines for paragraph breaks
    content = content.replaceAll('<p>', '\n\n').replaceAll('</p>', '');

    final combinedRegex = RegExp(r'##(MAINTITLE|XREF|TITLE)##(.*?)##/\1##');

    // Debug: Check for title markers
    final matches = combinedRegex.allMatches(content);
    for (final match in matches) {
      print('Found marker: ${match.group(1)} - "${match.group(2)}"');
    }

    // Clear verse texts map before parsing
    _verseTexts.clear();

    // Split by special markers first
    int lastIndex = 0;
    for (final match in combinedRegex.allMatches(content)) {
      // Parse text before marker (may contain verses)
      if (match.start > lastIndex) {
        spans.addAll(_parseVerses(content.substring(lastIndex, match.start), context));
      }

      final type = match.group(1) ?? '';
      final text = match.group(2) ?? '';

      // Style based on type - skip MAINTITLE and TITLE to avoid headers
      if (type == 'MAINTITLE' || type == 'TITLE') {
        // Skip titles - we already have the reference in the AppBar
        continue;
      } else if (type == 'XREF') {
        spans.add(TextSpan(
          text: '$text\n',
          style: TextStyle(
            fontSize: _fontSize - 4,
            fontStyle: FontStyle.italic,
            color: Colors.grey[600],
          ),
        ));
      }

      lastIndex = match.end;
    }

    // Parse remaining text (may contain verses)
    if (lastIndex < content.length) {
      spans.addAll(_parseVerses(content.substring(lastIndex), context));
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
          _verseTexts[currentVerseNumber] = verseText.trim();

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
      _verseTexts[currentVerseNumber] = verseText.trim();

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
            onPressed: () => Navigator.pop(context),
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
      appBar: AppBar(
        title: Text(cleanReference),
        leading: IconButton(
          icon: const Icon(Icons.arrow_back),
          onPressed: () => context.pop(),
        ),
        actions: [
          IconButton(
            icon: const Icon(Icons.text_fields),
            onPressed: _showFontSizeDialog,
          ),
        ],
      ),
      body: contentAsync.when(
        data: (content) => SingleChildScrollView(
            padding: const EdgeInsets.all(20),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                RichText(
                  text: TextSpan(
                    style: Theme.of(context).textTheme.bodyLarge?.copyWith(
                          height: 1.8,
                          fontSize: _fontSize,
                        ),
                    children: _parseContent(content.content, context),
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
          ),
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
      bottomNavigationBar: BottomNavigation(
        currentIndex: 3, // Bible tab (index 3)
        onTap: (index) {
          context.go('/main?tab=$index');
        },
      ),
    );
  }
}
