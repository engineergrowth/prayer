import 'package:flutter/material.dart';

import '../../../../core/models/prayer.dart';

class PrayerFab extends StatelessWidget {
  final bool canPostRequest;
  final Function(PrayerRequest) onRequestCreated;

  const PrayerFab({
    super.key,
    required this.canPostRequest,
    required this.onRequestCreated,
  });

  @override
  Widget build(BuildContext context) {
    if (!canPostRequest) {
      return FloatingActionButton(
        onPressed: () {
          _showCannotPostDialog(context);
        },
        child: const Icon(Icons.lock),
      );
    }

    return FloatingActionButton.extended(
      onPressed: () {
        _showCreateRequestDialog(context);
      },
      icon: const Icon(Icons.add),
      label: const Text('Submit Prayer Request'),
    );
  }

  void _showCannotPostDialog(BuildContext context) {
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        title: const Row(
          children: [
            Icon(Icons.lock, color: Colors.orange),
            SizedBox(width: 8),
            Text('Pray First'),
          ],
        ),
        content: const Text(
          'Please pray for someone in the community first before submitting your own prayer request. This keeps our prayer chain flowing with love and support.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(),
            child: const Text('Got it'),
          ),
        ],
      ),
    );
  }

  void _showCreateRequestDialog(BuildContext context) {
    showDialog(
      context: context,
      builder: (context) => CreatePrayerRequestDialog(
        onRequestCreated: onRequestCreated,
      ),
    );
  }
}

class CreatePrayerRequestDialog extends StatefulWidget {
  final Function(PrayerRequest) onRequestCreated;
  
  const CreatePrayerRequestDialog({
    super.key,
    required this.onRequestCreated,
  });

  @override
  State<CreatePrayerRequestDialog> createState() => _CreatePrayerRequestDialogState();
}

class _CreatePrayerRequestDialogState extends State<CreatePrayerRequestDialog> {
  final _formKey = GlobalKey<FormState>();
  final _titleController = TextEditingController();
  final _detailsController = TextEditingController();
  bool _isLoading = false;

  @override
  void dispose() {
    _titleController.dispose();
    _detailsController.dispose();
    super.dispose();
  }

  Future<void> _createRequest() async {
    if (!_formKey.currentState!.validate()) return;

    setState(() {
      _isLoading = true;
    });

    try {
      // TODO: Call API to create prayer request
      await Future.delayed(const Duration(seconds: 2));

      final request = PrayerRequest(
        id: DateTime.now().millisecondsSinceEpoch.toString(),
        title: _titleController.text.trim(),
        details: _detailsController.text.trim().isEmpty 
            ? null 
            : _detailsController.text.trim(),
        status: 'ACTIVE',
        isAnswered: false,
        createdAt: DateTime.now(),
        user: const PrayerUser(displayName: 'You'), // Mock current user
      );

      if (mounted) {
        Navigator.of(context).pop();
        widget.onRequestCreated(request);
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Failed to create request: ${e.toString()}'),
            backgroundColor: Theme.of(context).colorScheme.error,
          ),
        );
      }
    } finally {
      if (mounted) {
        setState(() {
          _isLoading = false;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: const Text('Request Prayer'),
      content: Form(
        key: _formKey,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            TextFormField(
              controller: _titleController,
              decoration: const InputDecoration(
                labelText: 'Title *',
                hintText: 'Brief description of your prayer need',
                border: OutlineInputBorder(),
              ),
              validator: (value) {
                if (value == null || value.trim().isEmpty) {
                  return 'Please enter a title';
                }
                return null;
              },
            ),
            
            const SizedBox(height: 16),
            
            TextFormField(
              controller: _detailsController,
              maxLines: 3,
              decoration: const InputDecoration(
                labelText: 'Details (Optional)',
                hintText: 'Share more about your prayer need...',
                border: OutlineInputBorder(),
              ),
            ),
          ],
        ),
      ),
      actions: [
        TextButton(
          onPressed: _isLoading ? null : () => Navigator.of(context).pop(),
          child: const Text('Cancel'),
        ),
        ElevatedButton(
          onPressed: _isLoading ? null : _createRequest,
          child: _isLoading
              ? const SizedBox(
                  height: 16,
                  width: 16,
                  child: CircularProgressIndicator(strokeWidth: 2),
                )
              : const Text('Submit'),
        ),
      ],
    );
  }
}
