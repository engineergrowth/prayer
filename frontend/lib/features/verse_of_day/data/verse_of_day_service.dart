import '../../../core/models/verse_of_day.dart';
import '../../../core/network/api_client.dart';

class VerseOfDayService {
  final ApiClient _apiClient;

  VerseOfDayService(this._apiClient);

  Future<VerseOfDay> fetchVerseOfDay() async {
    final response = await _apiClient.getVerseOfDay();
    return VerseOfDay.fromJson(response.data as Map<String, dynamic>);
  }
}
