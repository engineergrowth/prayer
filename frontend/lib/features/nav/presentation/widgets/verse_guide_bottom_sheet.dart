import 'package:flutter/material.dart';

class VerseGuideBottomSheet extends StatelessWidget {
  final String title;
  final String? subtitle;
  final String verseRef;
  final String verseText;
  final Map<String, dynamic> background;

  const VerseGuideBottomSheet({
    super.key,
    required this.title,
    this.subtitle,
    required this.verseRef,
    required this.verseText,
    required this.background,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final isSmallScreen = MediaQuery.of(context).size.width < 600;
    final isBackground = background['textualContext'] != null;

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
                            Icons.bolt,
                            color: theme.colorScheme.primary,
                            size: 20,
                          ),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Text(
                            verseRef,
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
                    
                    // Verse text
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
                      child: Text(
                        verseText.trim().replaceAll('\n', ' '),
                        style: theme.textTheme.bodyLarge?.copyWith(
                          fontStyle: FontStyle.italic,
                          color: const Color(0xFF374151),
                          height: 1.7,
                          fontSize: 18,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                    const SizedBox(height: 20),

                    // Bible Study Jump Start section header (matches Jump Start format)
                    Row(
                      children: [
                        Icon(
                          Icons.menu_book,
                          size: 18,
                          color: theme.colorScheme.primary,
                        ),
                        const SizedBox(width: 8),
                        Text(
                          'Bible Study Jump Start',
                          style: theme.textTheme.titleSmall?.copyWith(
                            fontWeight: FontWeight.bold,
                            color: theme.colorScheme.primary,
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
                  color: theme.colorScheme.primary.withOpacity(0.2),
                ),
              ),
              child: Text(
                data['historicalContext'] as String,
                style: theme.textTheme.bodyLarge?.copyWith(
                      color: const Color(0xFF374151),
                      height: 1.7,
                      fontSize: 17,
                    ) ?? const TextStyle(fontSize: 17),
              ),
            ),
          ),
          // Debated Points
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
                      style: theme.textTheme.bodyLarge?.copyWith(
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
                              style: theme.textTheme.labelLarge?.copyWith(
                                fontWeight: FontWeight.w800,
                                color: const Color(0xFF111827),
                              ),
                            ),
                            const SizedBox(height: 6),
                            Text(
                              (item as Map<String, dynamic>)['summary']?.toString() ?? '',
                              style: theme.textTheme.bodySmall?.copyWith(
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
                              fontWeight: FontWeight.w700,
                              fontSize: 16,
                            ) ?? const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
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
}
