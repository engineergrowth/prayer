# Christ Growth - Testing Guide

## Overview

This document outlines the comprehensive test suite for the Christ Growth prayer system. The tests cover all major functionality including prayer requests, daily limits, UI states, and API interactions.

## Test Structure

```
frontend/test/
├── features/
│   └── prayer/
│       └── presentation/
│           ├── pages/
│           │   └── prayer_page_test.dart
│           └── widgets/
│               ├── prayer_request_dialog_test.dart
│               ├── prayer_need_dialog_test.dart
│               ├── prayer_task_card_test.dart
│               └── prayer_request_card_test.dart
├── core/
│   ├── network/
│   │   └── api_client_test.dart
│   └── models/
│       └── prayer_test.dart
├── test_runner.dart
└── widget_test.dart
```

## Test Categories

### 1. Prayer Page Tests (`prayer_page_test.dart`)

Tests the main prayer page functionality:

- **Loading States**: Verifies loading indicators display correctly
- **Prayer Task Display**: Tests prayer task rendering when available
- **Empty States**: Tests UI when no prayer requests are available
- **Daily Limits**: Tests prayer limit reached messages
- **Button Visibility**: Tests conditional button display based on limits
- **Status Messages**: Tests encouraging messages for different states

**Key Test Cases:**
- Displays loading state initially
- Shows prayer task when available
- Displays empty state when no requests available
- Shows prayer limit reached message
- Hides/shows buttons based on limits and availability
- Shows encouraging message when both limits reached

### 2. Prayer Widget Tests

#### Prayer Request Dialog (`prayer_request_dialog_test.dart`)
- Form field validation
- Submit functionality with valid/invalid data
- Cancel functionality
- Input trimming

#### Prayer Need Dialog (`prayer_need_dialog_test.dart`)
- Dialog content display
- Yes/No button functionality
- Icon display

#### Prayer Task Card (`prayer_task_card_test.dart`)
- Prayer request information display
- Button functionality (I Prayed, Skip)
- Skip count display
- Icon display
- Date formatting

#### Prayer Request Card (`prayer_request_card_test.dart`)
- Active vs answered request display
- View Messages button visibility
- Status color coding
- Message count display
- Date formatting

### 3. API Client Tests (`api_client_test.dart`)

Tests all API interactions:

- **getNextPrayerTask**: Tests prayer task retrieval
- **getPrayerRequests**: Tests prayer requests list
- **createPrayerRequest**: Tests prayer request creation
- **completePrayerMatch**: Tests prayer completion
- **skipPrayerRequest**: Tests prayer skipping
- **getPrayerLimits**: Tests limit retrieval
- **getPrayerMessages**: Tests message retrieval

**Key Test Cases:**
- Returns prayer task when available
- Returns no tasks message when none available
- Creates prayer request successfully
- Completes prayer match with message
- Skips prayer request and updates count
- Retrieves prayer limits correctly
- Retrieves prayer messages correctly

### 4. Model Tests (`prayer_test.dart`)

Tests data model serialization/deserialization:

- **PrayerRequest**: JSON conversion, nullable fields
- **PrayerMessage**: JSON conversion, nested objects
- **User**: JSON conversion, display name handling
- **CreatePrayerRequest**: JSON conversion for API calls

**Key Test Cases:**
- Creates models from JSON correctly
- Converts models to JSON correctly
- Handles nullable fields properly
- Manages nested object relationships

## Running Tests

### Run All Tests
```bash
cd frontend
flutter test
```

### Run Specific Test Files
```bash
# Run prayer page tests
flutter test test/features/prayer/presentation/pages/prayer_page_test.dart

# Run widget tests
flutter test test/features/prayer/presentation/widgets/

# Run API client tests
flutter test test/core/network/api_client_test.dart

# Run model tests
flutter test test/core/models/prayer_test.dart
```

### Run Tests with Coverage
```bash
flutter test --coverage
genhtml coverage/lcov.info -o coverage/html
open coverage/html/index.html
```

## Test Dependencies

The test suite uses the following packages:

- `flutter_test`: Core Flutter testing framework
- `mockito`: Mocking framework for API client tests
- `get_it`: Dependency injection for test setup

## Mocking Strategy

### API Client Mocking
- Uses `@GenerateMocks([ApiClient])` to create mock API client
- Mocks HTTP responses with realistic data structures
- Tests both success and error scenarios

### Widget Testing
- Uses `MaterialApp` wrapper for widget tests
- Tests user interactions (taps, form input)
- Verifies UI state changes

## Test Data

### Sample Prayer Request
```json
{
  "id": "request-1",
  "title": "Test Prayer Request",
  "details": "Please pray for me",
  "status": "ACTIVE",
  "isAnswered": false,
  "createdAt": "2024-01-01T00:00:00Z",
  "user": {
    "displayName": "John D."
  }
}
```

### Sample API Response
```json
{
  "prayerLimit": {"limit": 3, "remaining": 2},
  "requestLimit": {"limit": 3, "remaining": 1},
  "skipLimit": {"limit": 5, "remaining": 4}
}
```

## Coverage Goals

- **Widget Tests**: 90%+ coverage for prayer UI components
- **API Client Tests**: 100% coverage for all API methods
- **Model Tests**: 100% coverage for JSON serialization
- **Integration Tests**: 80%+ coverage for user flows

## Continuous Integration

Tests should be run on:
- Every pull request
- Every commit to main branch
- Before deployment

## Test Maintenance

### Adding New Tests
1. Follow existing naming conventions
2. Use descriptive test names
3. Include both positive and negative test cases
4. Mock external dependencies
5. Test edge cases and error conditions

### Updating Tests
1. Update tests when changing functionality
2. Maintain test data consistency
3. Update mocks when API changes
4. Keep test coverage above minimum thresholds

## Troubleshooting

### Common Issues
1. **Mock not working**: Ensure `@GenerateMocks` annotation is used
2. **Widget not found**: Check widget tree structure in tests
3. **Async test failures**: Use `await tester.pumpAndSettle()`
4. **GetIt errors**: Reset GetIt in `setUp()` and `tearDown()`

### Debug Tips
1. Use `print()` statements in tests for debugging
2. Check widget tree with `tester.binding.debugDumpApp()`
3. Verify mock calls with `verify()` and `verifyNever()`
4. Use `expectLater()` for async expectations
