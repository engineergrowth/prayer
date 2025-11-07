import 'package:dio/dio.dart';

class ApiErrorInfo {
  final String message;
  final String code;
  final bool isModerationError;

  ApiErrorInfo({
    required this.message,
    required this.code,
    this.isModerationError = false,
  });
}

class ApiErrorHandler {
  /// Parse a DioException and return user-friendly error information
  static ApiErrorInfo parseError(dynamic error) {
    if (error is DioException) {
      // Check if we have a response with error data
      if (error.response?.data != null && error.response!.data is Map) {
        final data = error.response!.data as Map<String, dynamic>;
        final code = data['code'] as String?;
        final errorMessage = data['error'] as String?;

        // Handle moderation errors with predefined messages
        if (code == 'MODERATION_TIER_2_FLAGGED') {
          return ApiErrorInfo(
            message: _getModerationTier2Message(errorMessage),
            code: code!,
            isModerationError: true,
          );
        } else if (code == 'MODERATION_TIER_3_BANNED') {
          return ApiErrorInfo(
            message: _getModerationTier3Message(),
            code: code!,
            isModerationError: true,
          );
        } else if (errorMessage != null) {
          // Use the error message from the server
          return ApiErrorInfo(
            message: errorMessage,
            code: code ?? 'UNKNOWN',
          );
        }
      }

      // Handle network errors
      if (error.type == DioExceptionType.connectionTimeout ||
          error.type == DioExceptionType.sendTimeout ||
          error.type == DioExceptionType.receiveTimeout) {
        return ApiErrorInfo(
          message: 'Connection timed out. Please check your internet connection and try again.',
          code: 'NETWORK_TIMEOUT',
        );
      }

      if (error.type == DioExceptionType.connectionError) {
        return ApiErrorInfo(
          message: 'Unable to connect. Please check your internet connection.',
          code: 'NETWORK_ERROR',
        );
      }

      // Default DioException message
      return ApiErrorInfo(
        message: error.message ?? 'An unexpected error occurred. Please try again.',
        code: 'DIO_ERROR',
      );
    }

    // Generic error fallback
    return ApiErrorInfo(
      message: 'An unexpected error occurred. Please try again.',
      code: 'UNKNOWN',
    );
  }

  static String _getModerationTier2Message(String? serverMessage) {
    // Use server message if available, otherwise use default
    return serverMessage ??
      'Your submission has been flagged by our moderation system. '
      'Please revise your content to ensure it\'s kind, supportive, and appropriate. '
      'Avoid personal information, spam, or inappropriate language.';
  }

  static String _getModerationTier3Message() {
    return 'Your account has been temporarily suspended due to a violation of our Community Guidelines. '
           'This helps us maintain a safe, respectful space for everyone. '
           '\n\nIf you believe this was a mistake, please contact us at support@christgrowth.com';
  }

  /// Check if an error is a ban/suspension error
  static bool isBanError(dynamic error) {
    if (error is DioException && error.response?.data != null && error.response!.data is Map) {
      final data = error.response!.data as Map<String, dynamic>;
      final code = data['code'] as String?;
      return code == 'MODERATION_TIER_3_BANNED';
    }
    return false;
  }

  /// Check if an error is a flagged content error
  static bool isFlaggedError(dynamic error) {
    if (error is DioException && error.response?.data != null && error.response!.data is Map) {
      final data = error.response!.data as Map<String, dynamic>;
      final code = data['code'] as String?;
      return code == 'MODERATION_TIER_2_FLAGGED';
    }
    return false;
  }
}
