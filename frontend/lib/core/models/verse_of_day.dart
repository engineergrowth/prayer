class VerseOfDay {
  final DateTime date;
  final String verseRef;
  final String verseText;
  final String translation;

  VerseOfDay({
    required this.date,
    required this.verseRef,
    required this.verseText,
    required this.translation,
  });

  factory VerseOfDay.fromJson(Map<String, dynamic> json) {
    return VerseOfDay(
      date: DateTime.parse(json['date'] as String),
      verseRef: json['verseRef'] as String,
      verseText: json['verseText'] as String,
      translation: json['translation'] as String,
    );
  }
}
