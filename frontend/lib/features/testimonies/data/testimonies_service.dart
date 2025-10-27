import '../../../core/network/api_client.dart';
import '../../../core/models/testimony.dart';

class TestimoniesService {
  final ApiClient _apiClient;

  TestimoniesService(this._apiClient);

  Future<List<Testimony>> getTestimonies() async {
    final response = await _apiClient.getTestimonies();
    final data = response.data as Map<String, dynamic>;
    final testimoniesList = data['testimonies'] as List;
    return testimoniesList
        .map((json) {
          final testimonyJson = json as Map<String, dynamic>;
          return Testimony.fromJson({
            ...testimonyJson,
            'counts': {
              'likes': testimonyJson['likeCount'] ?? 0,
              'comments': testimonyJson['commentCount'] ?? 0,
            },
          });
        })
        .toList();
  }

  Future<TestimonyWithDetails> getTestimony(String testimonyId) async {
    final response = await _apiClient.getTestimony(testimonyId);
    final data = response.data['testimony'] as Map<String, dynamic>;
    return TestimonyWithDetails.fromJson({
      ...data,
      'comments': data['comments'] ?? [],
      'counts': {
        'likes': data['likeCount'] ?? 0,
        'comments': data['commentCount'] ?? 0,
      },
    });
  }

  Future<Map<String, dynamic>> likeTestimony(String testimonyId) async {
    final response = await _apiClient.likeTestimony(testimonyId);
    return response.data as Map<String, dynamic>;
  }

  Future<Map<String, dynamic>> unlikeTestimony(String testimonyId) async {
    final response = await _apiClient.unlikeTestimony(testimonyId);
    return response.data as Map<String, dynamic>;
  }

  Future<void> postComment(String testimonyId, String content) async {
    await _apiClient.postComment(testimonyId, content);
  }
}
