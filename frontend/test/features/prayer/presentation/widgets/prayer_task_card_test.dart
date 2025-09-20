import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:christ_growth/features/prayer/presentation/widgets/prayer_task_card.dart';
import 'package:christ_growth/core/models/prayer.dart';

void main() {
  group('PrayerTaskCard', () {
    late PrayerRequest testRequest;

    setUp(() {
      testRequest = PrayerRequest(
        id: 'test-id',
        title: 'Test Prayer Request',
        details: 'Please pray for me during this difficult time',
        status: 'ACTIVE',
        isAnswered: false,
        createdAt: DateTime(2024, 1, 1),
        user: User(
          id: 'user-id',
          email: 'test@example.com',
          displayName: 'John D.',
        ),
      );
    });

    testWidgets('displays prayer request information correctly', (WidgetTester tester) async {
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: PrayerTaskCard(
              request: testRequest,
              onCompleted: () {},
              onSkipped: () {},
              skipsRemaining: 5,
            ),
          ),
        ),
      );

      // Should show request information
      expect(find.text('Test Prayer Request'), findsOneWidget);
      expect(find.text('Please pray for me during this difficult time'), findsOneWidget);
      expect(find.text('John D.'), findsOneWidget);
    });

    testWidgets('displays correct buttons', (WidgetTester tester) async {
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: PrayerTaskCard(
              request: testRequest,
              onCompleted: () {},
              onSkipped: () {},
              skipsRemaining: 5,
            ),
          ),
        ),
      );

      // Should show both buttons
      expect(find.text('I Prayed'), findsOneWidget);
      expect(find.text('Skip (5)'), findsOneWidget);
    });

    testWidgets('calls onCompleted when I Prayed button is tapped', (WidgetTester tester) async {
      bool completedCalled = false;

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: PrayerTaskCard(
              request: testRequest,
              onCompleted: () {
                completedCalled = true;
              },
              onSkipped: () {},
              skipsRemaining: 5,
            ),
          ),
        ),
      );

      // Tap I Prayed button
      await tester.tap(find.text('I Prayed'));
      await tester.pump();

      // Should call onCompleted
      expect(completedCalled, isTrue);
    });

    testWidgets('calls onSkipped when Skip button is tapped', (WidgetTester tester) async {
      bool skippedCalled = false;

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: PrayerTaskCard(
              request: testRequest,
              onCompleted: () {},
              onSkipped: () {
                skippedCalled = true;
              },
              skipsRemaining: 5,
            ),
          ),
        ),
      );

      // Tap Skip button
      await tester.tap(find.text('Skip (5)'));
      await tester.pump();

      // Should call onSkipped
      expect(skippedCalled, isTrue);
    });

    testWidgets('displays correct skip count', (WidgetTester tester) async {
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: PrayerTaskCard(
              request: testRequest,
              onCompleted: () {},
              onSkipped: () {},
              skipsRemaining: 3,
            ),
          ),
        ),
      );

      // Should show correct skip count
      expect(find.text('Skip (3)'), findsOneWidget);
    });

    testWidgets('displays correct icons', (WidgetTester tester) async {
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: PrayerTaskCard(
              request: testRequest,
              onCompleted: () {},
              onSkipped: () {},
              skipsRemaining: 5,
            ),
          ),
        ),
      );

      // Should show correct icons
      expect(find.byIcon(Icons.check), findsOneWidget);
      expect(find.byIcon(Icons.skip_next), findsOneWidget);
    });

    testWidgets('formats date correctly', (WidgetTester tester) async {
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: PrayerTaskCard(
              request: testRequest,
              onCompleted: () {},
              onSkipped: () {},
              skipsRemaining: 5,
            ),
          ),
        ),
      );

      // Should show formatted date
      expect(find.textContaining('Jan 1'), findsOneWidget);
    });
  });
}
