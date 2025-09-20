import 'package:flutter_test/flutter_test.dart';

// Import all test files
import 'features/prayer/presentation/pages/prayer_page_test.dart';
import 'features/prayer/presentation/widgets/prayer_request_dialog_test.dart';
import 'features/prayer/presentation/widgets/prayer_need_dialog_test.dart';
import 'features/prayer/presentation/widgets/prayer_task_card_test.dart';
import 'features/prayer/presentation/widgets/prayer_request_card_test.dart';
import 'core/network/api_client_test.dart';
import 'core/models/prayer_test.dart';

void main() {
  group('Christ Growth Prayer System Tests', () {
    group('Prayer Page Tests', () {
      // prayer_page_test.dart tests will run here
    });
    
    group('Prayer Widget Tests', () {
      // prayer_request_dialog_test.dart tests will run here
      // prayer_need_dialog_test.dart tests will run here
      // prayer_task_card_test.dart tests will run here
      // prayer_request_card_test.dart tests will run here
    });
    
    group('API Client Tests', () {
      // api_client_test.dart tests will run here
    });
    
    group('Model Tests', () {
      // prayer_test.dart tests will run here
    });
  });
}
