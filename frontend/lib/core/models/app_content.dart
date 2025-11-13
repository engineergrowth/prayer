class AppNewsItem {
  final String id;
  final String title;
  final String body;
  final String? ctaLabel;
  final String? ctaUrl;
  final int sortOrder;
  final DateTime createdAt;

  AppNewsItem({
    required this.id,
    required this.title,
    required this.body,
    required this.sortOrder,
    required this.createdAt,
    this.ctaLabel,
    this.ctaUrl,
  });

  factory AppNewsItem.fromJson(Map<String, dynamic> json) {
    return AppNewsItem(
      id: json['id'] as String,
      title: json['title'] as String? ?? '',
      body: json['body'] as String? ?? '',
      ctaLabel: json['ctaLabel'] as String?,
      ctaUrl: json['ctaUrl'] as String?,
      sortOrder: json['sortOrder'] as int? ?? 0,
      createdAt: DateTime.tryParse(json['createdAt'] as String? ?? '') ?? DateTime.now(),
    );
  }
}

class AppAttributionItem {
  final String id;
  final String label;
  final String details;
  final String? url;
  final int sortOrder;

  AppAttributionItem({
    required this.id,
    required this.label,
    required this.details,
    required this.sortOrder,
    this.url,
  });

  factory AppAttributionItem.fromJson(Map<String, dynamic> json) {
    return AppAttributionItem(
      id: json['id'] as String,
      label: json['label'] as String? ?? '',
      details: json['details'] as String? ?? '',
      url: json['url'] as String?,
      sortOrder: json['sortOrder'] as int? ?? 0,
    );
  }
}
