import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../bible/providers/bible_provider.dart';

class ChapterGuideBottomSheet extends ConsumerWidget {
  final String title;
  final String? subtitle;
  final String chapterRef;
  final Map<String, dynamic> background;
  final bool showReflectionQuestions;

  const ChapterGuideBottomSheet({
    super.key,
    required this.title,
    this.subtitle,
    required this.chapterRef,
    required this.background,
    this.showReflectionQuestions = true,
  });

  String _normalize(String value) =>
      value.toLowerCase().replaceAll(RegExp(r'[^a-z0-9]'), '');

  String _canonicalBookKey(String value) {
    final normalized = _normalize(value);
    switch (normalized) {
      // Psalms
      case 'ps':
      case 'psa':
      case 'psalm':
      case 'psalms':
      case 'psalmsof':
        return 'psalms';
      // Song of Songs / Solomon
      case 'songofsongs':
      case 'songofsolomon':
      case 'song':
      case 'sos':
      case 'canticles':
        return 'songofsongs';
      // Samuel books
      case '1samuel':
      case '1sam':
      case '1sa':
      case 'isamuel':
      case 'firstsamuel':
        return '1samuel';
      case '2samuel':
      case '2sam':
      case '2sa':
      case 'iisamuel':
      case 'secondsamuel':
        return '2samuel';
      // Kings books
      case '1kings':
      case '1kgs':
      case '1ki':
      case 'ikings':
      case 'firstkings':
        return '1kings';
      case '2kings':
      case '2kgs':
      case '2ki':
      case 'iikings':
      case 'secondkings':
        return '2kings';
      // Chronicles books
      case '1chronicles':
      case '1chron':
      case '1chr':
      case '1ch':
      case 'ichronicles':
      case 'firstchronicles':
        return '1chronicles';
      case '2chronicles':
      case '2chron':
      case '2chr':
      case '2ch':
      case 'iichronicles':
      case 'secondchronicles':
        return '2chronicles';
      // Corinthians books
      case '1corinthians':
      case '1cor':
      case '1co':
      case 'icorinthians':
      case 'firstcorinthians':
        return '1corinthians';
      case '2corinthians':
      case '2cor':
      case '2co':
      case 'iicorinthians':
      case 'secondcorinthians':
        return '2corinthians';
      // Thessalonians books
      case '1thessalonians':
      case '1thess':
      case '1thes':
      case '1th':
      case 'ithessalonians':
      case 'firstthessalonians':
        return '1thessalonians';
      case '2thessalonians':
      case '2thess':
      case '2thes':
      case '2th':
      case 'iithessalonians':
      case 'secondthessalonians':
        return '2thessalonians';
      // Timothy books
      case '1timothy':
      case '1tim':
      case '1ti':
      case 'itimothy':
      case 'firsttimothy':
        return '1timothy';
      case '2timothy':
      case '2tim':
      case '2ti':
      case 'iitimothy':
      case 'secondtimothy':
        return '2timothy';
      // Peter books
      case '1peter':
      case '1pet':
      case '1pe':
      case '1pt':
      case 'ipeter':
      case 'firstpeter':
        return '1peter';
      case '2peter':
      case '2pet':
      case '2pe':
      case '2pt':
      case 'iipeter':
      case 'secondpeter':
        return '2peter';
      // John books
      case '1john':
      case '1jn':
      case '1jo':
      case 'ijohn':
      case 'firstjohn':
        return '1john';
      case '2john':
      case '2jn':
      case '2jo':
      case 'iijohn':
      case 'secondjohn':
        return '2john';
      case '3john':
      case '3jn':
      case '3jo':
      case 'iiijohn':
      case 'thirdjohn':
        return '3john';
      default:
        return normalized;
    }
  }

  Future<void> _navigateToChapter(BuildContext context, WidgetRef ref) async {
    try {
      // Parse the chapter reference (e.g., "Genesis 1" -> book: "Genesis", chapter: "1")
      final parts = chapterRef.split(' ');
      if (parts.length < 2) {
        throw Exception('Invalid chapter reference format');
      }

      final chapterNumber = parts.last;
      final bookName = parts.sublist(0, parts.length - 1).join(' ');

      // Show loading indicator
      if (!context.mounted) return;
      unawaited(showDialog(
        context: context,
        barrierDismissible: false,
        builder: (context) => const Center(child: CircularProgressIndicator()),
      ));

      // Get all books
      final books = await ref.read(bibleBooksProvider.future);

      // Find the matching book (case-insensitive, with aliases)
      final targetKey = _canonicalBookKey(bookName);
      final matchingBook = books.firstWhere(
        (book) {
          final candidates = <String>{
            _canonicalBookKey(book.name),
            _canonicalBookKey(book.abbreviation),
            if ((book as dynamic).id != null) _canonicalBookKey((book as dynamic).id as String),
          };
          return candidates.contains(targetKey);
        },
        orElse: () => throw Exception('Book not found: $bookName'),
      );

      // Get chapters for this book
      final chapters = await ref.read(bookChaptersProvider(matchingBook.id).future);

      // Find the matching chapter
      final matchingChapter = chapters.firstWhere(
        (chapter) => chapter.number == chapterNumber,
        orElse: () => throw Exception('Chapter not found: $chapterNumber'),
      );

      // Close loading dialog
      if (!context.mounted) return;
      Navigator.of(context).pop();

      // Close the bottom sheet
      if (!context.mounted) return;
      Navigator.of(context).pop();

      // Navigate to the chapter
      if (!context.mounted) return;
      unawaited(context.push(
        '/main/bible/chapter/${matchingChapter.id}',
        extra: matchingChapter.reference,
      ));
    } catch (e) {
      // Close loading dialog if open
      if (context.mounted) {
        Navigator.of(context).pop();
      }

      // Show error
      if (!context.mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Error navigating to chapter: $e')),
      );
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final theme = Theme.of(context);
    final isSmallScreen = MediaQuery.of(context).size.width < 600;

    return Container(
      decoration: BoxDecoration(
        color: theme.scaffoldBackgroundColor,
        borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
      ),
      child: SafeArea(
        child: Column(
          children: [
            Container(
              margin: const EdgeInsets.only(top: 12, bottom: 8),
              width: 40,
              height: 4,
              decoration: BoxDecoration(
                color: theme.colorScheme.onSurface.withOpacity(0.15),
                borderRadius: BorderRadius.circular(2),
              ),
            ),
            Expanded(
              child: SingleChildScrollView(
                padding: const EdgeInsets.fromLTRB(20, 12, 20, 24),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    // Tag indicator
                    Center(
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                        decoration: BoxDecoration(
                          color: theme.colorScheme.primary.withOpacity(0.1),
                          borderRadius: BorderRadius.circular(20),
                          border: Border.all(
                            color: theme.colorScheme.primary.withOpacity(0.3),
                            width: 1,
                          ),
                        ),
                        child: Text(
                          title,
                          style: theme.textTheme.labelMedium?.copyWith(
                            color: theme.colorScheme.primary,
                            fontWeight: FontWeight.w600,
                            fontSize: 14,
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(height: 16),

                    // Header - matches Jump Start format
                    Row(
                      children: [
                        Container(
                          padding: const EdgeInsets.all(8),
                          decoration: BoxDecoration(
                            color: theme.colorScheme.primary.withOpacity(0.1),
                            borderRadius: BorderRadius.circular(8),
                          ),
                          child: Icon(
                            Icons.menu_book,
                            color: theme.colorScheme.primary,
                            size: 20,
                          ),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Text(
                            chapterRef,
                            style: theme.textTheme.titleLarge?.copyWith(
                                  fontWeight: FontWeight.bold,
                                  color: theme.colorScheme.primary,
                                  fontSize: 18,
                                ) ?? const TextStyle(fontSize: 18, fontWeight: FontWeight.w700),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 20),

                    // Background content
                    _buildBackgroundContent(
                      context,
                      background,
                      isSmallScreen,
                      ref,
                      showReflectionQuestions,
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

  Widget _buildBackgroundContent(
    BuildContext context,
    Map<String, dynamic> data,
    bool isSmallScreen,
    WidgetRef ref,
    bool showReflection,
  ) {
    final theme = Theme.of(context);
    final questions = (data['studyQuestions'] as List?)?.whereType<String>().toList() ?? [];
    final chapterSummary = (data['chapterSummary'] as String?)?.trim() ?? '';
    final leading = (data['leadingUpToThis'] as String?)?.trim() ?? '';
    final hasBody = chapterSummary.isNotEmpty || leading.isNotEmpty;

    // Compass flow: reflection questions (if any) + Take me there CTA
    if (showReflection) {
      return Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _buildExploreSection(
            context,
            '',
            null,
            Container(
              width: double.infinity,
              padding: EdgeInsets.all(isSmallScreen ? 16 : 20),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: theme.colorScheme.primary.withOpacity(0.2)),
                boxShadow: [
                  BoxShadow(
                    color: Colors.black.withOpacity(0.04),
                    blurRadius: 10,
                    offset: const Offset(0, 3),
                  ),
                ],
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  if (questions.isNotEmpty) ...[
                  Text(
                    'Reflection questions',
                    style: theme.textTheme.titleMedium?.copyWith(
                          fontWeight: FontWeight.w800,
                          color: theme.colorScheme.primary,
                          fontSize: 18,
                        ) ?? const TextStyle(fontSize: 18, fontWeight: FontWeight.w800),
                  ),
                  const SizedBox(height: 12),
                  ],
                  ...questions.map(
                    (q) => Padding(
                      padding: const EdgeInsets.only(bottom: 12),
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            '•',
                            style: theme.textTheme.bodyLarge?.copyWith(
                                  color: theme.colorScheme.primary,
                                  fontWeight: FontWeight.w700,
                                ) ?? const TextStyle(fontWeight: FontWeight.w700),
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Text(
                              q,
                              style: theme.textTheme.bodyLarge?.copyWith(
                                    color: const Color(0xFF374151),
                                    height: 1.6,
                                  ) ?? const TextStyle(height: 1.6),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(height: 8),
                  Center(
                    child: SizedBox(
                      width: 280,
                      child: OutlinedButton.icon(
                        onPressed: () => _navigateToChapter(context, ref),
                        icon: Icon(Icons.auto_stories, color: theme.colorScheme.primary, size: 18),
                        label: Text(
                          'Take me there',
                          style: TextStyle(
                            color: theme.colorScheme.primary,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                        style: OutlinedButton.styleFrom(
                          backgroundColor: Colors.white,
                          foregroundColor: theme.colorScheme.primary,
                          padding: const EdgeInsets.symmetric(vertical: 16, horizontal: 14),
                          side: BorderSide(color: theme.colorScheme.primary.withOpacity(0.35), width: 1),
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      );
    }

    // Explain flow: chapter summary + context, no CTA
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _buildExploreSection(
          context,
          '',
          null,
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if (chapterSummary.isNotEmpty)
                Container(
                  width: double.infinity,
                  margin: const EdgeInsets.only(bottom: 14),
                  padding: EdgeInsets.all(isSmallScreen ? 16 : 20),
                  decoration: BoxDecoration(
                    color: const Color(0xFFF8FAF9),
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: theme.colorScheme.primary.withOpacity(0.18)),
                    boxShadow: [
                      BoxShadow(
                        color: Colors.black.withOpacity(0.04),
                        blurRadius: 10,
                        offset: const Offset(0, 3),
                      ),
                    ],
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Chapter summary',
                        style: theme.textTheme.titleSmall?.copyWith(
                          fontWeight: FontWeight.w700,
                          color: theme.colorScheme.primary,
                        ),
                      ),
                      const SizedBox(height: 8),
                      Text(
                        chapterSummary,
                        style: theme.textTheme.bodyLarge?.copyWith(
                              color: const Color(0xFF374151),
                              height: 1.6,
                            ) ?? const TextStyle(height: 1.6),
                      ),
                    ],
                  ),
                ),
              if (leading.isNotEmpty)
                Container(
                  width: double.infinity,
                  margin: const EdgeInsets.only(bottom: 14),
                  padding: EdgeInsets.all(isSmallScreen ? 16 : 20),
                  decoration: BoxDecoration(
                    color: const Color(0xFFF8FAF9),
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: theme.colorScheme.primary.withOpacity(0.18)),
                    boxShadow: [
                      BoxShadow(
                        color: Colors.black.withOpacity(0.04),
                        blurRadius: 10,
                        offset: const Offset(0, 3),
                      ),
                    ],
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'What led up to this',
                        style: theme.textTheme.titleSmall?.copyWith(
                          fontWeight: FontWeight.w700,
                          color: theme.colorScheme.primary,
                        ),
                      ),
                      const SizedBox(height: 8),
                      Text(
                        leading,
                        style: theme.textTheme.bodyLarge?.copyWith(
                              color: const Color(0xFF374151),
                              height: 1.6,
                            ) ?? const TextStyle(height: 1.6),
                      ),
                    ],
                  ),
                ),
              if (!hasBody)
                Container(
                  width: double.infinity,
                  margin: const EdgeInsets.only(bottom: 14),
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    color: const Color(0xFFF8FAF9),
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: theme.colorScheme.primary.withOpacity(0.18)),
                  ),
                  child: Text(
                    'A summary for this chapter isn’t available right now.',
                    style: theme.textTheme.bodyLarge?.copyWith(
                      color: const Color(0xFF374151),
                      height: 1.5,
                    ),
                  ),
                ),
            ],
          ),
        ),
      ],
    );
  }
  Widget _buildExploreSection(BuildContext context, String title, IconData? icon, Widget content) {
    final theme = Theme.of(context);
    if (title.isEmpty) {
      return Padding(
        padding: const EdgeInsets.only(top: 20),
        child: content,
      );
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const SizedBox(height: 20),
        Text(
          title,
          style: theme.textTheme.titleMedium?.copyWith(
                fontWeight: FontWeight.bold,
                color: theme.colorScheme.primary,
                fontSize: 15,
              ) ?? const TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
        ),
        const SizedBox(height: 12),
        content,
      ],
    );
  }
}
