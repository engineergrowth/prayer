import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/models/prayer.dart';
import '../widgets/prayer_request_card.dart';
import '../widgets/prayer_task_card.dart';
import '../widgets/prayer_request_dialog.dart';
import '../widgets/prayer_need_dialog.dart';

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
  bool _canPostRequest = false; // Start as false - user must pray for someone first

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 2, vsync: this);
    _tabController.addListener(() {
      setState(() {}); // Rebuild to update title
      
      // Fetch fresh data when switching to "My Requests" tab
      if (_tabController.index == 1) {
        _loadMyRequests();
      }
    });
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
        
        // _canPostRequest stays false - user must complete a prayer task first
      });
    } finally {
      setState(() {
        _isLoading = false;
      });
    }
  }

  Future<void> _loadMyRequests() async {
    try {
      // TODO: Load user's prayer requests from API
      // For now, we'll just refresh the existing data
      // In a real app, this would make an API call to get the user's requests
      await Future.delayed(const Duration(milliseconds: 500));
      
      // The requests list should already be up to date from when they were created
      // This method is here for when we implement the real API call
    } catch (e) {
      // Handle error silently for now
      print('Error loading my requests: $e');
    }
  }

  void _onTaskCompleted() {
    setState(() {
      _currentTask = null;
      _canPostRequest = true;
    });
    
    // Show optional message dialog, then redirect to prayer box
    _showPrayerCompletionDialog();
  }

  void _showPrayerCompletionDialog() {
    showDialog(
      context: context,
      barrierDismissible: false,
      builder: (context) => PrayerCompletionDialog(
        onMessageSubmitted: (message) {
          // TODO: Send message to API if needed
          Navigator.of(context).pop();
          _showPrayerNeedDialog();
        },
        onSkip: () {
          Navigator.of(context).pop();
          _showPrayerNeedDialog();
        },
      ),
    );
  }

  void _showPrayerNeedDialog() {
    showDialog(
      context: context,
      barrierDismissible: false,
      builder: (context) => PrayerNeedDialog(
        onYes: () {
          Navigator.of(context).pop();
          _showPrayerRequestDialog();
        },
        onNo: () {
          Navigator.of(context).pop();
          // User doesn't need prayer, just show success message
          _showPrayerSuccessMessage();
        },
      ),
    );
  }

  void _showPrayerRequestDialog() {
    showDialog(
      context: context,
      barrierDismissible: false,
      builder: (context) => PrayerRequestDialog(
        onSubmit: (title, details) {
          // Add the new prayer request to the list
          final newRequest = PrayerRequest(
            id: DateTime.now().millisecondsSinceEpoch.toString(),
            title: title,
            details: details,
            status: 'ACTIVE',
            isAnswered: false,
            createdAt: DateTime.now(),
            user: const PrayerUser(displayName: 'You'), // Current user
          );
          
          setState(() {
            _requests.insert(0, newRequest); // Add to beginning of list
            _canPostRequest = false; // Reset after posting
          });
          
          Navigator.of(context).pop();
          _showPrayerSuccessMessage();
        },
        onCancel: () {
          Navigator.of(context).pop();
          _showPrayerSuccessMessage();
        },
      ),
    );
  }

  void _showPrayerSuccessMessage() {
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(
        content: Text('Thank you for participating in our prayer community!'),
        backgroundColor: Colors.green,
        duration: Duration(seconds: 3),
      ),
    );
  }

  void _onRequestCreated(PrayerRequest request) {
    setState(() {
      _requests.insert(0, request);
      _canPostRequest = false; // Reset after posting
    });
  }

  String _getCurrentTabTitle() {
    try {
      switch (_tabController.index) {
        case 0:
          return 'Prayer';
        case 1:
          return 'My Requests';
        default:
          return 'Prayer';
      }
    } catch (e) {
      return 'Prayer';
    }
  }

  Widget _buildFlowStep(String number, String text, IconData icon) {
    return Column(
      children: [
        Container(
          width: 40,
          height: 40,
          decoration: BoxDecoration(
            color: Theme.of(context).colorScheme.primary,
            shape: BoxShape.circle,
          ),
          child: Center(
            child: Text(
              number,
              style: const TextStyle(
                color: Colors.white,
                fontWeight: FontWeight.bold,
                fontSize: 16,
              ),
            ),
          ),
        ),
        const SizedBox(height: 8),
        Icon(icon, color: Theme.of(context).colorScheme.primary, size: 20),
        const SizedBox(height: 4),
        Text(
          text,
          style: Theme.of(context).textTheme.bodySmall?.copyWith(
            color: Theme.of(context).colorScheme.primary,
            fontWeight: FontWeight.w500,
          ),
          textAlign: TextAlign.center,
        ),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(_getCurrentTabTitle()),
        bottom: TabBar(
          controller: _tabController,
          labelColor: Colors.white,
          unselectedLabelColor: Colors.white70,
          indicatorColor: Colors.white,
        tabs: const [
          Tab(text: 'Prayer', icon: Icon(Icons.favorite)),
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
    );
  }

  Widget _buildPrayForOthersTab() {
    if (_currentTask != null) {
      return Column(
        children: [
          // Header message when there's a task
          Container(
            width: double.infinity,
            margin: const EdgeInsets.all(16),
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: Theme.of(context).colorScheme.primary.withOpacity(0.1),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(
                color: Theme.of(context).colorScheme.primary.withOpacity(0.3),
              ),
            ),
            child: Row(
              children: [
                Icon(
                  Icons.favorite,
                  color: Theme.of(context).colorScheme.primary,
                  size: 24,
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Text(
                    'Someone needs prayer. Please fill the prayer request below before you submit your prayer request.',
                    style: Theme.of(context).textTheme.bodyLarge?.copyWith(
                      color: Theme.of(context).colorScheme.primary,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                ),
              ],
            ),
          ),
          // Prayer task card
          Expanded(
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              child: PrayerTaskCard(
                task: _currentTask!,
                onCompleted: _onTaskCompleted,
              ),
            ),
          ),
        ],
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
              'All requests have been prayed for',
              style: Theme.of(context).textTheme.headlineMedium,
            ),
            const SizedBox(height: 8),
            Text(
              'We don\'t need you to pray for someone in the community right now, but you can still request prayer using the button below.',
              style: Theme.of(context).textTheme.bodyLarge?.copyWith(
                color: Theme.of(context).colorScheme.onSurface.withOpacity(0.7),
              ),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 32),
            ElevatedButton.icon(
              onPressed: () {
                // Show prayer request dialog directly
                _showPrayerRequestDialog();
              },
              icon: const Icon(Icons.add),
              label: const Text('Request Prayer'),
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
              Container(
                padding: const EdgeInsets.all(24),
                decoration: BoxDecoration(
                  color: Theme.of(context).colorScheme.primary.withOpacity(0.1),
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(
                    color: Theme.of(context).colorScheme.primary.withOpacity(0.3),
                    width: 2,
                  ),
                ),
                child: Column(
                  children: [
                    Icon(
                      Icons.info_outline,
                      size: 48,
                      color: Theme.of(context).colorScheme.primary,
                    ),
                    const SizedBox(height: 16),
                    Text(
                      'Prayer Chain Flow',
                      style: Theme.of(context).textTheme.headlineSmall?.copyWith(
                        color: Theme.of(context).colorScheme.primary,
                        fontWeight: FontWeight.bold,
                      ),
                      textAlign: TextAlign.center,
                    ),
                    const SizedBox(height: 12),
                    Text(
                      'To keep the prayer chain flowing, you must first pray for someone else before you can submit your own prayer request.',
                      style: Theme.of(context).textTheme.bodyLarge?.copyWith(
                        color: Theme.of(context).colorScheme.onSurface,
                        height: 1.5,
                      ),
                      textAlign: TextAlign.center,
                    ),
                    const SizedBox(height: 16),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceEvenly,
                      children: [
                        _buildFlowStep('1', 'Pray for Others', Icons.favorite),
                        Icon(Icons.arrow_forward, color: Theme.of(context).colorScheme.primary),
                        _buildFlowStep('2', 'Submit Request', Icons.add_circle),
                      ],
                    ),
                  ],
                ),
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

class PrayerCompletionDialog extends StatefulWidget {
  final Function(String) onMessageSubmitted;
  final VoidCallback onSkip;

  const PrayerCompletionDialog({
    super.key,
    required this.onMessageSubmitted,
    required this.onSkip,
  });

  @override
  State<PrayerCompletionDialog> createState() => _PrayerCompletionDialogState();
}

class _PrayerCompletionDialogState extends State<PrayerCompletionDialog> {
  final _messageController = TextEditingController();
  bool _isSubmitting = false;

  @override
  void dispose() {
    _messageController.dispose();
    super.dispose();
  }

  Future<void> _submitMessage() async {
    if (_messageController.text.trim().isEmpty) {
      widget.onSkip();
      return;
    }

    setState(() {
      _isSubmitting = true;
    });

    try {
      // TODO: Send message to API
      await Future.delayed(const Duration(seconds: 1));
      widget.onMessageSubmitted(_messageController.text.trim());
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Failed to send message: ${e.toString()}'),
            backgroundColor: Theme.of(context).colorScheme.error,
          ),
        );
      }
    } finally {
      if (mounted) {
        setState(() {
          _isSubmitting = false;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: const Row(
        children: [
          Icon(Icons.favorite, color: Colors.green),
          SizedBox(width: 8),
          Text('Prayer Completed!'),
        ],
      ),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'Thank you for praying! Would you like to leave an encouraging message for the person you prayed for?',
            style: TextStyle(fontSize: 16),
          ),
          const SizedBox(height: 16),
          TextField(
            controller: _messageController,
            maxLines: 3,
            decoration: const InputDecoration(
              labelText: 'Message (Optional)',
              hintText: 'Share an encouraging word...',
              border: OutlineInputBorder(),
            ),
          ),
        ],
      ),
      actions: [
        TextButton(
          onPressed: _isSubmitting ? null : widget.onSkip,
          child: const Text('Skip'),
        ),
        ElevatedButton(
          onPressed: _isSubmitting ? null : _submitMessage,
          child: _isSubmitting
              ? const SizedBox(
                  height: 16,
                  width: 16,
                  child: CircularProgressIndicator(strokeWidth: 2),
                )
              : const Text('Send Message'),
        ),
      ],
    );
  }
}
