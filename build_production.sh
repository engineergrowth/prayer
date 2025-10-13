#!/bin/bash

# Build script for production deployment
# This script builds the Flutter web app with the Railway API URL

echo "Building Flutter app for production..."

# Set your Railway API URL here
RAILWAY_API_URL="https://your-railway-domain.railway.app/api"

echo "Using API URL: $RAILWAY_API_URL"

# Build Flutter web app with the production API URL
cd frontend
flutter build web \
  --dart-define=API_BASE_URL=$RAILWAY_API_URL \
  --web-renderer html \
  --release

echo "Build complete! Output in frontend/build/web/"
echo "You can deploy the contents of frontend/build/web/ to any static hosting service"
