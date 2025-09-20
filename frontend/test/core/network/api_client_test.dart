import 'package:flutter_test/flutter_test.dart';
import 'package:mockito/mockito.dart';
import 'package:mockito/annotations.dart';
import 'package:dio/dio.dart';
import 'package:get_it/get_it.dart';

import 'package:christ_growth/core/network/api_client.dart';
import 'package:christ_growth/core/models/prayer.dart';

import 'api_client_test.mocks.dart';

@GenerateMocks([Dio])
void main() {
  late ApiClient apiClient;
  late MockDio mockDio;
  late GetIt getIt;

  setUp(() {
    mockDio = MockDio();
    getIt = GetIt.instance;
    
    // Reset GetIt
    if (getIt.isRegistered<Dio>()) {
      getIt.unregister<Dio>();
    }
    getIt.registerSingleton<Dio>(mockDio);
    
    apiClient = ApiClient();
  });

  tearDown(() {
    getIt.reset();
  });

  group('ApiClient', () {
    group('getNextPrayerTask', () {
      test('returns prayer task when available', () async {
        // Arrange
        when(mockDio.get('/api/prayer/tasks/next')).thenAnswer((_) async => 
          Response(
            statusCode: 200,
            data: {
              'match': {
                'id': 'match-1',
                'request': {
                  'id': 'request-1',
                  'title': 'Test Prayer Request',
                  'details': 'Please pray for me',
                  'status': 'ACTIVE',
                  'isAnswered': false,
                  'createdAt': '2024-01-01T00:00:00Z',
                  'user': {'displayName': 'John D.'}
                }
              }
            },
            requestOptions: RequestOptions(path: ''),
          ));

        // Act
        final response = await apiClient.getNextPrayerTask();

        // Assert
        expect(response.statusCode, equals(200));
        expect(response.data['match']['request']['title'], equals('Test Prayer Request'));
        verify(mockDio.get('/api/prayer/tasks/next')).called(1);
      });

      test('returns no tasks message when none available', () async {
        // Arrange
        when(mockDio.get('/api/prayer/tasks/next')).thenAnswer((_) async => 
          Response(
            statusCode: 200,
            data: {
              'message': 'No prayer requests available',
              'prayerLimit': {'limit': 3, 'remaining': 3}
            },
            requestOptions: RequestOptions(path: ''),
          ));

        // Act
        final response = await apiClient.getNextPrayerTask();

        // Assert
        expect(response.statusCode, equals(200));
        expect(response.data['message'], equals('No prayer requests available'));
        verify(mockDio.get('/api/prayer/tasks/next')).called(1);
      });
    });

    group('getPrayerRequests', () {
      test('returns prayer requests list', () async {
        // Arrange
        when(mockDio.get('/api/prayer/requests')).thenAnswer((_) async => 
          Response(
            statusCode: 200,
            data: {
              'requests': [
                {
                  'id': 'request-1',
                  'title': 'Test Request 1',
                  'details': 'Details 1',
                  'status': 'ACTIVE',
                  'isAnswered': false,
                  'createdAt': '2024-01-01T00:00:00Z',
                  'user': {'displayName': 'John D.'}
                },
                {
                  'id': 'request-2',
                  'title': 'Test Request 2',
                  'details': 'Details 2',
                  'status': 'ACTIVE',
                  'isAnswered': true,
                  'createdAt': '2024-01-02T00:00:00Z',
                  'user': {'displayName': 'Jane S.'}
                }
              ]
            },
            requestOptions: RequestOptions(path: ''),
          ));

        // Act
        final response = await apiClient.getPrayerRequests();

        // Assert
        expect(response.statusCode, equals(200));
        expect(response.data['requests'], isA<List>());
        expect(response.data['requests'].length, equals(2));
        verify(mockDio.get('/api/prayer/requests')).called(1);
      });
    });

    group('createPrayerRequest', () {
      test('creates prayer request successfully', () async {
        // Arrange
        when(mockDio.post('/api/prayer/requests', data: anyNamed('data'))).thenAnswer((_) async => 
          Response(
            statusCode: 201,
            data: {
              'request': {
                'id': 'new-request-1',
                'title': 'New Request',
                'details': 'New Details',
                'status': 'ACTIVE',
                'isAnswered': false,
                'createdAt': '2024-01-01T00:00:00Z',
                'user': {'displayName': 'John D.'}
              }
            },
            requestOptions: RequestOptions(path: ''),
          ));

        // Act
        final response = await apiClient.createPrayerRequest('New Request', 'New Details');

        // Assert
        expect(response.statusCode, equals(201));
        expect(response.data['request']['title'], equals('New Request'));
        verify(mockDio.post('/api/prayer/requests', data: {
          'title': 'New Request',
          'details': 'New Details'
        })).called(1);
      });
    });

    group('completePrayerMatch', () {
      test('completes prayer match successfully', () async {
        // Arrange
        when(mockDio.post('/api/prayer/matches/match-1/complete', data: anyNamed('data'))).thenAnswer((_) async => 
          Response(
            statusCode: 200,
            data: {'success': true},
            requestOptions: RequestOptions(path: ''),
          ));

        // Act
        final response = await apiClient.completePrayerMatch('match-1', 'Prayer message');

        // Assert
        expect(response.statusCode, equals(200));
        expect(response.data['success'], isTrue);
        verify(mockDio.post('/api/prayer/matches/match-1/complete', data: {
          'message': 'Prayer message'
        })).called(1);
      });
    });

    group('skipPrayerRequest', () {
      test('skips prayer request successfully', () async {
        // Arrange
        when(mockDio.post('/api/prayer/skip', data: anyNamed('data'))).thenAnswer((_) async => 
          Response(
            statusCode: 200,
            data: {
              'success': true,
              'skipsRemaining': 4
            },
            requestOptions: RequestOptions(path: ''),
          ));

        // Act
        final response = await apiClient.skipPrayerRequest('request-1');

        // Assert
        expect(response.statusCode, equals(200));
        expect(response.data['skipsRemaining'], equals(4));
        verify(mockDio.post('/api/prayer/skip', data: {
          'requestId': 'request-1'
        })).called(1);
      });
    });

    group('getPrayerLimits', () {
      test('returns prayer limits successfully', () async {
        // Arrange
        when(mockDio.get('/api/prayer/limits')).thenAnswer((_) async => 
          Response(
            statusCode: 200,
            data: {
              'prayerLimit': {'limit': 3, 'remaining': 2},
              'requestLimit': {'limit': 3, 'remaining': 1},
              'skipLimit': {'limit': 5, 'remaining': 4}
            },
            requestOptions: RequestOptions(path: ''),
          ));

        // Act
        final response = await apiClient.getPrayerLimits();

        // Assert
        expect(response.statusCode, equals(200));
        expect(response.data['prayerLimit']['remaining'], equals(2));
        expect(response.data['requestLimit']['remaining'], equals(1));
        expect(response.data['skipLimit']['remaining'], equals(4));
        verify(mockDio.get('/api/prayer/limits')).called(1);
      });
    });

    group('getPrayerMessages', () {
      test('returns prayer messages successfully', () async {
        // Arrange
        when(mockDio.get('/api/prayer/requests/messages')).thenAnswer((_) async => 
          Response(
            statusCode: 200,
            data: {
              'messages': [
                {
                  'id': 'message-1',
                  'message': 'Praying for you!',
                  'createdAt': '2024-01-01T00:00:00Z',
                  'match': {
                    'request': {
                      'title': 'Test Request',
                      'user': {'displayName': 'John D.'}
                    }
                  }
                }
              ]
            },
            requestOptions: RequestOptions(path: ''),
          ));

        // Act
        final response = await apiClient.getPrayerMessages();

        // Assert
        expect(response.statusCode, equals(200));
        expect(response.data['messages'], isA<List>());
        expect(response.data['messages'].length, equals(1));
        verify(mockDio.get('/api/prayer/requests/messages')).called(1);
      });
    });
  });
}
