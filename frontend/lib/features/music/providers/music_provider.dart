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

final featuredMusicProvider = FutureProvider<List<Music>>((ref) async {
  final service = ref.watch(musicServiceProvider);
  return await service.getFeaturedMusic();
});
