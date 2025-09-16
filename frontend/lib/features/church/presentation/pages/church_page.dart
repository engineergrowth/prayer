import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/models/church.dart';
import '../widgets/sermon_card.dart';

class ChurchPage extends ConsumerStatefulWidget {
  const ChurchPage({super.key});

  @override
  ConsumerState<ChurchPage> createState() => _ChurchPageState();
}

class _ChurchPageState extends ConsumerState<ChurchPage> with TickerProviderStateMixin {
  late TabController _tabController;
  final List<Sermon> _upcomingSermons = [];
  final List<Sermon> _pastSermons = [];
  bool _isLoading = false;

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 2, vsync: this);
    _tabController.addListener(() {
      setState(() {}); // Rebuild to update title
    });
    _loadSermons();
  }

  @override
  void dispose() {
    _tabController.dispose();
    super.dispose();
  }

  Future<void> _loadSermons() async {
    setState(() {
      _isLoading = true;
    });

    try {
      // TODO: Load sermons from API
      await Future.delayed(const Duration(seconds: 1));
      
      // Mock data
      setState(() {
        _upcomingSermons.addAll([
          Sermon(
            id: '1',
            title: 'Walking in Faith',
            description: 'A message about trusting God in uncertain times and taking steps of faith in our daily lives.',
            imageUrl: 'https://picsum.photos/600/400?random=1',
            startsAt: DateTime.now().add(const Duration(days: 1, hours: 10)),
            endsAt: DateTime.now().add(const Duration(days: 1, hours: 11)),
            mode: 'IN_PERSON',
            locationText: 'Main Sanctuary, 123 Church Street, Springfield, IL',
            canceled: false,
            createdAt: DateTime.now().subtract(const Duration(days: 1)),
            updatedAt: DateTime.now().subtract(const Duration(days: 1)),
            church: Church(
              id: 'church1',
              name: 'Grace Community Church',
              city: 'Springfield',
              state: 'Illinois',
              imageUrl: 'https://picsum.photos/400/300?random=2',
              createdAt: DateTime.now().subtract(const Duration(days: 30)),
              updatedAt: DateTime.now().subtract(const Duration(days: 30)),
            ),
          ),
          Sermon(
            id: '2',
            title: 'The Power of Prayer',
            description: 'Exploring how prayer transforms our lives and strengthens our relationship with God.',
            imageUrl: 'https://picsum.photos/600/400?random=3',
            startsAt: DateTime.now().add(const Duration(days: 7, hours: 9)),
            endsAt: DateTime.now().add(const Duration(days: 7, hours: 10)),
            mode: 'HYBRID',
            livestreamUrl: 'https://youtube.com/watch?v=example1',
            locationText: 'Fellowship Hall, 456 Hope Avenue, Chicago, IL',
            canceled: false,
            createdAt: DateTime.now().subtract(const Duration(days: 2)),
            updatedAt: DateTime.now().subtract(const Duration(days: 2)),
            church: Church(
              id: 'church2',
              name: 'Hope Fellowship',
              city: 'Chicago',
              state: 'Illinois',
              imageUrl: 'https://picsum.photos/400/300?random=4',
              createdAt: DateTime.now().subtract(const Duration(days: 20)),
              updatedAt: DateTime.now().subtract(const Duration(days: 20)),
            ),
          ),
        ]);
        
        _pastSermons.addAll([
          Sermon(
            id: '3',
            title: 'Love Your Neighbor',
            description: 'A powerful message about showing Christ\'s love to those around us.',
            imageUrl: 'https://picsum.photos/600/400?random=1',
            startsAt: DateTime.now().subtract(const Duration(days: 7, hours: 10)),
            endsAt: DateTime.now().subtract(const Duration(days: 7, hours: 11)),
            mode: 'IN_PERSON',
            locationText: 'Main Sanctuary, 123 Church Street, Springfield, IL',
            videoUrl: 'https://youtube.com/watch?v=example3',
            audioUrl: 'https://example.com/audio/sermon1.mp3',
            canceled: false,
            createdAt: DateTime.now().subtract(const Duration(days: 8)),
            updatedAt: DateTime.now().subtract(const Duration(days: 8)),
            church: Church(
              id: 'church1',
              name: 'Grace Community Church',
              city: 'Springfield',
              state: 'Illinois',
              imageUrl: 'https://picsum.photos/400/300?random=2',
              createdAt: DateTime.now().subtract(const Duration(days: 30)),
              updatedAt: DateTime.now().subtract(const Duration(days: 30)),
            ),
          ),
        ]);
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
      body: _isLoading
          ? const Center(child: CircularProgressIndicator())
          : Column(
              children: [
                Container(
                  color: Theme.of(context).colorScheme.primary,
                  child: TabBar(
                    controller: _tabController,
                    labelColor: Colors.white,
                    unselectedLabelColor: Colors.white70,
                    indicatorColor: Colors.white,
                    tabs: const [
                      Tab(text: 'Upcoming', icon: Icon(Icons.schedule)),
                      Tab(text: 'Past', icon: Icon(Icons.history)),
                    ],
                  ),
                ),
                Expanded(
                  child: TabBarView(
                    controller: _tabController,
                    children: [
                      _buildUpcomingTab(),
                      _buildPastTab(),
                    ],
                  ),
                ),
              ],
            ),
    );
  }

  Widget _buildUpcomingTab() {
    if (_upcomingSermons.isEmpty) {
      return _buildEmptyState(
        icon: Icons.schedule,
        title: 'No Upcoming Sermons',
        message: 'Check back later for new church events and sermons.',
      );
    }

    return RefreshIndicator(
      onRefresh: _loadSermons,
      child: ListView.builder(
        padding: const EdgeInsets.all(16),
        itemCount: _upcomingSermons.length,
        itemBuilder: (context, index) {
          final sermon = _upcomingSermons[index];
          return Padding(
            padding: const EdgeInsets.only(bottom: 16),
            child: SermonCard(sermon: sermon),
          );
        },
      ),
    );
  }

  Widget _buildPastTab() {
    if (_pastSermons.isEmpty) {
      return _buildEmptyState(
        icon: Icons.history,
        title: 'No Past Sermons',
        message: 'Past sermons will appear here once they\'re completed.',
      );
    }

    return RefreshIndicator(
      onRefresh: _loadSermons,
      child: ListView.builder(
        padding: const EdgeInsets.all(16),
        itemCount: _pastSermons.length,
        itemBuilder: (context, index) {
          final sermon = _pastSermons[index];
          return Padding(
            padding: const EdgeInsets.only(bottom: 16),
            child: SermonCard(sermon: sermon),
          );
        },
      ),
    );
  }

  Widget _buildEmptyState({
    required IconData icon,
    required String title,
    required String message,
  }) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(32),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(
              icon,
              size: 80,
              color: Theme.of(context).colorScheme.primary.withOpacity(0.5),
            ),
            const SizedBox(height: 24),
            Text(
              title,
              style: Theme.of(context).textTheme.headlineMedium,
            ),
            const SizedBox(height: 8),
            Text(
              message,
              style: Theme.of(context).textTheme.bodyLarge?.copyWith(
                color: Theme.of(context).colorScheme.onSurface.withOpacity(0.7),
              ),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 32),
            ElevatedButton.icon(
              onPressed: _loadSermons,
              icon: const Icon(Icons.refresh),
              label: const Text('Refresh'),
            ),
          ],
        ),
      ),
    );
  }
}
