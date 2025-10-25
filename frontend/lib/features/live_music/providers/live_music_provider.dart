import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/di/injection.dart';
import '../data/live_music_service.dart';
import '../../../core/models/live_music.dart';

final liveMusicServiceProvider = Provider<LiveMusicService>((ref) {
  return getIt<LiveMusicService>();
});

final liveMusicProvider = FutureProvider<List<LiveMusic>>((ref) async {
  final service = ref.watch(liveMusicServiceProvider);
  return await service.getLiveMusic();
});

final liveMusicProviderFamily = FutureProvider.family<List<LiveMusic>, String>((ref, sort) async {
  final service = ref.watch(liveMusicServiceProvider);
  return await service.getLiveMusic(sort: sort);
});

final featuredLiveMusicProvider = FutureProvider<List<LiveMusic>>((ref) async {
  final service = ref.watch(liveMusicServiceProvider);
  return await service.getFeaturedLiveMusic();
});

final liveMusicSearchProviderFamily = FutureProvider.family<List<LiveMusic>, (String, String)>((ref, params) async {
  final (query, sort) = params;
  final service = ref.watch(liveMusicServiceProvider);
  return await service.searchLiveMusic(query, sort: sort);
});
