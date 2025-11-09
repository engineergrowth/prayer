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
        final reasonCode = data['reasonCode'] as String?;

        // Handle moderation errors with predefined messages
        if (code == 'MODERATION_TIER_2_FLAGGED') {
          return ApiErrorInfo(
            message: _mapReasonCodeToUserMessage(reasonCode) ?? _getModerationTier2Message(errorMessage),
            code: code!,
            isModerationError: true,
          );
        } else if (code == 'MODERATION_TIER_3_BANNED') {
          return ApiErrorInfo(
            message: _mapReasonCodeToUserMessage(reasonCode) ?? _getModerationTier3Message(),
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

  static String? _mapReasonCodeToUserMessage(String? reasonCode) {
    switch (reasonCode) {
      case 'GIBBERISH':
        return "We couldn’t quite understand this. Would you try rephrasing a bit so it’s clearer?";
      case 'POLITICAL_CONTENT':
        return 'Let’s keep prayer apolitical; please remove names of public figures or partisan content.';
      case 'FINANCIAL_SOLICITATION':
        return 'For everyone’s comfort, we don’t include requests for money here.';
      case 'PERSONAL_INFO':
        return 'To protect your privacy, please remove personal contact details (email, phone, address).';
      case 'SPAM_ADVERTISING':
        return 'Let’s keep this space free of links or promotions.';
      case 'HATE_SPEECH':
        return 'Please keep language gracious and caring—no insults or threats.';
      case 'EXPLICIT_CONTENT':
        return 'Please keep messages appropriate for all ages.';
      case 'SCAM_FRAUD':
        return 'This looks unsafe to share here. Would you rephrase without external asks or risky content?';
      case 'OFFENSIVE_LANGUAGE':
        return 'Could you rephrase in a kinder, more supportive way?';
      case 'INAPPROPRIATE_ADVICE':
        return 'We avoid medical, legal, or financial advice. A brief encouragement works great.';
      default:
        return null;
    }
  }

  static String _getModerationTier2Message(String? serverMessage) {
    // Use server message if available, otherwise use warm, pastoral default
    return serverMessage ??
        'Thanks for sharing your heart. Would you adjust this slightly so it\'s clear, kind, and safe for everyone? '
        'Please avoid personal contact info, links, or language that could feel unkind.';
  }

  static String _getModerationTier3Message() {
    return 'We\'ve paused your account while our team reviews your recent submission. '
        'We\'re sorry for the inconvenience—if this seems like a mistake, please email support@christgrowth.com so we can help.';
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
