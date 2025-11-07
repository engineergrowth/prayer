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

      // Find the matching book (case-insensitive)
      final matchingBook = books.firstWhere(
        (book) => book.name.toLowerCase() == bookName.toLowerCase() ||
                  book.abbreviation.toLowerCase() == bookName.toLowerCase(),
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

                    // Bible Study Jump Start section header (matches Jump Start format)
                    Row(
                      children: [
                        Icon(
                          Icons.menu_book,
                          size: 22,
                          color: theme.colorScheme.primary,
                        ),
                        const SizedBox(width: 10),
                        Text(
                          'Bible Study Jump Start',
                          style: theme.textTheme.titleLarge?.copyWith(
                            fontWeight: FontWeight.bold,
                            color: theme.colorScheme.primary,
                            fontSize: 20,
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
                              'Jump Start is a helpful tool to begin your study. It should never replace personal study, prayer, or guidance from your church. Please double-check for accuracy.',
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
                  color: theme.colorScheme.primary.withOpacity(0.2),
                ),
              ),
              child: Text(
                data['textualContext'] as String,
                style: theme.textTheme.bodyLarge?.copyWith(
                      color: const Color(0xFF374151),
                      height: 1.7,
                      fontSize: 16,
                    ) ?? const TextStyle(fontSize: 16),
              ),
            ),
          ),
          _buildExploreSection(
            context,
            'Literary Genre',
            Icons.menu_book,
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
                data['literaryGenre'] as String? ?? 'Not specified',
                style: theme.textTheme.bodyLarge?.copyWith(
                      color: const Color(0xFF374151),
                      height: 1.7,
                      fontSize: 16,
                    ) ?? const TextStyle(fontSize: 16),
              ),
            ),
          ),
          if (data['bookStructure'] != null &&
              (data['bookStructure'] as String).isNotEmpty &&
              !(data['bookStructure'] as String).toLowerCase().contains('not clearly specified'))
            _buildExploreSection(
              context,
              'Book Structure',
              Icons.account_tree,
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
                  data['bookStructure'] as String,
                  style: theme.textTheme.bodyLarge?.copyWith(
                        color: const Color(0xFF374151),
                        height: 1.7,
                        fontSize: 16,
                      ) ?? const TextStyle(fontSize: 16),
                ),
              ),
            ),
          // Historical Context - only show if it contains actual information
          if (data['historicalContext'] != null &&
              (data['historicalContext'] as String).isNotEmpty &&
              !(data['historicalContext'] as String).toLowerCase().contains('not widely documented') &&
              !(data['historicalContext'] as String).toLowerCase().contains('not precisely dated') &&
              !(data['historicalContext'] as String).toLowerCase().contains('not clearly specified'))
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
                    color: theme.colorScheme.primary.withOpacity(0.2),
                  ),
                ),
                child: Text(
                  data['historicalContext'] as String,
                  style: theme.textTheme.bodyLarge?.copyWith(
                        color: const Color(0xFF374151),
                        height: 1.7,
                        fontSize: 16,
                      ) ?? const TextStyle(fontSize: 16),
                ),
              ),
            ),
          // Debated Points (only show if there are any)
          if (data['debatedPoints'] != null && (data['debatedPoints'] as List).isNotEmpty)
            _buildExploreSection(
              context,
              'Debated Points',
              Icons.balance_outlined,
              Column(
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
                            style: theme.textTheme.labelLarge?.copyWith(
                              fontWeight: FontWeight.w800,
                              color: const Color(0xFF111827),
                            ),
                          ),
                          const SizedBox(height: 6),
                          Text(
                            (item as Map<String, dynamic>)['summary']?.toString() ?? '',
                            style: theme.textTheme.bodyLarge?.copyWith(
                                  color: const Color(0xFF374151),
                                  height: 1.6,
                                  fontSize: 16,
                                ) ?? const TextStyle(fontSize: 16),
                          ),
                        ],
                      ),
                    ),
                  ],
                ],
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
                        color: theme.colorScheme.primary.withOpacity(0.08),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: Text(
                        refStr.toString(),
                        style: theme.textTheme.labelSmall?.copyWith(
                          color: theme.colorScheme.primary,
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
          if (data['reflectionQuestions'] != null && (data['reflectionQuestions'] as List).isNotEmpty)
            _buildExploreSection(
              context,
              'Reflection Questions',
              Icons.auto_awesome,
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  for (final question in (data['reflectionQuestions'] as List))
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                      decoration: BoxDecoration(
                        color: const Color(0xFFF3F4F6),
                        borderRadius: BorderRadius.circular(8),
                        border: Border.all(color: const Color(0xFFE5E7EB)),
                      ),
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
      ],
    );
  }

  Widget _buildExploreSection(BuildContext context, String title, IconData icon, Widget content) {
    final theme = Theme.of(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const SizedBox(height: 20),
        Row(
          children: [
            Icon(
              icon,
              size: 18,
              color: theme.colorScheme.primary,
            ),
            const SizedBox(width: 8),
            Text(
              title,
              style: theme.textTheme.titleMedium?.copyWith(
                    fontWeight: FontWeight.bold,
                    color: theme.colorScheme.primary,
                    fontSize: 15,
                  ) ?? const TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
            ),
          ],
        ),
        const SizedBox(height: 12),
        content,
      ],
    );
  }
}
