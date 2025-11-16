import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/di/injection.dart';
import '../../../core/models/verse_of_day.dart';
import '../data/verse_of_day_service.dart';

final verseOfDayServiceProvider = Provider<VerseOfDayService>((ref) {
  return getIt<VerseOfDayService>();
});

final verseOfDayProvider = FutureProvider<VerseOfDay>((ref) async {
  final service = ref.watch(verseOfDayServiceProvider);
  return service.fetchVerseOfDay();
});
