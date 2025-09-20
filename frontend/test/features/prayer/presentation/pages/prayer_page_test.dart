import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mockito/mockito.dart';
import 'package:mockito/annotations.dart';
import 'package:get_it/get_it.dart';
import 'package:dio/dio.dart';

import 'package:christ_growth/features/prayer/presentation/pages/prayer_page.dart';
import 'package:christ_growth/core/network/api_client.dart';
import 'package:christ_growth/core/models/prayer.dart';
import 'package:christ_growth/core/di/injection.dart';

import 'prayer_page_test.mocks.dart';

@GenerateMocks([ApiClient])
void main() {
  late MockApiClient mockApiClient;
  late GetIt getIt;

  setUp(() {
    mockApiClient = MockApiClient();
    getIt = GetIt.instance;
    
    // Reset GetIt
    if (getIt.isRegistered<ApiClient>()) {
      getIt.unregister<ApiClient>();
    }
    getIt.registerSingleton<ApiClient>(mockApiClient);
  });

  tearDown(() {
    getIt.reset();
  });

  group('PrayerPage', () {
    testWidgets('displays loading state initially', (WidgetTester tester) async {
      // Mock API responses
      when(mockApiClient.getPrayerLimits()).thenAnswer((_) async => 
        Response(
          statusCode: 200,
          data: {
            'prayerLimit': {'limit': 3, 'remaining': 3},
            'requestLimit': {'limit': 3, 'remaining': 3},
            'skipLimit': {'limit': 5, 'remaining': 5},
          },
          requestOptions: RequestOptions(path: ''),
        ));

      when(mockApiClient.getNextPrayerTask()).thenAnswer((_) async => 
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

      await tester.pumpWidget(
        MaterialApp(
          home: PrayerPage(),
        ),
      );

      // Should show loading indicator initially
      expect(find.byType(CircularProgressIndicator), findsOneWidget);
    });

    testWidgets('displays prayer task when available', (WidgetTester tester) async {
      // Mock API responses
      when(mockApiClient.getPrayerLimits()).thenAnswer((_) async => 
        Response(
          statusCode: 200,
          data: {
            'prayerLimit': {'limit': 3, 'remaining': 3},
            'requestLimit': {'limit': 3, 'remaining': 3},
            'skipLimit': {'limit': 5, 'remaining': 5},
          },
          requestOptions: RequestOptions(path: ''),
        ));

      when(mockApiClient.getNextPrayerTask()).thenAnswer((_) async => 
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

      await tester.pumpWidget(
        MaterialApp(
          home: PrayerPage(),
        ),
      );

      // Wait for loading to complete
      await tester.pumpAndSettle();

      // Should show prayer task
      expect(find.text('Test Prayer Request'), findsOneWidget);
      expect(find.text('Please pray for me'), findsOneWidget);
      expect(find.text('John D.'), findsOneWidget);
    });

    testWidgets('displays empty state when no prayer requests available', (WidgetTester tester) async {
      // Mock API responses
      when(mockApiClient.getPrayerLimits()).thenAnswer((_) async => 
        Response(
          statusCode: 200,
          data: {
            'prayerLimit': {'limit': 3, 'remaining': 3},
            'requestLimit': {'limit': 3, 'remaining': 3},
            'skipLimit': {'limit': 5, 'remaining': 5},
          },
          requestOptions: RequestOptions(path: ''),
        ));

      when(mockApiClient.getNextPrayerTask()).thenAnswer((_) async => 
        Response(
          statusCode: 200,
          data: {
            'message': 'No prayer requests available',
            'prayerLimit': {'limit': 3, 'remaining': 3}
          },
          requestOptions: RequestOptions(path: ''),
        ));

      await tester.pumpWidget(
        MaterialApp(
          home: PrayerPage(),
        ),
      );

      // Wait for loading to complete
      await tester.pumpAndSettle();

      // Should show empty state message
      expect(find.text('Prayer requests have been filled!'), findsOneWidget);
      expect(find.text('You can still request prayer below.'), findsOneWidget);
    });

    testWidgets('displays prayer limit reached message', (WidgetTester tester) async {
      // Mock API responses - user has reached prayer limit
      when(mockApiClient.getPrayerLimits()).thenAnswer((_) async => 
        Response(
          statusCode: 200,
          data: {
            'prayerLimit': {'limit': 3, 'remaining': 0},
            'requestLimit': {'limit': 3, 'remaining': 3},
            'skipLimit': {'limit': 5, 'remaining': 5},
          },
          requestOptions: RequestOptions(path: ''),
        ));

      when(mockApiClient.getNextPrayerTask()).thenAnswer((_) async => 
        Response(
          statusCode: 200,
          data: {
            'message': 'Daily prayer limit reached',
            'prayerLimit': {'limit': 3, 'remaining': 0}
          },
          requestOptions: RequestOptions(path: ''),
        ));

      await tester.pumpWidget(
        MaterialApp(
          home: PrayerPage(),
        ),
      );

      // Wait for loading to complete
      await tester.pumpAndSettle();

      // Should show limit reached message
      expect(find.text('You have reached your daily limit of 3 prayers for others.'), findsOneWidget);
      expect(find.text('You can still share your own prayer needs.'), findsOneWidget);
    });

    testWidgets('shows both buttons when limits not reached', (WidgetTester tester) async {
      // Mock API responses
      when(mockApiClient.getPrayerLimits()).thenAnswer((_) async => 
        Response(
          statusCode: 200,
          data: {
            'prayerLimit': {'limit': 3, 'remaining': 3},
            'requestLimit': {'limit': 3, 'remaining': 3},
            'skipLimit': {'limit': 5, 'remaining': 5},
          },
          requestOptions: RequestOptions(path: ''),
        ));

      when(mockApiClient.getNextPrayerTask()).thenAnswer((_) async => 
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

      await tester.pumpWidget(
        MaterialApp(
          home: PrayerPage(),
        ),
      );

      // Wait for loading to complete
      await tester.pumpAndSettle();

      // Should show both buttons
      expect(find.text('Pray for Others'), findsOneWidget);
      expect(find.text('Request Prayer'), findsOneWidget);
    });

    testWidgets('hides Pray for Others button when no requests available', (WidgetTester tester) async {
      // Mock API responses - no requests available
      when(mockApiClient.getPrayerLimits()).thenAnswer((_) async => 
        Response(
          statusCode: 200,
          data: {
            'prayerLimit': {'limit': 3, 'remaining': 3},
            'requestLimit': {'limit': 3, 'remaining': 3},
            'skipLimit': {'limit': 5, 'remaining': 5},
          },
          requestOptions: RequestOptions(path: ''),
        ));

      when(mockApiClient.getNextPrayerTask()).thenAnswer((_) async => 
        Response(
          statusCode: 200,
          data: {
            'message': 'No prayer requests available',
            'prayerLimit': {'limit': 3, 'remaining': 3}
          },
          requestOptions: RequestOptions(path: ''),
        ));

      await tester.pumpWidget(
        MaterialApp(
          home: PrayerPage(),
        ),
      );

      // Wait for loading to complete
      await tester.pumpAndSettle();

      // Should hide Pray for Others button but show Request Prayer button
      expect(find.text('Pray for Others'), findsNothing);
      expect(find.text('Request Prayer'), findsOneWidget);
    });

    testWidgets('hides Request Prayer button when request limit reached', (WidgetTester tester) async {
      // Mock API responses - request limit reached
      when(mockApiClient.getPrayerLimits()).thenAnswer((_) async => 
        Response(
          statusCode: 200,
          data: {
            'prayerLimit': {'limit': 3, 'remaining': 3},
            'requestLimit': {'limit': 3, 'remaining': 0},
            'skipLimit': {'limit': 5, 'remaining': 5},
          },
          requestOptions: RequestOptions(path: ''),
        ));

      when(mockApiClient.getNextPrayerTask()).thenAnswer((_) async => 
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

      await tester.pumpWidget(
        MaterialApp(
          home: PrayerPage(),
        ),
      );

      // Wait for loading to complete
      await tester.pumpAndSettle();

      // Should show Pray for Others button but hide Request Prayer button
      expect(find.text('Pray for Others'), findsOneWidget);
      expect(find.text('Request Prayer'), findsNothing);
    });

    testWidgets('shows encouraging message when both limits reached', (WidgetTester tester) async {
      // Mock API responses - both limits reached
      when(mockApiClient.getPrayerLimits()).thenAnswer((_) async => 
        Response(
          statusCode: 200,
          data: {
            'prayerLimit': {'limit': 3, 'remaining': 0},
            'requestLimit': {'limit': 3, 'remaining': 0},
            'skipLimit': {'limit': 5, 'remaining': 5},
          },
          requestOptions: RequestOptions(path: ''),
        ));

      when(mockApiClient.getNextPrayerTask()).thenAnswer((_) async => 
        Response(
          statusCode: 200,
          data: {
            'message': 'Daily prayer limit reached',
            'prayerLimit': {'limit': 3, 'remaining': 0}
          },
          requestOptions: RequestOptions(path: ''),
        ));

      await tester.pumpWidget(
        MaterialApp(
          home: PrayerPage(),
        ),
      );

      // Wait for loading to complete
      await tester.pumpAndSettle();

      // Should show encouraging message and hide both buttons
      expect(find.text('Thank you for your faithfulness today!'), findsOneWidget);
      expect(find.text('You have blessed others with your prayers and shared your own needs.'), findsOneWidget);
      expect(find.text('Pray for Others'), findsNothing);
      expect(find.text('Request Prayer'), findsNothing);
    });
  });
}
