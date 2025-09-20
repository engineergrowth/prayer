import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:christ_growth/features/prayer/presentation/widgets/prayer_need_dialog.dart';

void main() {
  group('PrayerNeedDialog', () {
    testWidgets('displays dialog content correctly', (WidgetTester tester) async {
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: PrayerNeedDialog(
              onYes: () {},
              onNo: () {},
            ),
          ),
        ),
      );

      // Should show dialog content
      expect(find.text('Do you need prayer today?'), findsOneWidget);
      expect(find.text('Yes, I need prayer'), findsOneWidget);
      expect(find.text('No, thank you'), findsOneWidget);
    });

    testWidgets('calls onYes when Yes button is tapped', (WidgetTester tester) async {
      bool yesCalled = false;

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: PrayerNeedDialog(
              onYes: () {
                yesCalled = true;
              },
              onNo: () {},
            ),
          ),
        ),
      );

      // Tap Yes button
      await tester.tap(find.text('Yes, I need prayer'));
      await tester.pump();

      // Should call onYes
      expect(yesCalled, isTrue);
    });

    testWidgets('calls onNo when No button is tapped', (WidgetTester tester) async {
      bool noCalled = false;

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: PrayerNeedDialog(
              onYes: () {},
              onNo: () {
                noCalled = true;
              },
            ),
          ),
        ),
      );

      // Tap No button
      await tester.tap(find.text('No, thank you'));
      await tester.pump();

      // Should call onNo
      expect(noCalled, isTrue);
    });

    testWidgets('displays correct icons', (WidgetTester tester) async {
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: PrayerNeedDialog(
              onYes: () {},
              onNo: () {},
            ),
          ),
        ),
      );

      // Should show heart icons
      expect(find.byIcon(Icons.favorite), findsNWidgets(2));
    });
  });
}
