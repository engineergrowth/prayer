import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../providers/bible_provider.dart';

class ChapterContentPage extends ConsumerWidget {
  final String chapterId;
  final String reference;

  const ChapterContentPage({
    super.key,
    required this.chapterId,
    required this.reference,
  });

  String get bookId => chapterId.split('.')[0];

  List<InlineSpan> _parseContent(String content, BuildContext context) {
    final spans = <InlineSpan>[];
    final combinedRegex = RegExp(r'##(MAINTITLE|XREF|TITLE)##(.*?)##/\1##');

    int lastIndex = 0;
    for (final match in combinedRegex.allMatches(content)) {
      // Add text before marker
      if (match.start > lastIndex) {
        spans.add(TextSpan(text: content.substring(lastIndex, match.start)));
      }

      final type = match.group(1) ?? '';
      final text = match.group(2) ?? '';

      // Style based on type
      if (type == 'MAINTITLE') {
        // Main chapter title - large, bold, centered
        spans.add(TextSpan(
          text: '\n$text\n',
          style: TextStyle(
            fontWeight: FontWeight.bold,
            fontSize: 24,
            color: Theme.of(context).primaryColor,
          ),
        ));
      } else if (type == 'XREF') {
        // Cross-references - small, italic, gray
        spans.add(TextSpan(
          text: '$text\n',
          style: TextStyle(
            fontSize: 14,
            fontStyle: FontStyle.italic,
            color: Colors.grey[600],
          ),
        ));
      } else if (type == 'TITLE') {
        // Section titles - medium, bold, green
        spans.add(TextSpan(
          text: '\n\n$text\n',
          style: TextStyle(
            fontWeight: FontWeight.bold,
            fontSize: 19,
            color: Theme.of(context).primaryColor,
          ),
        ));
      }

      lastIndex = match.end;
    }

    // Add remaining text
    if (lastIndex < content.length) {
      spans.add(TextSpan(text: content.substring(lastIndex)));
    }

    return spans;
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final contentAsync = ref.watch(chapterContentProvider(chapterId));
    final chaptersAsync = ref.watch(bookChaptersProvider(bookId));
    
    // Debug: Check if reference contains newlines
    final cleanReference = reference.replaceAll('\n', ' ').trim();

    return Scaffold(
      appBar: AppBar(
        title: Text(
          cleanReference,
          style: const TextStyle(fontSize: 18),
          overflow: TextOverflow.ellipsis,
        ),
        backgroundColor: Theme.of(context).scaffoldBackgroundColor,
        foregroundColor: Theme.of(context).colorScheme.primary,
        elevation: 0,
        iconTheme: IconThemeData(
          color: Theme.of(context).colorScheme.primary,
        ),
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
                        fontSize: 18,
                      ),
                  children: _parseContent(content.content, context),
                ),
              ),
              const SizedBox(height: 40),
              chaptersAsync.when(
                data: (chapters) {
                  final currentIndex = chapters.indexWhere((ch) => ch.id == chapterId);
                  final hasPrevious = currentIndex > 0;
                  final hasNext = currentIndex < chapters.length - 1;

                  return Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      if (hasPrevious)
                        ElevatedButton.icon(
                          onPressed: () {
                            final prevChapter = chapters[currentIndex - 1];
                            context.go(
                              '/main/bible/chapter/${prevChapter.id}',
                              extra: prevChapter.reference,
                            );
                          },
                          icon: const Icon(Icons.chevron_left),
                          label: const Text('Previous'),
                        )
                      else
                        const SizedBox.shrink(),
                      if (hasNext)
                        ElevatedButton.icon(
                          onPressed: () {
                            final nextChapter = chapters[currentIndex + 1];
                            context.go(
                              '/main/bible/chapter/${nextChapter.id}',
                              extra: nextChapter.reference,
                            );
                          },
                          icon: const Icon(Icons.chevron_right),
                          label: const Text('Next'),
                          iconAlignment: IconAlignment.end,
                        )
                      else
                        const SizedBox.shrink(),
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
                onPressed: () => ref.invalidate(chapterContentProvider(chapterId)),
                child: const Text('Retry'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
