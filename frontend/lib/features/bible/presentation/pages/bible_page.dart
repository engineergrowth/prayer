import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/models/bible.dart';
import '../widgets/verse_of_day_card.dart';
import '../widgets/bible_search_bar.dart';

class BiblePage extends ConsumerStatefulWidget {
  const BiblePage({super.key});

  @override
  ConsumerState<BiblePage> createState() => _BiblePageState();
}

class _BiblePageState extends ConsumerState<BiblePage> {
  BiblePassage? _verseOfDay;
  bool _isLoading = false;

  @override
  void initState() {
    super.initState();
    _loadVerseOfDay();
  }

  Future<void> _loadVerseOfDay() async {
    setState(() {
      _isLoading = true;
    });

    try {
      // TODO: Load verse of day from API
      await Future.delayed(const Duration(seconds: 1));
      
      setState(() {
        _verseOfDay = const BiblePassage(
          reference: 'John 3:16',
          text: 'For God so loved the world that he gave his one and only Son, that whoever believes in him shall not perish but have eternal life.',
        );
      });
    } finally {
      setState(() {
        _isLoading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Bible'),
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh),
            onPressed: _loadVerseOfDay,
          ),
        ],
      ),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator())
          : SingleChildScrollView(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  // Search bar
                  const BibleSearchBar(),
                  
                  const SizedBox(height: 24),
                  
                  // Verse of the day
                  if (_verseOfDay != null) ...[
                    Text(
                      'Verse of the Day',
                      style: Theme.of(context).textTheme.headlineMedium?.copyWith(
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    const SizedBox(height: 16),
                    VerseOfDayCard(passage: _verseOfDay!),
                    const SizedBox(height: 32),
                  ],
                  
                  // Quick access sections
                  Text(
                    'Quick Access',
                    style: Theme.of(context).textTheme.headlineMedium?.copyWith(
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  const SizedBox(height: 16),
                  
                  _buildQuickAccessGrid(),
                  
                  const SizedBox(height: 32),
                  
                  // Popular passages
                  Text(
                    'Popular Passages',
                    style: Theme.of(context).textTheme.headlineMedium?.copyWith(
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  const SizedBox(height: 16),
                  
                  _buildPopularPassages(),
                ],
              ),
            ),
    );
  }

  Widget _buildQuickAccessGrid() {
    final quickAccessItems = [
      QuickAccessItem(
        title: 'Psalms',
        icon: Icons.music_note,
        color: Colors.blue,
        onTap: () => _searchPassage('Psalm 23'),
      ),
      QuickAccessItem(
        title: 'Gospels',
        icon: Icons.book,
        color: Colors.green,
        onTap: () => _searchPassage('Matthew 6:9-13'),
      ),
      QuickAccessItem(
        title: 'Proverbs',
        icon: Icons.lightbulb,
        color: Colors.orange,
        onTap: () => _searchPassage('Proverbs 3:5-6'),
      ),
      QuickAccessItem(
        title: 'Epistles',
        icon: Icons.mail,
        color: Colors.purple,
        onTap: () => _searchPassage('Romans 8:28'),
      ),
    ];

    return GridView.builder(
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
        crossAxisCount: 2,
        childAspectRatio: 1.5,
        crossAxisSpacing: 16,
        mainAxisSpacing: 16,
      ),
      itemCount: quickAccessItems.length,
      itemBuilder: (context, index) {
        final item = quickAccessItems[index];
        return Card(
          child: InkWell(
            onTap: item.onTap,
            borderRadius: BorderRadius.circular(12),
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Icon(
                    item.icon,
                    size: 32,
                    color: item.color,
                  ),
                  const SizedBox(height: 8),
                  Text(
                    item.title,
                    style: Theme.of(context).textTheme.titleMedium?.copyWith(
                      fontWeight: FontWeight.w600,
                    ),
                    textAlign: TextAlign.center,
                  ),
                ],
              ),
            ),
          ),
        );
      },
    );
  }

  Widget _buildPopularPassages() {
    final passages = [
      'John 3:16',
      'Psalm 23',
      'Matthew 6:9-13',
      'Romans 8:28',
      'Philippians 4:13',
      'Isaiah 40:31',
    ];

    return Column(
      children: passages.map((passage) {
        return Card(
          child: ListTile(
            leading: Icon(
              Icons.menu_book,
              color: Theme.of(context).colorScheme.primary,
            ),
            title: Text(passage),
            trailing: const Icon(Icons.arrow_forward_ios, size: 16),
            onTap: () => _searchPassage(passage),
          ),
        );
      }).toList(),
    );
  }

  void _searchPassage(String reference) {
    // TODO: Navigate to passage view
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text('Searching for: $reference'),
        duration: const Duration(seconds: 1),
      ),
    );
  }
}

class QuickAccessItem {
  final String title;
  final IconData icon;
  final Color color;
  final VoidCallback onTap;

  QuickAccessItem({
    required this.title,
    required this.icon,
    required this.color,
    required this.onTap,
  });
}
