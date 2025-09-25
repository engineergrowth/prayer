# Christ Growth - React Native App

A faith-based community application built with React Native, Expo, and Firebase Auth.

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- Expo CLI: `npm install -g @expo/cli`
- Expo Go app on your phone (iOS/Android)

### 1. Install Dependencies
```bash
npm install
```

### 2. Firebase Setup
1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Create a new project or use existing one
3. Enable Authentication > Email/Password
4. Download `google-services.json` (Android) and `GoogleService-Info.plist` (iOS)
5. Place them in the project root
6. Update `firebase.json` with your app IDs

### 3. Start Development Server
```bash
npm start
```

### 4. Test on Your Phone
1. Install Expo Go app from App Store/Play Store
2. Scan the QR code from the terminal
3. App will load on your phone!

## 📱 Features

### Current
- ✅ Firebase Authentication (Email/Password)
- ✅ Bottom Tab Navigation
- ✅ Redux State Management
- ✅ TypeScript Support

### Coming Soon
- 🔄 Prayer Swap System (daily limits, queue logic)
- 🔄 AI-Powered Reflections (Vertex AI integration)
- 🔄 Church Directory & Events
- 🔄 Bible Integration

## 🏗️ Project Structure

```
src/
├── screens/          # Screen components
│   ├── auth/         # Login/Signup screens
│   ├── prayer/       # Prayer system
│   ├── reflect/      # Reflection system
│   ├── church/       # Church features
│   └── bible/        # Bible features
├── navigation/       # Navigation setup
├── store/           # Redux store & slices
├── hooks/           # Custom hooks
├── services/        # API services
├── types/           # TypeScript types
└── components/      # Reusable components
```

## 🔧 Development

### Hot Reload
- Changes automatically reload on your phone
- Press `r` in terminal to reload
- Press `m` to toggle dev menu

### Backend Integration
- Backend API: `http://localhost:5000/api`
- Same endpoints as your Flutter app
- No backend changes needed!

## 📦 Key Dependencies

- **Expo**: Development platform
- **React Navigation**: Navigation
- **Redux Toolkit**: State management
- **Firebase Auth**: Authentication
- **Axios**: HTTP client
- **TypeScript**: Type safety

## 🚀 Next Steps

1. Set up Firebase project
2. Test authentication flow
3. Recreate prayer system
4. Add reflection system
5. Connect to existing backend

## 📱 Testing

- **iOS**: Use Expo Go app
- **Android**: Use Expo Go app
- **Web**: `npm run web` (limited functionality)

## 🔗 Backend

This app connects to your existing Node.js/Express backend:
- Same API endpoints
- Same database
- Same business logic
- Just different frontend!

## 💡 Why React Native?

- ✅ Familiar React patterns
- ✅ Test on real device instantly
- ✅ Hot reload for fast development
- ✅ Easy to hire React developers
- ✅ Same language as backend
- ✅ Better debugging tools
