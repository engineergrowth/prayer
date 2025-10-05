import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../providers/bible_provider.dart';

class BiblePage extends ConsumerWidget {
  const BiblePage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final booksAsync = ref.watch(bibleBooksProvider);
    final versionsAsync = ref.watch(bibleVersionsProvider);
    final currentVersionAsync = ref.watch(currentBibleVersionProvider);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Bible'),
        actions: [
          versionsAsync.when(
            data: (versions) {
              final currentVersion = currentVersionAsync.value ?? 'BSB';
              return PopupMenuButton<String>(
                icon: const Icon(Icons.translate),
                tooltip: 'Bible Version',
                onSelected: (version) async {
                  final service = ref.read(bibleServiceProvider);
                  await service.updateVersion(version);
                  ref.invalidate(bibleBooksProvider);
                  ref.invalidate(currentBibleVersionProvider);
                },
                itemBuilder: (context) => versions.map((version) {
                  final isSelected = version['abbreviation']! == currentVersion;
                  return PopupMenuItem<String>(
                    value: version['abbreviation']!,
                    child: Row(
                      children: [
                        SizedBox(
                          width: 24,
                          child: isSelected
                              ? Icon(
                                  Icons.check,
                                  size: 18,
                                  color: Theme.of(context).primaryColor,
                                )
                              : null,
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text(
                                version['abbreviation']!,
                                style: TextStyle(
                                  fontWeight: isSelected ? FontWeight.bold : FontWeight.w500,
                                ),
                              ),
                              Text(
                                version['name']!,
                                style: TextStyle(
                                  fontSize: 12,
                                  color: Colors.grey[600],
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  );
                }).toList(),
              );
            },
            loading: () => const SizedBox.shrink(),
            error: (_, __) => const SizedBox.shrink(),
          ),
        ],
      ),
      body: booksAsync.when(
        data: (books) {
          final currentVersion = currentVersionAsync.value ?? 'BSB';
          final versionName = versionsAsync.value?.firstWhere(
            (v) => v['abbreviation'] == currentVersion,
            orElse: () => {'name': 'Berean Standard Bible'},
          )['name'] ?? 'Berean Standard Bible';

          return Column(
            children: [
              Container(
                padding: const EdgeInsets.all(16),
                margin: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: Theme.of(context).primaryColor.withOpacity(0.1),
                  borderRadius: BorderRadius.circular(8),
                  border: Border.all(
                    color: Theme.of(context).primaryColor.withOpacity(0.3),
                  ),
                ),
                child: Row(
                  children: [
                    Icon(
                      Icons.info_outline,
                      color: Theme.of(context).primaryColor,
                      size: 20,
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Text(
                        'Reading: $versionName. Tap the translate icon above to switch versions.',
                        style: TextStyle(
                          fontSize: 13,
                          color: Colors.grey[700],
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              Expanded(
                child: ListView.builder(
                  itemCount: books.length,
                  itemBuilder: (context, index) {
                    final book = books[index];
                    return ListTile(
                      leading: Icon(
                        Icons.menu_book,
                        color: Theme.of(context).primaryColor,
                      ),
                      title: Text(
                        book.name,
                        style: const TextStyle(
                          fontSize: 16,
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                      trailing: const Icon(Icons.chevron_right),
                      onTap: () {
                        context.push('/main/bible/book/${book.id}', extra: book.name);
                      },
                    );
                  },
                ),
              ),
            ],
          );
        },
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (error, stack) => Center(
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              const Icon(Icons.error_outline, size: 48, color: Colors.red),
              const SizedBox(height: 16),
              Text('Error loading books: $error'),
              const SizedBox(height: 16),
              ElevatedButton(
                onPressed: () => ref.invalidate(bibleBooksProvider),
                child: const Text('Retry'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
