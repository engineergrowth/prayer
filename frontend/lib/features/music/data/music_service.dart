import '../../../core/network/api_client.dart';
import '../../../core/models/music.dart';

class MusicService {
  final ApiClient _apiClient;

  MusicService(this._apiClient);

  Future<List<Music>> getMusic({String? sort}) async {
    final response = await _apiClient.getMusic(sort: sort);
    final data = response.data as Map<String, dynamic>;
    final musicList = data['music'] as List;
    return musicList
        .map((json) => Music.fromJson(json as Map<String, dynamic>))
        .toList();
  }

  Future<List<Music>> getFeaturedMusic({String? sort}) async {
    final response = await _apiClient.getFeaturedMusic(sort: sort);
    final data = response.data as Map<String, dynamic>;
    final musicList = data['music'] as List;
    return musicList
        .map((json) => Music.fromJson(json as Map<String, dynamic>))
        .toList();
  }

  Future<Map<String, dynamic>> likeMusic(String musicId) async {
    final response = await _apiClient.likeMusic(musicId);
    return response.data as Map<String, dynamic>;
  }

  Future<Map<String, dynamic>> unlikeMusic(String musicId) async {
    final response = await _apiClient.unlikeMusic(musicId);
    return response.data as Map<String, dynamic>;
  }

  Future<List<Music>> searchMusic(String query, {String? sort}) async {
    final response = await _apiClient.searchMusic(query, sort: sort);
    final data = response.data as Map<String, dynamic>;
    final musicList = data['music'] as List;
    return musicList
        .map((json) => Music.fromJson(json as Map<String, dynamic>))
        .toList();
  }
}
