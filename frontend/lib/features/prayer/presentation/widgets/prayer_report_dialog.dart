import 'package:flutter/material.dart';

class PrayerReportDialog extends StatefulWidget {
  final String? requestTitle;
  final Function(String reason) onReported;

  const PrayerReportDialog({
    super.key,
    required this.requestTitle,
    required this.onReported,
  });

  @override
  State<PrayerReportDialog> createState() => _PrayerReportDialogState();
}

class _PrayerReportDialogState extends State<PrayerReportDialog> {
  String? _selectedReason;
  final List<Map<String, String>> _reportReasons = [
    {'label': 'Inappropriate content', 'value': 'INAPPROPRIATE_CONTENT'},
    {'label': 'Spam or advertising', 'value': 'SPAM_OR_ADVERTISING'},
    {'label': 'Offensive language', 'value': 'OFFENSIVE_LANGUAGE'},
    {'label': 'Personal attacks', 'value': 'PERSONAL_ATTACKS'},
    {'label': 'Medical advice request', 'value': 'MEDICAL_ADVICE_REQUEST'},
    {'label': 'Financial solicitation', 'value': 'FINANCIAL_SOLICITATION'},
    {'label': 'Political content', 'value': 'POLITICAL_CONTENT'},
    {'label': 'Other', 'value': 'OTHER'},
  ];

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: const Row(
        children: [
          Icon(Icons.flag, color: Colors.red),
          SizedBox(width: 8),
          Text('Report Prayer Request'),
        ],
      ),
      content: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Why are you reporting this prayer request?',
              style: Theme.of(context).textTheme.bodyLarge,
            ),
            const SizedBox(height: 8),
            if (widget.requestTitle != null && widget.requestTitle!.trim().isNotEmpty)
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: Theme.of(context).colorScheme.surfaceVariant.withOpacity(0.5),
                  borderRadius: BorderRadius.circular(8),
                  border: Border.all(
                    color: Theme.of(context).colorScheme.outline.withOpacity(0.3),
                  ),
                ),
                child: Text(
                  '"${widget.requestTitle!.trim()}"',
                  style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                    fontStyle: FontStyle.italic,
                    color: Theme.of(context).colorScheme.onSurface.withOpacity(0.7),
                  ),
                  maxLines: 3,
                  overflow: TextOverflow.ellipsis,
                ),
              ),
            const SizedBox(height: 16),
            ..._reportReasons.map((reason) => RadioListTile<String>(
              title: Text(reason['label']!),
              value: reason['value']!,
              groupValue: _selectedReason,
              onChanged: (value) {
                setState(() {
                  _selectedReason = value;
                });
              },
              contentPadding: EdgeInsets.zero,
              dense: true,
            )),
          ],
        ),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(),
          child: const Text('Cancel'),
        ),
        ElevatedButton(
          onPressed: _selectedReason != null ? _submitReport : null,
          style: ElevatedButton.styleFrom(
            backgroundColor: Colors.red,
            foregroundColor: Colors.white,
          ),
          child: const Text('Report'),
        ),
      ],
    );
  }

  void _submitReport() {
    if (_selectedReason != null) {
      widget.onReported(_selectedReason!);
      Navigator.of(context).pop();
    }
  }
}
