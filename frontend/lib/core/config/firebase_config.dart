class FirebaseConfig {
  static const firebaseConfig = {
    'apiKey': 'AIzaSyB5GNfKVphseWbZW3B8IRlIK5Q5CaOx7fQ',
    'authDomain': 'christgrowth.firebaseapp.com',
    'projectId': 'christgrowth',
    'storageBucket': 'christgrowth.firebasestorage.app',
    'messagingSenderId': '286019237949',
    'appId': '1:286019237949:web:350c69960cfb1893461254',
    'measurementId': 'G-29CEZQ9QQN',
  };

  // iOS app registration (from GoogleService-Info.plist). The iOS Firebase SDK
  // rejects the web appId format, so iOS must use its own app config.
  static const iosConfig = {
    'apiKey': 'AIzaSyAIqonGc4pf7tE5gsuTiIOv7ZktMqtw8xg',
    'projectId': 'christgrowth',
    'storageBucket': 'christgrowth.firebasestorage.app',
    'messagingSenderId': '286019237949',
    'appId': '1:286019237949:ios:68c3ac0c222da743461254',
    'iosBundleId': 'com.christgrowth.christgrowth',
    'iosClientId':
        '286019237949-8ms0dn8bi3vs0isece453f64u8iirrro.apps.googleusercontent.com',
  };
}
