import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/models/reflection.dart';
import '../widgets/reflection_card.dart';
import '../widgets/create_reflection_fab.dart';

class ReflectPage extends ConsumerStatefulWidget {
  const ReflectPage({super.key});

  @override
  ConsumerState<ReflectPage> createState() => _ReflectPageState();
}

class _ReflectPageState extends ConsumerState<ReflectPage> {
  final List<Reflection> _reflections = [];
  bool _isLoading = false;

  @override
  void initState() {
    super.initState();
    _loadReflections();
  }

  Future<void> _loadReflections() async {
    setState(() {
      _isLoading = true;
    });

    // TODO: Load reflections from API
    await Future.delayed(const Duration(seconds: 1));

    setState(() {
      _isLoading = false;
    });
  }

  void _onReflectionCreated(Reflection reflection) {
    setState(() {
      _reflections.insert(0, reflection);
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Reflect'),
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh),
            onPressed: _loadReflections,
          ),
        ],
      ),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator())
          : _reflections.isEmpty
              ? _buildEmptyState()
              : _buildReflectionsList(),
      floatingActionButton: CreateReflectionFab(
        onReflectionCreated: _onReflectionCreated,
      ),
    );
  }

  Widget _buildEmptyState() {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(32.0),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(
              Icons.auto_awesome,
              size: 80,
              color: Theme.of(context).colorScheme.primary.withOpacity(0.5),
            ),
            const SizedBox(height: 24),
            Text(
              'Start Your Journey',
              style: Theme.of(context).textTheme.headlineMedium,
            ),
            const SizedBox(height: 8),
            Text(
              'Share your daily thoughts and receive personalized encouragement with relevant Bible verses.',
              style: Theme.of(context).textTheme.bodyLarge?.copyWith(
                color: Theme.of(context).colorScheme.onSurface.withOpacity(0.7),
              ),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 32),
            ElevatedButton.icon(
              onPressed: () {
                // TODO: Navigate to create reflection
              },
              icon: const Icon(Icons.add),
              label: const Text('Create First Reflection'),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildReflectionsList() {
    return RefreshIndicator(
      onRefresh: _loadReflections,
      child: ListView.builder(
        padding: const EdgeInsets.all(16),
        itemCount: _reflections.length,
        itemBuilder: (context, index) {
          final reflection = _reflections[index];
          return Padding(
            padding: const EdgeInsets.only(bottom: 16),
            child: ReflectionCard(
              reflection: reflection,
              onDelete: () {
                setState(() {
                  _reflections.removeAt(index);
                });
              },
            ),
          );
        },
      ),
    );
  }
}
