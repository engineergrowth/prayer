import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/models/reflection.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/di/injection.dart';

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
      builder: (context) => CreateReflectionDialog(
        onReflectionCreated: onReflectionCreated,
      ),
    );
  }
}

class CreateReflectionDialog extends StatefulWidget {
  final Function(Reflection) onReflectionCreated;
  final String? initialPrompt;
  
  const CreateReflectionDialog({
    super.key,
    required this.onReflectionCreated,
    this.initialPrompt,
  });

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
  void initState() {
    super.initState();
    if (widget.initialPrompt != null) {
      _textController.text = widget.initialPrompt!;
    }
  }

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
      // Call API to create reflection with AI response
      print('Creating reflection with text: ${_textController.text.trim()}, mood: $_selectedMood');
      final apiClient = getIt<ApiClient>();
      final response = await apiClient.createReflection(
        _textController.text.trim(),
        mood: _selectedMood,
      );
      print('API response status: ${response.statusCode}');

      if (response.statusCode == 201) {
        final data = response.data as Map<String, dynamic>;
        final reflectionData = data['reflection'] as Map<String, dynamic>;
        final responseData = data['response'] as Map<String, dynamic>;
        
        final reflection = Reflection(
          id: reflectionData['id'] as String,
          mood: reflectionData['mood'] as String?,
          text: reflectionData['text'] as String,
          createdAt: DateTime.parse(reflectionData['createdAt'] as String),
          response: ReflectionResponse(
            scriptureRef: responseData['scriptureRef'] as String,
            scriptureText: responseData['scriptureText'] as String,
            responseText: responseData['responseText'] as String,
          ),
        );

        if (mounted) {
          Navigator.of(context).pop();
          widget.onReflectionCreated(reflection);
        }
      } else {
        throw Exception('Failed to create reflection');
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
