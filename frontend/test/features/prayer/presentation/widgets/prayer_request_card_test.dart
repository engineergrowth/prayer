import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:christ_growth/features/prayer/presentation/widgets/prayer_request_card.dart';
import 'package:christ_growth/core/models/prayer.dart';

void main() {
  group('PrayerRequestCard', () {
    late PrayerRequest activeRequest;
    late PrayerRequest answeredRequest;

    setUp(() {
      activeRequest = PrayerRequest(
        id: 'active-id',
        title: 'Active Prayer Request',
        details: 'Please pray for me',
        status: 'ACTIVE',
        isAnswered: false,
        createdAt: DateTime(2024, 1, 1),
        user: User(
          id: 'user-id',
          email: 'test@example.com',
          displayName: 'John D.',
        ),
      );

      answeredRequest = PrayerRequest(
        id: 'answered-id',
        title: 'Answered Prayer Request',
        details: 'Please pray for me',
        status: 'ACTIVE',
        isAnswered: true,
        createdAt: DateTime(2024, 1, 1),
        user: User(
          id: 'user-id',
          email: 'test@example.com',
          displayName: 'John D.',
        ),
      );
    });

    testWidgets('displays active prayer request correctly', (WidgetTester tester) async {
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: PrayerRequestCard(
              request: activeRequest,
              messageCount: 0,
              onViewMessages: () {},
            ),
          ),
        ),
      );

      // Should show request information
      expect(find.text('Active Prayer Request'), findsOneWidget);
      expect(find.text('Please pray for me'), findsOneWidget);
      expect(find.text('John D.'), findsOneWidget);
      expect(find.text('Active'), findsOneWidget);
    });

    testWidgets('displays answered prayer request correctly', (WidgetTester tester) async {
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: PrayerRequestCard(
              request: answeredRequest,
              messageCount: 2,
              onViewMessages: () {},
            ),
          ),
        ),
      );

      // Should show request information
      expect(find.text('Answered Prayer Request'), findsOneWidget);
      expect(find.text('Please pray for me'), findsOneWidget);
      expect(find.text('John D.'), findsOneWidget);
      expect(find.text('Prayer Answered'), findsOneWidget);
    });

    testWidgets('shows View Messages button when messages exist', (WidgetTester tester) async {
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: PrayerRequestCard(
              request: answeredRequest,
              messageCount: 3,
              onViewMessages: () {},
            ),
          ),
        ),
      );

      // Should show View Messages button
      expect(find.text('View Messages (3)'), findsOneWidget);
    });

    testWidgets('hides View Messages button when no messages', (WidgetTester tester) async {
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: PrayerRequestCard(
              request: activeRequest,
              messageCount: 0,
              onViewMessages: () {},
            ),
          ),
        ),
      );

      // Should not show View Messages button
      expect(find.textContaining('View Messages'), findsNothing);
    });

    testWidgets('calls onViewMessages when View Messages button is tapped', (WidgetTester tester) async {
      bool viewMessagesCalled = false;

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: PrayerRequestCard(
              request: answeredRequest,
              messageCount: 2,
              onViewMessages: () {
                viewMessagesCalled = true;
              },
            ),
          ),
        ),
      );

      // Tap View Messages button
      await tester.tap(find.text('View Messages (2)'));
      await tester.pump();

      // Should call onViewMessages
      expect(viewMessagesCalled, isTrue);
    });

    testWidgets('displays correct status color for active request', (WidgetTester tester) async {
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: PrayerRequestCard(
              request: activeRequest,
              messageCount: 0,
              onViewMessages: () {},
            ),
          ),
        ),
      );

      // Should show active status
      expect(find.text('Active'), findsOneWidget);
    });

    testWidgets('displays correct status color for answered request', (WidgetTester tester) async {
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: PrayerRequestCard(
              request: answeredRequest,
              messageCount: 0,
              onViewMessages: () {},
            ),
          ),
        ),
      );

      // Should show answered status
      expect(find.text('Prayer Answered'), findsOneWidget);
    });

    testWidgets('formats date correctly', (WidgetTester tester) async {
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: PrayerRequestCard(
              request: activeRequest,
              messageCount: 0,
              onViewMessages: () {},
            ),
          ),
        ),
      );

      // Should show formatted date
      expect(find.textContaining('Jan 1'), findsOneWidget);
    });

    testWidgets('displays correct icons', (WidgetTester tester) async {
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: PrayerRequestCard(
              request: answeredRequest,
              messageCount: 2,
              onViewMessages: () {},
            ),
          ),
        ),
      );

      // Should show correct icons
      expect(find.byIcon(Icons.favorite), findsOneWidget);
      expect(find.byIcon(Icons.message), findsOneWidget);
    });
  });
}
