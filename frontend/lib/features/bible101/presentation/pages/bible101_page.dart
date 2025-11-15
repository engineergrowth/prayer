import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:flutter_markdown/flutter_markdown.dart';
import '../../../main/presentation/widgets/bottom_navigation.dart';
import '../../../../core/models/bible101.dart';
import '../../providers/bible101_provider.dart';

class Bible101Page extends ConsumerStatefulWidget {
  const Bible101Page({super.key});

  @override
  ConsumerState<Bible101Page> createState() => _Bible101PageState();
}

class _Bible101PageState extends ConsumerState<Bible101Page> {
  int _currentNavIndex = 4; // Explore tab
  String? _currentLessonId;
  bool _showingSectionPicker = false;
  String? _expandedSectionId; // Track which section is expanded

  @override
  void initState() {
    super.initState();
    // Will load current lesson from provider after build
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _loadInitialLesson();
    });
  }

  Future<void> _loadInitialLesson() async {
    final bible101Data = await ref.read(bible101DataProvider.future);
    final progress = ref.read(bible101ProgressProvider);

    // Get initial lesson ID
    var lessonId = progress.currentLessonId ??
        ref.read(bible101ProgressProvider.notifier).getNextLesson(bible101Data.sections);

    // If cached lesson doesn't exist anymore, reset to first uncompleted lesson
    if (lessonId != null && _findLesson(bible101Data.sections, lessonId) == null) {
      lessonId = ref.read(bible101ProgressProvider.notifier).getNextLesson(bible101Data.sections);
      if (lessonId != null) {
        await ref.read(bible101ProgressProvider.notifier).setCurrentLesson(lessonId);
      }
    }

    setState(() {
      _currentLessonId = lessonId;
      // Set initial expanded section to the one containing current lesson
      if (_currentLessonId != null) {
        _expandedSectionId = _findSectionForLesson(bible101Data.sections, _currentLessonId!)?.id;
      }
    });
  }

  Bible101Lesson? _findLesson(List<Bible101Section> sections, String lessonId) {
    for (final section in sections) {
      for (final lesson in section.lessons) {
        if (lesson.id == lessonId) {
          return lesson;
        }
      }
    }
    return null;
  }

  Bible101Section? _findSectionForLesson(List<Bible101Section> sections, String lessonId) {
    for (final section in sections) {
      for (final lesson in section.lessons) {
        if (lesson.id == lessonId) {
          return section;
        }
      }
    }
    return null;
  }

  Bible101Lesson? _getNextLesson(List<Bible101Section> sections, String currentLessonId) {
    bool foundCurrent = false;
    for (final section in sections) {
      for (final lesson in section.lessons) {
        if (foundCurrent) {
          return lesson;
        }
        if (lesson.id == currentLessonId) {
          foundCurrent = true;
        }
      }
    }
    return null; // No next lesson (completed course)
  }

  Future<void> _markComplete(Bible101Data data) async {
    if (_currentLessonId == null) return;

    await ref.read(bible101ProgressProvider.notifier).markLessonComplete(_currentLessonId!);

    // Move to next lesson
    final nextLesson = _getNextLesson(data.sections, _currentLessonId!);
    if (nextLesson != null) {
      setState(() {
        _currentLessonId = nextLesson.id;
      });
      await ref.read(bible101ProgressProvider.notifier).setCurrentLesson(nextLesson.id);
    } else {
      // Course completed!
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: const Text('Congratulations! You\'ve completed Bible 101!'),
            backgroundColor: Theme.of(context).colorScheme.primary,
            duration: const Duration(seconds: 3),
          ),
        );
      }
    }
  }

  void _showSectionPicker(Bible101Data data) {
    // Reset expanded section to current lesson's section
    setState(() {
      if (_currentLessonId != null) {
        _expandedSectionId = _findSectionForLesson(data.sections, _currentLessonId!)?.id;
      }
    });

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (context) => StatefulBuilder(
        builder: (context, setModalState) => DraggableScrollableSheet(
          initialChildSize: 0.7,
          minChildSize: 0.5,
          maxChildSize: 0.9,
          expand: false,
          builder: (context, scrollController) => Column(
            children: [
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: Theme.of(context).colorScheme.surface,
                  border: Border(
                    bottom: BorderSide(
                      color: Theme.of(context).colorScheme.outline.withOpacity(0.2),
                    ),
                  ),
                ),
                child: Row(
                  children: [
                    Expanded(
                      child: Text(
                        'Choose a Lesson',
                        style: Theme.of(context).textTheme.titleLarge?.copyWith(
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                    ),
                    IconButton(
                      onPressed: () => Navigator.pop(context),
                      icon: const Icon(Icons.close),
                    ),
                  ],
                ),
              ),
              Expanded(
                child: ListView(
                  controller: scrollController,
                  children: data.sections.map((section) {
                    final progress = ref.watch(bible101ProgressProvider);
                    final isExpanded = _expandedSectionId == section.id;

                    return Theme(
                      data: Theme.of(context).copyWith(dividerColor: Colors.transparent),
                      child: ExpansionTile(
                        key: ValueKey('${section.id}_$isExpanded'),
                        initiallyExpanded: isExpanded,
                        onExpansionChanged: (expanded) {
                          setModalState(() {
                            _expandedSectionId = expanded ? section.id : null;
                          });
                        },
                        title: Text(
                          '${section.order}. ${section.title}',
                          style: const TextStyle(fontWeight: FontWeight.w600),
                        ),
                    children: [
                      // Show full description when expanded
                      if (section.description != null)
                        Padding(
                          padding: const EdgeInsets.fromLTRB(16, 8, 16, 16),
                          child: Text(
                            section.description!,
                            style: TextStyle(
                              fontSize: 13,
                              color: Theme.of(context).colorScheme.onSurface.withOpacity(0.7),
                              height: 1.4,
                            ),
                          ),
                        ),
                      // Lessons
                      ...section.lessons.map((lesson) {
                      final isCompleted = progress.completedLessonIds.contains(lesson.id);
                      final isCurrent = lesson.id == _currentLessonId;

                        return ListTile(
                          leading: Icon(
                            isCompleted ? Icons.check_circle : Icons.circle_outlined,
                            color: isCompleted
                                ? Theme.of(context).colorScheme.primary
                                : Theme.of(context).colorScheme.onSurface.withOpacity(0.3),
                          ),
                          title: Text(
                            lesson.title,
                            style: TextStyle(
                              fontWeight: isCurrent ? FontWeight.w600 : FontWeight.normal,
                              color: isCurrent
                                  ? Theme.of(context).colorScheme.primary
                                  : null,
                            ),
                          ),
                          subtitle: Text('${lesson.estimatedMinutes} min read'),
                          trailing: isCurrent
                              ? Icon(
                                  Icons.arrow_forward_ios,
                                  size: 16,
                                  color: Theme.of(context).colorScheme.primary,
                                )
                              : null,
                          onTap: () {
                            setState(() {
                              _currentLessonId = lesson.id;
                            });
                            ref.read(bible101ProgressProvider.notifier).setCurrentLesson(lesson.id);
                            Navigator.pop(context);
                          },
                        );
                      }).toList(),
                    ],
                  ),
                    );
                  }).toList(),
                ),
              ),
          ],
        ),
      ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final bible101Async = ref.watch(bible101DataProvider);
    final progress = ref.watch(bible101ProgressProvider);

    return Scaffold(
      body: SafeArea(
        child: bible101Async.when(
          data: (data) {
            if (_currentLessonId == null) {
              return const Center(child: CircularProgressIndicator());
            }

            final currentLesson = _findLesson(data.sections, _currentLessonId!);
            final currentSection = _findSectionForLesson(data.sections, _currentLessonId!);

            if (currentLesson == null || currentSection == null) {
              return const Center(child: Text('Lesson not found'));
            }

            final isCompleted = progress.completedLessonIds.contains(_currentLessonId!);
            final nextLesson = _getNextLesson(data.sections, _currentLessonId!);

            return CustomScrollView(
              slivers: [
                // Premium header
                SliverToBoxAdapter(
                  child: Container(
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
                            onPressed: () => context.go('/main?tab=4'),
                          ),
                        ),
                        const SizedBox(width: 16),
                        // Title and subtitle
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                'Bible 101',
                                style: Theme.of(context).textTheme.titleLarge?.copyWith(
                                  fontWeight: FontWeight.bold,
                                  color: Theme.of(context).colorScheme.primary,
                                  letterSpacing: -0.5,
                                ),
                              ),
                              const SizedBox(height: 2),
                              Text(
                                'Learn the foundations of faith',
                                style: Theme.of(context).textTheme.bodySmall?.copyWith(
                                  color: const Color(0xFF6B7280),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                ),

                // Section picker button
                SliverToBoxAdapter(
                  child: Container(
                    margin: const EdgeInsets.fromLTRB(20, 16, 20, 0),
                  child: Material(
                    color: Colors.transparent,
                    child: InkWell(
                      onTap: () => _showSectionPicker(data),
                      borderRadius: BorderRadius.circular(12),
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                        decoration: BoxDecoration(
                          color: Theme.of(context).colorScheme.primary.withOpacity(0.1),
                          borderRadius: BorderRadius.circular(12),
                          border: Border.all(
                            color: Theme.of(context).colorScheme.primary.withOpacity(0.3),
                          ),
                        ),
                        child: Row(
                          children: [
                            Icon(
                              Icons.menu_book,
                              color: Theme.of(context).colorScheme.primary,
                              size: 20,
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    'Section ${currentSection.order}',
                                    style: Theme.of(context).textTheme.labelMedium?.copyWith(
                                      color: Theme.of(context).colorScheme.primary,
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                                  Text(
                                    'Lesson ${currentLesson.order} of ${currentSection.lessons.length}',
                                    style: Theme.of(context).textTheme.bodySmall?.copyWith(
                                      color: Theme.of(context).colorScheme.onSurface.withOpacity(0.7),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            Icon(
                              Icons.arrow_drop_down,
                              color: Theme.of(context).colorScheme.primary,
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
              ),

              // Lesson content
              SliverToBoxAdapter(
                child: Padding(
                  padding: const EdgeInsets.all(20.0),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const SizedBox(height: 16),
                      Text(
                        currentLesson.title,
                        style: Theme.of(context).textTheme.headlineSmall?.copyWith(
                          fontWeight: FontWeight.bold,
                          color: Theme.of(context).colorScheme.primary,
                        ),
                      ),
                      const SizedBox(height: 8),
                      Row(
                        children: [
                          Icon(
                            Icons.access_time,
                            size: 16,
                            color: Theme.of(context).colorScheme.onSurface.withOpacity(0.6),
                          ),
                          const SizedBox(width: 4),
                          Text(
                            '${currentLesson.estimatedMinutes} min read',
                            style: Theme.of(context).textTheme.bodySmall?.copyWith(
                              color: Theme.of(context).colorScheme.onSurface.withOpacity(0.6),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 24),
                      MarkdownBody(
                        data: currentLesson.content,
                        styleSheet: MarkdownStyleSheet(
                          p: Theme.of(context).textTheme.bodyLarge?.copyWith(
                            height: 1.6,
                            color: Theme.of(context).colorScheme.onSurface,
                          ),
                          h2: Theme.of(context).textTheme.titleLarge?.copyWith(
                            fontWeight: FontWeight.bold,
                            color: Theme.of(context).colorScheme.primary,
                            height: 2,
                          ),
                          strong: Theme.of(context).textTheme.bodyLarge?.copyWith(
                            fontWeight: FontWeight.bold,
                            height: 1.6,
                          ),
                          listBullet: Theme.of(context).textTheme.bodyLarge?.copyWith(
                            height: 1.6,
                          ),
                        ),
                      ),
                      const SizedBox(height: 40),
                    ],
                  ),
                ),
              ),

              // Bottom actions
              SliverFillRemaining(
                hasScrollBody: false,
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.end,
                  children: [
                    Padding(
                      padding: const EdgeInsets.all(20.0),
                      child: Column(
                        children: [
                          // Mark complete button
                          if (!isCompleted)
                            SizedBox(
                              width: double.infinity,
                              child: ElevatedButton.icon(
                                onPressed: () => _markComplete(data),
                                icon: const Icon(Icons.check_circle_outline),
                                label: const Text('Mark as Complete'),
                                style: ElevatedButton.styleFrom(
                                  padding: const EdgeInsets.symmetric(vertical: 16),
                                  shape: RoundedRectangleBorder(
                                    borderRadius: BorderRadius.circular(12),
                                  ),
                                ),
                              ),
                            ),

                          // Already completed indicator
                          if (isCompleted && nextLesson != null) ...[
                            Container(
                              padding: const EdgeInsets.all(12),
                              decoration: BoxDecoration(
                                color: Theme.of(context).colorScheme.primary.withOpacity(0.1),
                                borderRadius: BorderRadius.circular(12),
                              ),
                              child: Row(
                                children: [
                                  Icon(
                                    Icons.check_circle,
                                    color: Theme.of(context).colorScheme.primary,
                                  ),
                                  const SizedBox(width: 12),
                                  Expanded(
                                    child: Text(
                                      'Completed',
                                      style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                                        color: Theme.of(context).colorScheme.primary,
                                        fontWeight: FontWeight.w600,
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            const SizedBox(height: 12),
                            SizedBox(
                              width: double.infinity,
                              child: OutlinedButton.icon(
                                onPressed: () {
                                  setState(() {
                                    _currentLessonId = nextLesson.id;
                                  });
                                  ref.read(bible101ProgressProvider.notifier).setCurrentLesson(nextLesson.id);
                                },
                                icon: const Icon(Icons.arrow_forward),
                                label: const Text('Continue to Next Lesson'),
                                style: OutlinedButton.styleFrom(
                                  padding: const EdgeInsets.symmetric(vertical: 16),
                                  shape: RoundedRectangleBorder(
                                    borderRadius: BorderRadius.circular(12),
                                  ),
                                ),
                              ),
                            ),
                          ],

                          // Course completed
                          if (isCompleted && nextLesson == null)
                            Container(
                              padding: const EdgeInsets.all(16),
                              decoration: BoxDecoration(
                                color: Theme.of(context).colorScheme.primary.withOpacity(0.1),
                                borderRadius: BorderRadius.circular(12),
                              ),
                              child: Column(
                                children: [
                                  Icon(
                                    Icons.celebration,
                                    size: 48,
                                    color: Theme.of(context).colorScheme.primary,
                                  ),
                                  const SizedBox(height: 12),
                                  Text(
                                    'Course Completed!',
                                    style: Theme.of(context).textTheme.titleLarge?.copyWith(
                                      color: Theme.of(context).colorScheme.primary,
                                      fontWeight: FontWeight.bold,
                                    ),
                                  ),
                                  const SizedBox(height: 8),
                                  Text(
                                    'You\'ve finished all 17 lessons. Great work!',
                                    textAlign: TextAlign.center,
                                    style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                                      color: Theme.of(context).colorScheme.onSurface.withOpacity(0.7),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ],
            );
          },
          loading: () => const Center(child: CircularProgressIndicator()),
          error: (error, stack) => Center(
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(
                Icons.error_outline,
                size: 64,
                color: Theme.of(context).colorScheme.error,
              ),
              const SizedBox(height: 16),
              Text(
                'Failed to load Bible 101',
                style: Theme.of(context).textTheme.titleMedium?.copyWith(
                  color: Theme.of(context).colorScheme.error,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                error.toString(),
                textAlign: TextAlign.center,
                style: Theme.of(context).textTheme.bodySmall,
              ),
            ],
          ),
        ),
        ),
      ),
      bottomNavigationBar: BottomNavigation(
        currentIndex: _currentNavIndex,
        onTap: (index) {
          context.go('/main?tab=$index');
        },
      ),
    );
  }
}
