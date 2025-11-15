import 'dart:convert';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../../../core/models/bible101.dart';

// Provider to load Bible101 data from JSON asset
final bible101DataProvider = FutureProvider<Bible101Data>((ref) async {
  final jsonString = await rootBundle.loadString('assets/bible101.json');
  final jsonData = json.decode(jsonString) as Map<String, dynamic>;
  return Bible101Data.fromJson(jsonData);
});

// Provider for progress tracking (local storage)
final bible101ProgressProvider = StateNotifierProvider<Bible101ProgressNotifier, Bible101Progress>((ref) {
  return Bible101ProgressNotifier();
});

final bible101CompletedProvider = FutureProvider<bool>((ref) async {
  final progress = ref.watch(bible101ProgressProvider);
  final data = await ref.watch(bible101DataProvider.future);

  final totalLessons = data.sections.fold<int>(
    0,
    (count, section) => count + section.lessons.length,
  );

  if (totalLessons == 0) {
    return false;
  }

  return progress.completedLessonIds.length >= totalLessons;
});

class Bible101Progress {
  final Set<String> completedLessonIds;
  final String? currentLessonId;

  Bible101Progress({
    Set<String>? completedLessonIds,
    this.currentLessonId,
  }) : completedLessonIds = completedLessonIds ?? {};

  Bible101Progress copyWith({
    Set<String>? completedLessonIds,
    String? currentLessonId,
  }) {
    return Bible101Progress(
      completedLessonIds: completedLessonIds ?? this.completedLessonIds,
      currentLessonId: currentLessonId ?? this.currentLessonId,
    );
  }
}

class Bible101ProgressNotifier extends StateNotifier<Bible101Progress> {
  static const String _completedKey = 'bible101_completed';
  static const String _currentKey = 'bible101_current';

  Bible101ProgressNotifier() : super(Bible101Progress()) {
    _loadProgress();
  }

  Future<void> _loadProgress() async {
    final prefs = await SharedPreferences.getInstance();
    final completedList = prefs.getStringList(_completedKey) ?? [];
    final current = prefs.getString(_currentKey);

    state = Bible101Progress(
      completedLessonIds: completedList.toSet(),
      currentLessonId: current,
    );
  }

  Future<void> markLessonComplete(String lessonId) async {
    final prefs = await SharedPreferences.getInstance();
    final completed = Set<String>.from(state.completedLessonIds)..add(lessonId);

    await prefs.setStringList(_completedKey, completed.toList());
    await prefs.setString(_currentKey, lessonId);

    state = state.copyWith(
      completedLessonIds: completed,
      currentLessonId: lessonId,
    );
  }

  Future<void> setCurrentLesson(String lessonId) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_currentKey, lessonId);

    state = state.copyWith(currentLessonId: lessonId);
  }

  bool isLessonCompleted(String lessonId) {
    return state.completedLessonIds.contains(lessonId);
  }

  // Get the next uncompleted lesson
  String? getNextLesson(List<Bible101Section> sections) {
    for (final section in sections) {
      for (final lesson in section.lessons) {
        if (!state.completedLessonIds.contains(lesson.id)) {
          return lesson.id;
        }
      }
    }
    // All lessons completed, return the first lesson
    return sections.isNotEmpty && sections.first.lessons.isNotEmpty
        ? sections.first.lessons.first.id
        : null;
  }
}
