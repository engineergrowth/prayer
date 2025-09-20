#!/bin/bash

echo "🧪 Running Christ Growth Prayer System Tests..."
echo "=============================================="

# Check if Flutter is available
if ! command -v flutter &> /dev/null; then
    echo "❌ Flutter not found. Please install Flutter first."
    exit 1
fi

# Navigate to frontend directory
cd "$(dirname "$0")"

echo "📱 Running Flutter tests..."
echo ""

# Run tests with coverage
flutter test --coverage

# Check if tests passed
if [ $? -eq 0 ]; then
    echo ""
    echo "✅ All tests passed!"
    echo ""
    echo "📊 Test coverage report generated in coverage/lcov.info"
    echo "   To view HTML coverage report, run:"
    echo "   genhtml coverage/lcov.info -o coverage/html"
    echo "   open coverage/html/index.html"
else
    echo ""
    echo "❌ Some tests failed. Please check the output above."
    exit 1
fi
