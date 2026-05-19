/**
 * Graceful error handling for Bible API failures
 *
 * When the external Bible API is down or subscription expired,
 * return user-friendly error messages instead of stack traces
 */

export class BibleAPIError extends Error {
  constructor(message: string, public statusCode: number = 503) {
    super(message);
    this.name = 'BibleAPIError';
  }
}

/**
 * Standard user-friendly error response for Bible API failures
 */
export function getBibleErrorResponse() {
  return {
    success: false,
    error: 'Bible content temporarily unavailable',
    message: 'We\'re experiencing technical difficulties accessing Bible content. Please try again in a few moments.',
    support: 'If this issue persists, please contact support@christgrowth.com',
    userFriendly: true,
  };
}

/**
 * Wrap Bible API calls with graceful error handling
 */
export async function withBibleErrorHandling<T>(
  fn: () => Promise<T>,
  fallback?: T
): Promise<T> {
  try {
    return await fn();
  } catch (error: any) {
    console.error('[Bible API Error]:', error.message || String(error));

    // If we have a fallback value, return it
    if (fallback !== undefined) {
      return fallback;
    }

    // Otherwise, throw a user-friendly error
    throw new BibleAPIError(
      'Bible content temporarily unavailable. Please try again later.',
      503
    );
  }
}

/**
 * Check if an error is a Bible API error (subscription/network issue)
 */
export function isBibleAPIError(error: any): boolean {
  if (error instanceof BibleAPIError) return true;

  const message = error?.message || String(error);
  const lowerMessage = message.toLowerCase();

  // Check for common API failure patterns
  return (
    lowerMessage.includes('scripture api error') ||
    lowerMessage.includes('401') || // Unauthorized (subscription expired)
    lowerMessage.includes('403') || // Forbidden
    lowerMessage.includes('503') || // Service unavailable
    lowerMessage.includes('econnrefused') ||
    lowerMessage.includes('network error') ||
    lowerMessage.includes('timeout')
  );
}
