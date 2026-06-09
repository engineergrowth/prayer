import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/network/api_error_handler.dart';
import '../../../../core/providers/auth_provider.dart';
import 'prayer_milestone_share_sheet.dart';

class PrayerEncouragementSheet extends ConsumerStatefulWidget {
  final String matchId;
  final Function(PrayerMilestoneData?) onSubmitted;
  final Function(PrayerMilestoneData?) onSkip;

  const PrayerEncouragementSheet({
    super.key,
    required this.matchId,
    required this.onSubmitted,
    required this.onSkip,
  });

  @override
  ConsumerState<PrayerEncouragementSheet> createState() => _PrayerEncouragementSheetState();
}

class _PrayerEncouragementSheetState extends ConsumerState<PrayerEncouragementSheet> {
  final _formKey = GlobalKey<FormState>();
  final TextEditingController _messageController = TextEditingController();
  bool _isSubmitting = false;
  String? _inlineError;

  @override
  void dispose() {
    _messageController.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_isSubmitting) return;
    if (!_formKey.currentState!.validate()) return;

    setState(() {
      _isSubmitting = true;
      _inlineError = null;
    });

    try {
      final api = ref.read(apiClientProvider);
      final text = _messageController.text.trim();
      final response = await api.completePrayerMatch(widget.matchId, message: text);
      final milestone = PrayerMilestoneData.fromResponse(
        response.data is Map<String, dynamic> ? response.data as Map<String, dynamic> : null,
      );

      if (!mounted) return;
      Navigator.of(context).pop();
      widget.onSubmitted(milestone);
    } catch (e) {
      final errorInfo = ApiErrorHandler.parseError(e);

      if (ApiErrorHandler.isBanError(e)) {
        if (!mounted) return;
        Navigator.of(context).pop();
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(errorInfo.message),
            backgroundColor: Theme.of(context).colorScheme.error,
            duration: const Duration(seconds: 8),
          ),
        );
        return;
      }

      setState(() {
        _inlineError = errorInfo.message;
        _isSubmitting = false;
      });
    }
  }

  Future<void> _skip() async {
    if (_isSubmitting) return;
    setState(() => _isSubmitting = true);
    try {
      final api = ref.read(apiClientProvider);
      final response = await api.completePrayerMatch(widget.matchId);
      final milestone = PrayerMilestoneData.fromResponse(
        response.data is Map<String, dynamic> ? response.data as Map<String, dynamic> : null,
      );
      if (!mounted) return;
      Navigator.of(context).pop();
      widget.onSkip(milestone);
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('Failed to complete prayer: ${e.toString()}'),
          backgroundColor: Theme.of(context).colorScheme.error,
        ),
      );
      setState(() => _isSubmitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Container(
      decoration: BoxDecoration(
        color: theme.scaffoldBackgroundColor,
        borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
      ),
      child: SafeArea(
        child: Column(
          children: [
            Container(
              margin: const EdgeInsets.only(top: 12, bottom: 8),
              width: 40,
              height: 4,
              decoration: BoxDecoration(
                color: theme.colorScheme.onSurface.withOpacity(0.15),
                borderRadius: BorderRadius.circular(2),
              ),
            ),
            Expanded(
              child: SingleChildScrollView(
                padding: const EdgeInsets.fromLTRB(20, 16, 20, 24),
                child: Form(
                  key: _formKey,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Text(
                        'Share Encouragement',
                        style: theme.textTheme.headlineMedium?.copyWith(
                          fontWeight: FontWeight.bold,
                          color: theme.colorScheme.primary,
                          fontSize: 26,
                        ),
                        textAlign: TextAlign.center,
                      ),
                      const SizedBox(height: 12),
                      Text(
                        'Offer a brief, kind message to encourage them after you\'ve prayed.',
                        style: theme.textTheme.bodyMedium?.copyWith(
                          color: theme.colorScheme.onSurface.withOpacity(0.7),
                          height: 1.45,
                        ),
                        textAlign: TextAlign.center,
                      ),
                      const SizedBox(height: 24),
                      Text(
                        'Message (optional)',
                        style: theme.textTheme.titleSmall?.copyWith(
                          fontWeight: FontWeight.w600,
                          color: const Color(0xFF374151),
                          letterSpacing: 0.2,
                        ),
                      ),
                      const SizedBox(height: 8),
                      TextFormField(
                        controller: _messageController,
                        maxLines: 6,
                        maxLength: 500,
                        enabled: !_isSubmitting,
                        onChanged: (_) => setState(() {}),
                        decoration: InputDecoration(
                          hintText: 'Share a brief word of encouragement...',
                          hintStyle: const TextStyle(
                            color: Color(0xFFBDBDBD),
                            fontSize: 15,
                            fontStyle: FontStyle.italic,
                          ),
                          filled: true,
                          fillColor: const Color(0xFFF8FAF9),
                          border: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                            borderSide: BorderSide(color: _inlineError != null ? const Color(0xFFDC2626) : const Color(0xFFE5E7EB)),
                          ),
                          enabledBorder: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                            borderSide: BorderSide(color: _inlineError != null ? const Color(0xFFDC2626) : const Color(0xFFE5E7EB)),
                          ),
                          focusedBorder: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                            borderSide: BorderSide(color: _inlineError != null ? const Color(0xFFDC2626) : theme.colorScheme.primary, width: 2),
                          ),
                          contentPadding: const EdgeInsets.all(16),
                          // Hide default counter and render our own below
                          counterText: '',
                        ),
                        style: const TextStyle(fontSize: 15, height: 1.5),
                        validator: (value) {
                          final v = value?.trim() ?? '';
                          if (v.isEmpty) return null; // optional
                          if (v.length < 6) {
                            return 'Please share a bit more (at least 6 characters).';
                          }
                          return null;
                        },
                      ),
                      // Custom error + counter below field to avoid truncation/overlap
                      if (_inlineError != null) ...[
                        const SizedBox(height: 6),
                        Text(
                          _inlineError!,
                          style: const TextStyle(color: Color(0xFFDC2626), fontSize: 13, height: 1.3),
                          softWrap: true,
                        ),
                      ],
                      Align(
                        alignment: Alignment.centerRight,
                        child: Padding(
                          padding: const EdgeInsets.only(top: 4),
                          child: Text(
                            '${_messageController.text.length}/500',
                            style: TextStyle(
                              color: theme.colorScheme.onSurface.withOpacity(0.45),
                              fontSize: 12,
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(height: 16),
                      ConstrainedBox(
                        constraints: const BoxConstraints(maxWidth: 500),
                        child: Container(
                          width: double.infinity,
                          decoration: BoxDecoration(
                            gradient: LinearGradient(
                              begin: Alignment.topLeft,
                              end: Alignment.bottomRight,
                              colors: [
                                theme.colorScheme.primary,
                                theme.colorScheme.primary.withOpacity(0.85),
                              ],
                            ),
                            borderRadius: BorderRadius.circular(16),
                            boxShadow: [
                              BoxShadow(
                                color: theme.colorScheme.primary.withOpacity(0.3),
                                blurRadius: 12,
                                offset: const Offset(0, 4),
                              ),
                            ],
                          ),
                          child: ElevatedButton(
                            onPressed: _isSubmitting ? null : _submit,
                            style: ElevatedButton.styleFrom(
                              backgroundColor: Colors.transparent,
                              foregroundColor: Colors.white,
                              shadowColor: Colors.transparent,
                              padding: const EdgeInsets.symmetric(vertical: 20),
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(16),
                              ),
                            ),
                            child: _isSubmitting
                                ? const SizedBox(
                                    width: 20,
                                    height: 20,
                                    child: CircularProgressIndicator(strokeWidth: 2.5, color: Colors.white),
                                  )
                                : const Text(
                                    'Send',
                                    style: TextStyle(
                                      fontSize: 17,
                                      fontWeight: FontWeight.w600,
                                      letterSpacing: 0.3,
                                    ),
                                  ),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
            // Sticky bottom bar with Skip
            Container(
              decoration: BoxDecoration(
                color: const Color(0xFFF8FAF9),
                border: Border(top: BorderSide(color: theme.dividerColor.withOpacity(0.5))),
              ),
              child: SafeArea(
                top: false,
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(12, 8, 12, 12),
                  child: Align(
                    alignment: Alignment.centerRight,
                    child: TextButton.icon(
                      onPressed: _isSubmitting ? null : _skip,
                      icon: const Icon(Icons.skip_next, size: 18),
                      label: const Text('Skip'),
                      style: TextButton.styleFrom(
                        foregroundColor: theme.colorScheme.onSurface.withOpacity(0.7),
                        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                      ),
                    ),
                  ),
                ),
              ),
            )
          ],
        ),
      ),
    );
  }
}
