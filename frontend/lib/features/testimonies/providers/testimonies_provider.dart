import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/di/injection.dart';
import '../data/testimonies_service.dart';
import '../../../core/models/testimony.dart';

final testimoniesServiceProvider = Provider<TestimoniesService>((ref) {
  return getIt<TestimoniesService>();
});

// Provider for all testimonies
final testimoniesProvider = FutureProvider<List<Testimony>>((ref) async {
  final service = ref.watch(testimoniesServiceProvider);
  return await service.getTestimonies();
});

// Provider for a specific testimony with details
final testimonyDetailsProvider =
    FutureProvider.family<TestimonyWithDetails, String>((ref, testimonyId) async {
  final service = ref.watch(testimoniesServiceProvider);
  return await service.getTestimony(testimonyId);
});
