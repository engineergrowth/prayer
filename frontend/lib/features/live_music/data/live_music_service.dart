import '../../../core/network/api_client.dart';
import '../../../core/models/live_music.dart';

class LiveMusicService {
  final ApiClient _apiClient;

  LiveMusicService(this._apiClient);

  Future<List<LiveMusic>> getLiveMusic({String? sort}) async {
    final response = await _apiClient.getLiveMusic(sort: sort);
    final data = response.data as Map<String, dynamic>;
    final musicList = data['music'] as List;
    return musicList
        .map((json) => LiveMusic.fromJson(json as Map<String, dynamic>))
        .toList();
  }

  Future<List<LiveMusic>> getFeaturedLiveMusic({String? sort}) async {
    final response = await _apiClient.getFeaturedLiveMusic(sort: sort);
    final data = response.data as Map<String, dynamic>;
    final musicList = data['music'] as List;
    return musicList
        .map((json) => LiveMusic.fromJson(json as Map<String, dynamic>))
        .toList();
  }

  Future<Map<String, dynamic>> likeLiveMusic(String musicId) async {
    final response = await _apiClient.likeLiveMusic(musicId);
    return response.data as Map<String, dynamic>;
  }

  Future<Map<String, dynamic>> unlikeLiveMusic(String musicId) async {
    final response = await _apiClient.unlikeLiveMusic(musicId);
    return response.data as Map<String, dynamic>;
  }

  Future<List<LiveMusic>> searchLiveMusic(String query, {String? sort}) async {
    final response = await _apiClient.searchLiveMusic(query, sort: sort);
    final data = response.data as Map<String, dynamic>;
    final musicList = data['music'] as List;
    return musicList
        .map((json) => LiveMusic.fromJson(json as Map<String, dynamic>))
        .toList();
  }
}
