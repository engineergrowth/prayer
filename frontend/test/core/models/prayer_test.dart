import 'package:flutter_test/flutter_test.dart';
import 'package:christ_growth/core/models/prayer.dart';

void main() {
  group('PrayerRequest', () {
    test('creates PrayerRequest from JSON correctly', () {
      // Arrange
      final json = {
        'id': 'request-1',
        'title': 'Test Prayer Request',
        'details': 'Please pray for me',
        'status': 'ACTIVE',
        'isAnswered': false,
        'createdAt': '2024-01-01T00:00:00Z',
        'user': {
          'id': 'user-1',
          'email': 'test@example.com',
          'displayName': 'John D.'
        }
      };

      // Act
      final request = PrayerRequest.fromJson(json);

      // Assert
      expect(request.id, equals('request-1'));
      expect(request.title, equals('Test Prayer Request'));
      expect(request.details, equals('Please pray for me'));
      expect(request.status, equals('ACTIVE'));
      expect(request.isAnswered, equals(false));
      expect(request.createdAt, equals(DateTime.parse('2024-01-01T00:00:00Z')));
      expect(request.user.displayName, equals('John D.'));
    });

    test('converts PrayerRequest to JSON correctly', () {
      // Arrange
      final request = PrayerRequest(
        id: 'request-1',
        title: 'Test Prayer Request',
        details: 'Please pray for me',
        status: 'ACTIVE',
        isAnswered: false,
        createdAt: DateTime.parse('2024-01-01T00:00:00Z'),
        user: User(
          id: 'user-1',
          email: 'test@example.com',
          displayName: 'John D.',
        ),
      );

      // Act
      final json = request.toJson();

      // Assert
      expect(json['id'], equals('request-1'));
      expect(json['title'], equals('Test Prayer Request'));
      expect(json['details'], equals('Please pray for me'));
      expect(json['status'], equals('ACTIVE'));
      expect(json['isAnswered'], equals(false));
      expect(json['createdAt'], equals('2024-01-01T00:00:00.000Z'));
      expect(json['user']['displayName'], equals('John D.'));
    });

    test('handles nullable isAnswered field', () {
      // Arrange
      final json = {
        'id': 'request-1',
        'title': 'Test Prayer Request',
        'details': 'Please pray for me',
        'status': 'ACTIVE',
        'isAnswered': null,
        'createdAt': '2024-01-01T00:00:00Z',
        'user': {
          'id': 'user-1',
          'email': 'test@example.com',
          'displayName': 'John D.'
        }
      };

      // Act
      final request = PrayerRequest.fromJson(json);

      // Assert
      expect(request.isAnswered, isNull);
    });
  });

  group('PrayerMessage', () {
    test('creates PrayerMessage from JSON correctly', () {
      // Arrange
      final json = {
        'id': 'message-1',
        'message': 'Praying for you!',
        'createdAt': '2024-01-01T00:00:00Z',
        'match': {
          'request': {
            'title': 'Test Request',
            'user': {
              'displayName': 'John D.'
            }
          }
        }
      };

      // Act
      final message = PrayerMessage.fromJson(json);

      // Assert
      expect(message.id, equals('message-1'));
      expect(message.message, equals('Praying for you!'));
      expect(message.createdAt, equals(DateTime.parse('2024-01-01T00:00:00Z')));
      expect(message.match.request.title, equals('Test Request'));
      expect(message.match.request.user.displayName, equals('John D.'));
    });

    test('converts PrayerMessage to JSON correctly', () {
      // Arrange
      final message = PrayerMessage(
        id: 'message-1',
        message: 'Praying for you!',
        createdAt: DateTime.parse('2024-01-01T00:00:00Z'),
        match: PrayerMatch(
          id: 'match-1',
          request: PrayerRequest(
            id: 'request-1',
            title: 'Test Request',
            details: 'Details',
            status: 'ACTIVE',
            isAnswered: false,
            createdAt: DateTime.parse('2024-01-01T00:00:00Z'),
            user: User(
              id: 'user-1',
              email: 'test@example.com',
              displayName: 'John D.',
            ),
          ),
          intercessorUserId: 'intercessor-1',
          status: 'COMPLETED',
          createdAt: DateTime.parse('2024-01-01T00:00:00Z'),
          completedAt: DateTime.parse('2024-01-01T01:00:00Z'),
          message: 'Praying for you!',
        ),
      );

      // Act
      final json = message.toJson();

      // Assert
      expect(json['id'], equals('message-1'));
      expect(json['message'], equals('Praying for you!'));
      expect(json['createdAt'], equals('2024-01-01T00:00:00.000Z'));
      expect(json['match']['request']['title'], equals('Test Request'));
    });
  });

  group('User', () {
    test('creates User from JSON correctly', () {
      // Arrange
      final json = {
        'id': 'user-1',
        'email': 'test@example.com',
        'displayName': 'John D.'
      };

      // Act
      final user = User.fromJson(json);

      // Assert
      expect(user.id, equals('user-1'));
      expect(user.email, equals('test@example.com'));
      expect(user.displayName, equals('John D.'));
    });

    test('converts User to JSON correctly', () {
      // Arrange
      final user = User(
        id: 'user-1',
        email: 'test@example.com',
        displayName: 'John D.',
      );

      // Act
      final json = user.toJson();

      // Assert
      expect(json['id'], equals('user-1'));
      expect(json['email'], equals('test@example.com'));
      expect(json['displayName'], equals('John D.'));
    });
  });

  group('CreatePrayerRequest', () {
    test('creates CreatePrayerRequest from JSON correctly', () {
      // Arrange
      final json = {
        'title': 'Test Request',
        'details': 'Test Details'
      };

      // Act
      final request = CreatePrayerRequest.fromJson(json);

      // Assert
      expect(request.title, equals('Test Request'));
      expect(request.details, equals('Test Details'));
    });

    test('converts CreatePrayerRequest to JSON correctly', () {
      // Arrange
      final request = CreatePrayerRequest(
        title: 'Test Request',
        details: 'Test Details',
      );

      // Act
      final json = request.toJson();

      // Assert
      expect(json['title'], equals('Test Request'));
      expect(json['details'], equals('Test Details'));
    });
  });
}
