import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/models/reflection.dart';

class CreateReflectionFab extends StatelessWidget {
  final Function(Reflection) onReflectionCreated;

  const CreateReflectionFab({
    super.key,
    required this.onReflectionCreated,
  });

  @override
  Widget build(BuildContext context) {
    return FloatingActionButton.extended(
      onPressed: () {
        _showCreateReflectionDialog(context);
      },
      icon: const Icon(Icons.add),
      label: const Text('Reflect'),
    );
  }

  void _showCreateReflectionDialog(BuildContext context) {
    showDialog(
      context: context,
      builder: (context) => const CreateReflectionDialog(),
    );
  }
}

class CreateReflectionDialog extends StatefulWidget {
  const CreateReflectionDialog({super.key});

  @override
  State<CreateReflectionDialog> createState() => _CreateReflectionDialogState();
}

class _CreateReflectionDialogState extends State<CreateReflectionDialog> {
  final _formKey = GlobalKey<FormState>();
  final _textController = TextEditingController();
  String? _selectedMood;
  bool _isLoading = false;

  final List<String> _moods = [
    'grateful',
    'peaceful',
    'joyful',
    'hopeful',
    'worried',
    'sad',
    'anxious',
    'thankful',
  ];

  @override
  void dispose() {
    _textController.dispose();
    super.dispose();
  }

  Future<void> _createReflection() async {
    if (!_formKey.currentState!.validate()) return;

    setState(() {
      _isLoading = true;
    });

    try {
      // TODO: Call API to create reflection
      await Future.delayed(const Duration(seconds: 2));

      final reflection = Reflection(
        id: DateTime.now().millisecondsSinceEpoch.toString(),
        mood: _selectedMood,
        text: _textController.text.trim(),
        createdAt: DateTime.now(),
        response: const ReflectionResponse(
          scriptureRef: 'John 3:16',
          scriptureText: 'For God so loved the world that he gave his one and only Son, that whoever believes in him shall not perish but have eternal life.',
          responseText: 'Thank you for sharing your heart. God is with you in this moment. This verse reminds us of His incredible love for you.',
        ),
      );

      if (mounted) {
        Navigator.of(context).pop();
        // TODO: Notify parent widget
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Failed to create reflection: ${e.toString()}'),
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
      title: const Text('Share Your Reflection'),
      content: Form(
        key: _formKey,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Mood selector
            Text(
              'How are you feeling? (Optional)',
              style: Theme.of(context).textTheme.labelMedium,
            ),
            const SizedBox(height: 8),
            Wrap(
              spacing: 8,
              children: _moods.map((mood) {
                final isSelected = _selectedMood == mood;
                return FilterChip(
                  label: Text(mood),
                  selected: isSelected,
                  onSelected: (selected) {
                    setState(() {
                      _selectedMood = selected ? mood : null;
                    });
                  },
                );
              }).toList(),
            ),
            
            const SizedBox(height: 16),
            
            // Text input
            TextFormField(
              controller: _textController,
              maxLines: 4,
              decoration: const InputDecoration(
                labelText: 'Share your thoughts...',
                hintText: 'What\'s on your heart today?',
                border: OutlineInputBorder(),
              ),
              validator: (value) {
                if (value == null || value.trim().isEmpty) {
                  return 'Please share your reflection';
                }
                return null;
              },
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
          onPressed: _isLoading ? null : _createReflection,
          child: _isLoading
              ? const SizedBox(
                  height: 16,
                  width: 16,
                  child: CircularProgressIndicator(strokeWidth: 2),
                )
              : const Text('Share'),
        ),
      ],
    );
  }
}
