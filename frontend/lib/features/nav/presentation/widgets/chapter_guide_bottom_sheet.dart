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

  const ChapterGuideBottomSheet({
    super.key,
    required this.title,
    this.subtitle,
    required this.chapterRef,
    required this.background,
  });

  String _normalize(String value) =>
      value.toLowerCase().replaceAll(RegExp(r'[^a-z0-9]'), '');

  String _canonicalBookKey(String value) {
    final normalized = _normalize(value);
    switch (normalized) {
      case 'ps':
      case 'psa':
      case 'psalm':
      case 'psalms':
      case 'psalmsof':
        return 'psalms';
      case 'songofsongs':
      case 'songofsolomon':
      case 'song':
      case 'sos':
      case 'canticles':
        return 'songofsongs';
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
            if ((book as dynamic).nameLong != null) _canonicalBookKey((book as dynamic).nameLong as String),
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

                    // Chapter reference display with read button
                    Container(
                      width: double.infinity,
                      padding: EdgeInsets.all(isSmallScreen ? 16 : 20),
                      decoration: BoxDecoration(
                        color: theme.colorScheme.primary.withOpacity(0.05),
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(
                          color: theme.colorScheme.primary.withOpacity(0.2),
                          width: 1.5,
                        ),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Chapter: $chapterRef',
                            style: theme.textTheme.bodyLarge?.copyWith(
                              fontWeight: FontWeight.bold,
                              color: const Color(0xFF374151),
                              fontSize: 18,
                            ),
                          ),
                          if (subtitle != null) ...[
                            const SizedBox(height: 8),
                            Text(
                              subtitle!,
                              style: theme.textTheme.bodyMedium?.copyWith(
                                fontStyle: FontStyle.italic,
                                color: const Color(0xFF6B7280),
                                fontSize: 15,
                              ),
                            ),
                          ],
                          const SizedBox(height: 16),
                          SizedBox(
                            width: double.infinity,
                            child: ElevatedButton.icon(
                              onPressed: () => _navigateToChapter(context, ref),
                              icon: const Icon(Icons.auto_stories),
                              label: const Text('Read Full Chapter'),
                              style: ElevatedButton.styleFrom(
                                backgroundColor: theme.colorScheme.primary,
                                foregroundColor: Colors.white,
                                padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 20),
                                shape: RoundedRectangleBorder(
                                  borderRadius: BorderRadius.circular(10),
                                ),
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 20),

                    // Chapter learning guide header
                    Row(
                      children: [
                        Icon(
                          Icons.explore,
                          size: 22,
                          color: theme.colorScheme.primary,
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Text(
                            'Understanding This Chapter',
                            style: theme.textTheme.titleLarge?.copyWith(
                              fontWeight: FontWeight.bold,
                              color: theme.colorScheme.primary,
                              fontSize: 20,
                            ),
                            overflow: TextOverflow.visible,
                            softWrap: true,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 12),

                    // Background content (same structure as Jump Start)
                    _buildBackgroundContent(context, background, isSmallScreen),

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
                            color: theme.colorScheme.primary.withOpacity(0.7),
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Text(
                              'This guide points you toward a chapter and offers context, but it isn’t meant to replace Scripture. Spend time with the passage itself and invite the Holy Spirit to lead your understanding.',
                              style: theme.textTheme.bodyMedium?.copyWith(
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
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildBackgroundContent(BuildContext context, Map<String, dynamic> data, bool isSmallScreen) {
    final theme = Theme.of(context);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        // Chapter Summary - what happens in this chapter
        if (data['chapterSummary'] != null && (data['chapterSummary'] as String).isNotEmpty)
          _buildExploreSection(
            context,
            'What Happens in This Chapter',
            null,
            Container(
              width: double.infinity,
              padding: EdgeInsets.all(isSmallScreen ? 16 : 20),
              decoration: BoxDecoration(
                color: const Color(0xFFF8FAF9),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(
                  color: theme.colorScheme.primary.withOpacity(0.2),
                ),
              ),
              child: Text(
                data['chapterSummary'] as String,
                style: theme.textTheme.bodyLarge?.copyWith(
                      color: const Color(0xFF374151),
                      height: 1.7,
                      fontSize: 16,
                    ) ?? const TextStyle(fontSize: 16),
              ),
            ),
          ),

        // Leading up to this - context from earlier chapters
        if (data['leadingUpToThis'] != null && (data['leadingUpToThis'] as String).isNotEmpty)
          _buildExploreSection(
            context,
            'The Story So Far',
            null,
            Container(
              width: double.infinity,
              padding: EdgeInsets.all(isSmallScreen ? 16 : 20),
              decoration: BoxDecoration(
                color: const Color(0xFFF8FAF9),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(
                  color: theme.colorScheme.primary.withOpacity(0.2),
                ),
              ),
              child: Text(
                data['leadingUpToThis'] as String,
                style: theme.textTheme.bodyLarge?.copyWith(
                      color: const Color(0xFF374151),
                      height: 1.7,
                      fontSize: 16,
                    ) ?? const TextStyle(fontSize: 16),
              ),
            ),
          ),

        // Key Themes
        if (data['keyThemes'] != null && (data['keyThemes'] as List).isNotEmpty)
          _buildExploreSection(
            context,
            'Key Themes',
            null,
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                for (final themeLabel in (data['keyThemes'] as List))
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                    decoration: BoxDecoration(
                      color: theme.colorScheme.primary.withOpacity(0.1),
                      borderRadius: BorderRadius.circular(8),
                      border: Border.all(
                        color: theme.colorScheme.primary.withOpacity(0.3),
                      ),
                    ),
                    child: Text(
                      themeLabel.toString(),
                      style: theme.textTheme.bodyMedium?.copyWith(
                        color: theme.colorScheme.primary,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
              ],
            ),
          ),
          // Questions (3 total - blend of understanding + personal reflection)
          if (data['studyQuestions'] != null && (data['studyQuestions'] as List).isNotEmpty)
            _buildExploreSection(
              context,
              'Questions to Think About',
              null,
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  for (final question in (data['studyQuestions'] as List))
                    Padding(
                      padding: const EdgeInsets.only(bottom: 12),
                      child: Text(
                        question.toString(),
                        style: theme.textTheme.bodyLarge?.copyWith(
                              color: const Color(0xFF374151),
                              height: 1.6,
                              fontSize: 16,
                            ) ?? const TextStyle(fontSize: 16),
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
