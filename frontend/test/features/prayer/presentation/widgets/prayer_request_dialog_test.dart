import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:christ_growth/features/prayer/presentation/widgets/prayer_request_dialog.dart';

void main() {
  group('PrayerRequestDialog', () {
    testWidgets('displays form fields correctly', (WidgetTester tester) async {
      bool submitted = false;
      bool cancelled = false;

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: PrayerRequestDialog(
              onSubmit: (title, details) {
                submitted = true;
              },
              onCancel: () {
                cancelled = true;
              },
            ),
          ),
        ),
      );

      // Should show form fields
      expect(find.byType(TextFormField), findsNWidgets(2));
      expect(find.text('Title'), findsOneWidget);
      expect(find.text('Details'), findsOneWidget);
      expect(find.text('Submit'), findsOneWidget);
      expect(find.text('Cancel'), findsOneWidget);
    });

    testWidgets('validates required fields', (WidgetTester tester) async {
      bool submitted = false;

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: PrayerRequestDialog(
              onSubmit: (title, details) {
                submitted = true;
              },
              onCancel: () {},
            ),
          ),
        ),
      );

      // Try to submit without filling fields
      await tester.tap(find.text('Submit'));
      await tester.pump();

      // Should show validation errors
      expect(find.text('Please enter a title'), findsOneWidget);
      expect(find.text('Please enter details'), findsOneWidget);
      expect(submitted, isFalse);
    });

    testWidgets('submits with valid data', (WidgetTester tester) async {
      String? submittedTitle;
      String? submittedDetails;

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: PrayerRequestDialog(
              onSubmit: (title, details) {
                submittedTitle = title;
                submittedDetails = details;
              },
              onCancel: () {},
            ),
          ),
        ),
      );

      // Fill in the form
      await tester.enterText(find.byType(TextFormField).at(0), 'Test Title');
      await tester.enterText(find.byType(TextFormField).at(1), 'Test Details');

      // Submit
      await tester.tap(find.text('Submit'));
      await tester.pump();

      // Should call onSubmit with correct data
      expect(submittedTitle, equals('Test Title'));
      expect(submittedDetails, equals('Test Details'));
    });

    testWidgets('calls onCancel when cancel button is tapped', (WidgetTester tester) async {
      bool cancelled = false;

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: PrayerRequestDialog(
              onSubmit: (title, details) {},
              onCancel: () {
                cancelled = true;
              },
            ),
          ),
        ),
      );

      // Tap cancel
      await tester.tap(find.text('Cancel'));
      await tester.pump();

      // Should call onCancel
      expect(cancelled, isTrue);
    });

    testWidgets('trims whitespace from input', (WidgetTester tester) async {
      String? submittedTitle;
      String? submittedDetails;

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: PrayerRequestDialog(
              onSubmit: (title, details) {
                submittedTitle = title;
                submittedDetails = details;
              },
              onCancel: () {},
            ),
          ),
        ),
      );

      // Fill in the form with whitespace
      await tester.enterText(find.byType(TextFormField).at(0), '  Test Title  ');
      await tester.enterText(find.byType(TextFormField).at(1), '  Test Details  ');

      // Submit
      await tester.tap(find.text('Submit'));
      await tester.pump();

      // Should trim whitespace
      expect(submittedTitle, equals('Test Title'));
      expect(submittedDetails, equals('Test Details'));
    });
  });
}
