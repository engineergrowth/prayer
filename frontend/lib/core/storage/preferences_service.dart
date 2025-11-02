import 'package:shared_preferences/shared_preferences.dart';

class PreferencesService {
  final SharedPreferences _prefs;
  
  static const String _onboardingCompleteKey = 'onboarding_complete';
  static const String _themeModeKey = 'theme_mode';
  static const String _bibleTranslationKey = 'bible_translation';
  static const String _bibleFontSizeKey = 'bible_font_size';
  
  PreferencesService(this._prefs);
  
  // Onboarding
  Future<void> setOnboardingComplete() async {
    await _prefs.setBool(_onboardingCompleteKey, true);
  }
  
  bool isOnboardingComplete() {
    return _prefs.getBool(_onboardingCompleteKey) ?? false;
  }
  
  // Theme
  Future<void> setThemeMode(String mode) async {
    await _prefs.setString(_themeModeKey, mode);
  }
  
  String getThemeMode() {
    return _prefs.getString(_themeModeKey) ?? 'system';
  }
  
  // Bible preferences
  Future<void> setBibleTranslation(String translation) async {
    await _prefs.setString(_bibleTranslationKey, translation);
  }
  
  String getBibleTranslation() {
    return _prefs.getString(_bibleTranslationKey) ?? 'BSB';
  }

  Future<void> setBibleFontSize(double size) async {
    await _prefs.setDouble(_bibleFontSizeKey, size);
  }

  double getBibleFontSize() {
    return _prefs.getDouble(_bibleFontSizeKey) ?? 18.0;
  }
}
