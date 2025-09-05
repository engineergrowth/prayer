import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/models/prayer.dart';
import '../widgets/prayer_request_card.dart';
import '../widgets/prayer_task_card.dart';
import '../widgets/prayer_fab.dart';

class PrayerPage extends ConsumerStatefulWidget {
  const PrayerPage({super.key});

  @override
  ConsumerState<PrayerPage> createState() => _PrayerPageState();
}

class _PrayerPageState extends ConsumerState<PrayerPage> with TickerProviderStateMixin {
  late TabController _tabController;
  final List<PrayerRequest> _requests = [];
  PrayerTask? _currentTask;
  bool _isLoading = false;
  bool _canPostRequest = false;

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 2, vsync: this);
    _loadData();
  }

  @override
  void dispose() {
    _tabController.dispose();
    super.dispose();
  }

  Future<void> _loadData() async {
    setState(() {
      _isLoading = true;
    });

    try {
      // TODO: Load prayer data from API
      await Future.delayed(const Duration(seconds: 1));
      
      // Mock data
      setState(() {
        _requests.addAll([
          PrayerRequest(
            id: '1',
            title: 'Healing for my mother',
            details: 'My mother is going through chemotherapy and needs prayers for strength and healing.',
            status: 'ACTIVE',
            isAnswered: false,
            createdAt: DateTime.now().subtract(const Duration(hours: 2)),
            user: const PrayerUser(displayName: 'Sarah J.'),
          ),
          PrayerRequest(
            id: '2',
            title: 'Job search guidance',
            details: 'Looking for a new job opportunity and need wisdom in making the right decision.',
            status: 'ACTIVE',
            isAnswered: false,
            createdAt: DateTime.now().subtract(const Duration(days: 1)),
            user: const PrayerUser(displayName: 'Mike D.'),
          ),
        ]);
        
        _currentTask = PrayerTask(
          id: 'task1',
          request: PrayerRequest(
            id: '3',
            title: 'Peace during difficult times',
            details: 'Going through a challenging season and need prayers for peace and strength.',
            status: 'ACTIVE',
            isAnswered: false,
            createdAt: DateTime.now().subtract(const Duration(hours: 4)),
            user: const PrayerUser(displayName: 'Lisa W.'),
          ),
        );
        
        _canPostRequest = true; // Mock: user has completed a prayer task
      });
    } finally {
      setState(() {
        _isLoading = false;
      });
    }
  }

  void _onTaskCompleted() {
    setState(() {
      _currentTask = null;
      _canPostRequest = true;
    });
  }

  void _onRequestCreated(PrayerRequest request) {
    setState(() {
      _requests.insert(0, request);
      _canPostRequest = false; // Reset after posting
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Prayer'),
        bottom: TabBar(
          controller: _tabController,
          tabs: const [
            Tab(text: 'Pray for Others', icon: Icon(Icons.favorite)),
            Tab(text: 'My Requests', icon: Icon(Icons.list)),
          ],
        ),
      ),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator())
          : TabBarView(
              controller: _tabController,
              children: [
                _buildPrayForOthersTab(),
                _buildMyRequestsTab(),
              ],
            ),
      floatingActionButton: PrayerFab(
        canPostRequest: _canPostRequest,
        onRequestCreated: _onRequestCreated,
      ),
    );
  }

  Widget _buildPrayForOthersTab() {
    if (_currentTask != null) {
      return Padding(
        padding: const EdgeInsets.all(16),
        child: PrayerTaskCard(
          task: _currentTask!,
          onCompleted: _onTaskCompleted,
        ),
      );
    }

    return Center(
      child: Padding(
        padding: const EdgeInsets.all(32),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(
              Icons.favorite_border,
              size: 80,
              color: Theme.of(context).colorScheme.primary.withOpacity(0.5),
            ),
            const SizedBox(height: 24),
            Text(
              'No Prayer Tasks Available',
              style: Theme.of(context).textTheme.headlineMedium,
            ),
            const SizedBox(height: 8),
            Text(
              'Check back later for new prayer requests to pray for.',
              style: Theme.of(context).textTheme.bodyLarge?.copyWith(
                color: Theme.of(context).colorScheme.onSurface.withOpacity(0.7),
              ),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 32),
            ElevatedButton.icon(
              onPressed: _loadData,
              icon: const Icon(Icons.refresh),
              label: const Text('Refresh'),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildMyRequestsTab() {
    if (_requests.isEmpty) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(32),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(
                Icons.list_alt,
                size: 80,
                color: Theme.of(context).colorScheme.primary.withOpacity(0.5),
              ),
              const SizedBox(height: 24),
              Text(
                'No Prayer Requests',
                style: Theme.of(context).textTheme.headlineMedium,
              ),
              const SizedBox(height: 8),
              Text(
                'Complete a prayer task to unlock the ability to post your own request.',
                style: Theme.of(context).textTheme.bodyLarge?.copyWith(
                  color: Theme.of(context).colorScheme.onSurface.withOpacity(0.7),
                ),
                textAlign: TextAlign.center,
              ),
            ],
          ),
        ),
      );
    }

    return RefreshIndicator(
      onRefresh: _loadData,
      child: ListView.builder(
        padding: const EdgeInsets.all(16),
        itemCount: _requests.length,
        itemBuilder: (context, index) {
          final request = _requests[index];
          return Padding(
            padding: const EdgeInsets.only(bottom: 16),
            child: PrayerRequestCard(request: request),
          );
        },
      ),
    );
  }
}
