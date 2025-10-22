import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/di/injection.dart';
import '../data/music_service.dart';
import '../../../core/models/music.dart';

final musicServiceProvider = Provider<MusicService>((ref) {
  return getIt<MusicService>();
});

final musicProvider = FutureProvider<List<Music>>((ref) async {
  final service = ref.watch(musicServiceProvider);
  return await service.getMusic();
});

final musicProviderFamily = FutureProvider.family<List<Music>, String>((ref, sort) async {
  final service = ref.watch(musicServiceProvider);
  return await service.getMusic(sort: sort);
});

final featuredMusicProvider = FutureProvider<List<Music>>((ref) async {
  final service = ref.watch(musicServiceProvider);
  return await service.getFeaturedMusic();
});

final musicSearchProviderFamily = FutureProvider.family<List<Music>, (String, String)>((ref, params) async {
  final (query, sort) = params;
  final service = ref.watch(musicServiceProvider);
  return await service.searchMusic(query, sort: sort);
});
