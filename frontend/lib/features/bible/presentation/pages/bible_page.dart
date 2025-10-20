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

    return SafeArea(
      child: booksAsync.when(
        data: (books) {
            final currentVersion = currentVersionAsync.value ?? 'BSB';
            final versionName = versionsAsync.value?.firstWhere(
              (v) => v['abbreviation'] == currentVersion,
              orElse: () => {'name': 'Berean Standard Bible'},
            )['name'] ?? 'Berean Standard Bible';

            return ListView.builder(
              itemCount: books.length + 1, // +1 for header
              itemBuilder: (context, index) {
                // Header as first item
                if (index == 0) {
                  return Column(
                    children: [
                      Padding(
                        padding: const EdgeInsets.fromLTRB(24.0, 24.0, 24.0, 16.0),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          crossAxisAlignment: CrossAxisAlignment.center,
                          children: [
                            Text(
                              'Holy Bible',
                              style: Theme.of(context).textTheme.headlineLarge?.copyWith(
                                fontWeight: FontWeight.bold,
                                color: Theme.of(context).colorScheme.primary,
                              ),
                            ),

                            // Small translation selector
                            versionsAsync.when(
                              data: (versions) {
                                return InkWell(
                                  onTap: () {
                                    _showTranslationPicker(context, ref, versions, currentVersion);
                                  },
                                  borderRadius: BorderRadius.circular(8),
                                  child: Container(
                                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                                    decoration: BoxDecoration(
                                      color: Theme.of(context).colorScheme.primary.withOpacity(0.08),
                                      borderRadius: BorderRadius.circular(8),
                                      border: Border.all(
                                        color: Theme.of(context).colorScheme.primary.withOpacity(0.2),
                                        width: 1,
                                      ),
                                    ),
                                    child: Row(
                                      mainAxisSize: MainAxisSize.min,
                                      children: [
                                        Text(
                                          currentVersion,
                                          style: TextStyle(
                                            fontSize: 14,
                                            fontWeight: FontWeight.w600,
                                            color: Theme.of(context).colorScheme.primary,
                                          ),
                                        ),
                                        const SizedBox(width: 4),
                                        Icon(
                                          Icons.arrow_drop_down,
                                          color: Theme.of(context).colorScheme.primary,
                                          size: 20,
                                        ),
                                      ],
                                    ),
                                  ),
                                );
                              },
                              loading: () => const SizedBox.shrink(),
                              error: (_, __) => const SizedBox.shrink(),
                            ),
                          ],
                        ),
                      ),
                      Divider(height: 1, color: Colors.grey[300]),
                    ],
                  );
                }

                // Books list items
                final book = books[index - 1]; // -1 because of header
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
            );
          },
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (error, stack) => Center(
          child: Padding(
            padding: const EdgeInsets.all(32.0),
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
      ),
    );
  }

  void _showTranslationPicker(
    BuildContext context,
    WidgetRef ref,
    List<Map<String, String>> versions,
    String currentVersion,
  ) {
    showModalBottomSheet(
      context: context,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (context) => Container(
        padding: const EdgeInsets.symmetric(vertical: 24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 24),
              child: Text(
                'Choose Translation',
                style: Theme.of(context).textTheme.titleLarge?.copyWith(
                  fontWeight: FontWeight.bold,
                ),
              ),
            ),
            const SizedBox(height: 16),
            ...versions.map((version) {
              final isSelected = version['abbreviation']! == currentVersion;
              return ListTile(
                leading: Icon(
                  Icons.check,
                  color: isSelected
                      ? Theme.of(context).colorScheme.primary
                      : Colors.transparent,
                ),
                title: Text(
                  version['abbreviation']!,
                  style: TextStyle(
                    fontWeight: isSelected ? FontWeight.bold : FontWeight.w500,
                  ),
                ),
                subtitle: Text(version['name']!),
                onTap: () async {
                  final service = ref.read(bibleServiceProvider);
                  await service.updateVersion(version['abbreviation']!);
                  ref.invalidate(bibleBooksProvider);
                  ref.invalidate(currentBibleVersionProvider);
                  if (context.mounted) {
                    Navigator.of(context).pop();
                  }
                },
              );
            }).toList(),
          ],
        ),
      ),
    );
  }
}
