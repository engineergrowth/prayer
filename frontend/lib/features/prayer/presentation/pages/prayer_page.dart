import 'dart:math';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/models/prayer.dart';
import '../../../../core/providers/auth_provider.dart';
import '../widgets/prayer_request_card.dart';
import '../widgets/prayer_task_card.dart';
import '../widgets/prayer_request_dialog.dart';
import '../widgets/prayer_need_dialog.dart';
import '../widgets/prayer_report_dialog.dart';

class PrayerPage extends ConsumerStatefulWidget {
  const PrayerPage({super.key});

  @override
  ConsumerState<PrayerPage> createState() => _PrayerPageState();
}

class _PrayerPageState extends ConsumerState<PrayerPage> with TickerProviderStateMixin {
  late TabController _tabController;
  final List<PrayerRequest> _requests = [];
  final List<PrayerRequest> _availableTasks = []; // Available prayer requests to pray for
  final List<String> _skippedTaskIds = []; // Track which tasks have been skipped
  final List<PrayerMessage> _messages = []; // Messages received for user's requests
  PrayerTask? _currentTask;
  bool _isLoading = false;
  bool _canPostRequest = false; // Start as false - user must pray for someone first
  int _skipsRemaining = 2; // User can skip up to 2 times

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
      // Load prayer data from API
      final apiClient = ref.read(apiClientProvider);
      
      // Load user's own requests for "My Requests" tab
      final requestsResponse = await apiClient.getPrayerRequests(mine: true);
      if (requestsResponse.statusCode == 200) {
        final requestsData = requestsResponse.data as Map<String, dynamic>;
        final requestsList = requestsData['requests'] as List<dynamic>;
        
        setState(() {
          _requests.clear();
          _requests.addAll(requestsList.map((json) => PrayerRequest.fromJson(json)));
        });
      }
      
      // Load available prayer requests for praying (other people's requests)
      final availableResponse = await apiClient.getPrayerRequests(mine: false);
      if (availableResponse.statusCode == 200) {
        final availableData = availableResponse.data as Map<String, dynamic>;
        final availableList = availableData['requests'] as List<dynamic>;
        
        setState(() {
          _availableTasks.clear();
          _availableTasks.addAll(availableList.map((json) => PrayerRequest.fromJson(json)));
          // Set the first task
          _setCurrentTask();
        });
      }
      
      // _canPostRequest stays false - user must complete a prayer task first
    } catch (e) {
      print('Error loading prayer data: $e');
      // Fallback to empty state
      setState(() {
        _requests.clear();
        _availableTasks.clear();
        _currentTask = null;
      });
    } finally {
      setState(() {
        _isLoading = false;
      });
    }
  }

  Future<void> _loadMyRequests() async {
    try {
      // Load user's prayer requests from API
      final apiClient = ref.read(apiClientProvider);
      final requestsResponse = await apiClient.getPrayerRequests(mine: true);
      
      if (requestsResponse.statusCode == 200) {
        final requestsData = requestsResponse.data as Map<String, dynamic>;
        final requestsList = requestsData['requests'] as List<dynamic>;
        
        setState(() {
          _requests.clear();
          _requests.addAll(requestsList.map((json) => PrayerRequest.fromJson(json)));
        });
      }
      
      // Also load messages
      await _loadMessages();
    } catch (e) {
      print('Error loading my requests: $e');
    }
  }
  
  Future<void> _loadMessages() async {
    try {
      final apiClient = ref.read(apiClientProvider);
      final messagesResponse = await apiClient.getPrayerMessages();
      
      if (messagesResponse.statusCode == 200) {
        final messagesData = messagesResponse.data as Map<String, dynamic>;
        final messagesList = messagesData['messages'] as List<dynamic>;
        
        setState(() {
          _messages.clear();
          _messages.addAll(messagesList.map((json) => PrayerMessage.fromJson(json)));
        });
      }
    } catch (e) {
      // Handle error silently for now
      print('Error loading messages: $e');
    }
  }

  void _setCurrentTask() {
    // Get available tasks that haven't been skipped
    final availableUnskippedTasks = _availableTasks
        .where((task) => !_skippedTaskIds.contains(task.id))
        .toList();
    
    if (availableUnskippedTasks.isNotEmpty) {
      // Randomly select from available tasks
      final random = Random();
      final selectedTask = availableUnskippedTasks[random.nextInt(availableUnskippedTasks.length)];
      
      _currentTask = PrayerTask(
        id: 'task_${selectedTask.id}',
        request: selectedTask,
      );
    } else {
      _currentTask = null;
    }
  }

  void _onTaskSkipped() {
    if (_skipsRemaining > 0 && _currentTask != null) {
      setState(() {
        _skipsRemaining--;
        // Add current task to skipped list
        _skippedTaskIds.add(_currentTask!.request.id);
        // Get a new random task
        _setCurrentTask();
      });
      
      // If no more tasks available after skipping, allow posting
      if (_currentTask == null) {
        _canPostRequest = true;
      }
    }
  }

  void _onTaskReported() {
    if (_currentTask != null) {
      showDialog(
        context: context,
        builder: (context) => PrayerReportDialog(
          requestTitle: _currentTask!.request.title,
          onReported: (reason) {
            _handleReport(reason);
          },
        ),
      );
    }
  }

  void _handleReport(String reason) async {
    if (_currentTask != null) {
      try {
        // For development: Check if this is a real UUID (from database) or mock UUID
        final isRealUuid = _currentTask!.request.id.contains('-') && _currentTask!.request.id.length == 36;
        
        if (isRealUuid) {
          // Send report to API for real database requests
          final apiClient = ref.read(apiClientProvider);
          await apiClient.reportPrayerRequest(
            _currentTask!.request.id,
            reason,
          );
        } else {
          // For mock data, just log the report
          print('Reported mock request: ${_currentTask!.request.id} - Reason: $reason');
        }
        
        // Add to skipped list (doesn't count against user's skips)
        setState(() {
          _skippedTaskIds.add(_currentTask!.request.id);
          // Get a new random task
          _setCurrentTask();
        });
        
        // Show confirmation
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text('Thank you for reporting. We\'ll review this request.'),
              backgroundColor: Colors.orange,
            ),
          );
        }
        
        // If no more tasks available after reporting, allow posting
        if (_currentTask == null) {
          _canPostRequest = true;
        }
      } catch (e) {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text('Failed to submit report: ${e.toString()}'),
              backgroundColor: Theme.of(context).colorScheme.error,
            ),
          );
        }
      }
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
          // Don't show success message if user cancels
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
                      Tab(text: 'Prayer', icon: Icon(Icons.favorite)),
                      Tab(text: 'My Requests', icon: Icon(Icons.list)),
                    ],
                  ),
                ),
                Expanded(
                  child: TabBarView(
                    controller: _tabController,
                    children: [
                      _buildPrayForOthersTab(),
                      _buildMyRequestsTab(),
                    ],
                  ),
                ),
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
                    'Someone needs prayer. To post your prayer request, we ask that you pray for someone in our community first.',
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
                onSkipped: _skipsRemaining > 0 ? _onTaskSkipped : null,
                onReported: _onTaskReported,
                skipsRemaining: _skipsRemaining,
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
              'No Prayer Requests Available',
              style: Theme.of(context).textTheme.headlineMedium,
            ),
            const SizedBox(height: 8),
            Text(
              'There are no prayer requests from the community right now. You can still submit your own prayer request using the button below.',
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
                'No Prayer Requests Yet',
                style: Theme.of(context).textTheme.headlineMedium,
              ),
              const SizedBox(height: 16),
              Text(
                'You haven\'t submitted any prayer requests yet. To get started, go to the Prayer tab and pray for someone in our community first.',
                style: Theme.of(context).textTheme.bodyLarge?.copyWith(
                  color: Theme.of(context).colorScheme.onSurface.withOpacity(0.7),
                  height: 1.5,
                ),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 32),
              ElevatedButton.icon(
                onPressed: () {
                  // Switch to the Prayer tab
                  _tabController.animateTo(0);
                },
                icon: const Icon(Icons.favorite),
                label: const Text('Go to Prayer Tab'),
                style: ElevatedButton.styleFrom(
                  padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 12),
                ),
              ),
            ],
          ),
        ),
      );
    }

    return RefreshIndicator(
      onRefresh: _loadData,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          // Messages section
          if (_messages.isNotEmpty) ...[
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(16),
              margin: const EdgeInsets.only(bottom: 16),
              decoration: BoxDecoration(
                color: Theme.of(context).colorScheme.primary.withOpacity(0.1),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(
                  color: Theme.of(context).colorScheme.primary.withOpacity(0.3),
                ),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Icon(
                        Icons.message,
                        color: Theme.of(context).colorScheme.primary,
                        size: 20,
                      ),
                      const SizedBox(width: 8),
                      Text(
                        'Encouraging Messages (${_messages.length})',
                        style: Theme.of(context).textTheme.titleMedium?.copyWith(
                          color: Theme.of(context).colorScheme.primary,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Text(
                    'You have received ${_messages.length} encouraging message${_messages.length == 1 ? '' : 's'} from people who prayed for you. 💝',
                    style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                      color: Theme.of(context).colorScheme.onSurface.withOpacity(0.8),
                    ),
                  ),
                  const SizedBox(height: 12),
                  ElevatedButton.icon(
                    onPressed: () => _showMessagesDialog(),
                    icon: const Icon(Icons.favorite, size: 18),
                    label: const Text('Read Encouraging Words'),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: Theme.of(context).colorScheme.primary,
                      foregroundColor: Colors.white,
                      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(12),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],
          
          // Prayer requests
          ..._requests.map((request) {
            final messageCount = _messages.where((m) => m.requestId == request.id).length;
          return Padding(
            padding: const EdgeInsets.only(bottom: 16),
              child: PrayerRequestCard(
                request: request,
                messageCount: messageCount,
                onViewMessages: messageCount > 0 ? () => _showMessagesForRequest(request.id) : null,
              ),
            );
          }).toList(),
        ],
      ),
    );
  }
  
  void _showMessagesDialog() {
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        title: Row(
          children: [
            Icon(
              Icons.favorite,
              color: Theme.of(context).colorScheme.primary,
              size: 24,
            ),
            const SizedBox(width: 12),
            const Text(
              'Prayer Messages',
              style: TextStyle(fontSize: 20, fontWeight: FontWeight.w600),
            ),
          ],
        ),
        content: SizedBox(
          width: double.maxFinite,
          height: 400,
          child: _messages.isEmpty
              ? Center(
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Icon(
                        Icons.favorite_border,
                        size: 48,
                        color: Theme.of(context).colorScheme.onSurface.withOpacity(0.3),
                      ),
                      const SizedBox(height: 16),
                      Text(
                        'No messages yet',
                        style: Theme.of(context).textTheme.titleMedium?.copyWith(
                          color: Theme.of(context).colorScheme.onSurface.withOpacity(0.6),
                        ),
                      ),
                      const SizedBox(height: 8),
                      Text(
                        'When someone prays for you, their encouraging words will appear here.',
                        textAlign: TextAlign.center,
                        style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                          color: Theme.of(context).colorScheme.onSurface.withOpacity(0.5),
                        ),
                      ),
                    ],
                  ),
                )
              : ListView.builder(
                  itemCount: _messages.length,
                  itemBuilder: (context, index) {
                    final message = _messages[index];
                    return Container(
                      margin: const EdgeInsets.only(bottom: 16),
                      decoration: BoxDecoration(
                        gradient: LinearGradient(
                          begin: Alignment.topLeft,
                          end: Alignment.bottomRight,
                          colors: [
                            Theme.of(context).colorScheme.primary.withOpacity(0.05),
                            Theme.of(context).colorScheme.secondary.withOpacity(0.05),
                          ],
                        ),
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(
                          color: Theme.of(context).colorScheme.primary.withOpacity(0.1),
                          width: 1,
                        ),
                      ),
                      child: Padding(
                        padding: const EdgeInsets.all(16),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            // Header with heart icon and request title
                            Row(
                              children: [
                                Container(
                                  padding: const EdgeInsets.all(6),
                                  decoration: BoxDecoration(
                                    color: Theme.of(context).colorScheme.primary.withOpacity(0.1),
                                    borderRadius: BorderRadius.circular(20),
                                  ),
                                  child: Icon(
                                    Icons.favorite,
                                    color: Theme.of(context).colorScheme.primary,
                                    size: 16,
                                  ),
                                ),
                                const SizedBox(width: 12),
                                Expanded(
                                  child: Text(
                                    'Prayed for: ${message.requestTitle}',
                                    style: Theme.of(context).textTheme.titleSmall?.copyWith(
                                      fontWeight: FontWeight.w600,
                                      color: Theme.of(context).colorScheme.primary,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 12),
                            
                            // Message content with quote styling
                            Container(
                              padding: const EdgeInsets.all(12),
                              decoration: BoxDecoration(
                                color: Colors.white.withOpacity(0.7),
                                borderRadius: BorderRadius.circular(8),
                                border: Border.all(
                                  color: Theme.of(context).colorScheme.primary.withOpacity(0.2),
                                  width: 1,
                                ),
                              ),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    '"${message.message}"',
                                    style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                                      fontStyle: FontStyle.italic,
                                      height: 1.4,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            const SizedBox(height: 12),
                            
                            // Footer with sender and date
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Row(
                                  children: [
                                    Icon(
                                      Icons.person,
                                      size: 16,
                                      color: Theme.of(context).colorScheme.onSurface.withOpacity(0.6),
                                    ),
                                    const SizedBox(width: 4),
                                    Text(
                                      'With love from ${message.intercessorName}',
                                      style: Theme.of(context).textTheme.bodySmall?.copyWith(
                                        color: Theme.of(context).colorScheme.onSurface.withOpacity(0.7),
                                        fontWeight: FontWeight.w500,
                                      ),
                                    ),
                                  ],
                                ),
                                Text(
                                  _formatDate(message.createdAt),
                                  style: Theme.of(context).textTheme.bodySmall?.copyWith(
                                    color: Theme.of(context).colorScheme.onSurface.withOpacity(0.5),
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                    );
                  },
                ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(),
            style: TextButton.styleFrom(
              padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 12),
            ),
            child: const Text(
              'Blessed',
              style: TextStyle(fontSize: 16, fontWeight: FontWeight.w500),
            ),
          ),
        ],
      ),
    );
  }
  
  void _showMessagesForRequest(String requestId) {
    final requestMessages = _messages.where((m) => m.requestId == requestId).toList();
    final request = _requests.firstWhere((r) => r.id == requestId);
    
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        title: Row(
          children: [
            Icon(
              Icons.favorite,
              color: Theme.of(context).colorScheme.primary,
              size: 24,
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Text(
                'Prayer for "${request.title}"',
                style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w600),
              ),
            ),
          ],
        ),
        content: SizedBox(
          width: double.maxFinite,
          height: 300,
          child: requestMessages.isEmpty
              ? Center(
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Icon(
                        Icons.favorite_border,
                        size: 48,
                        color: Theme.of(context).colorScheme.onSurface.withOpacity(0.3),
                      ),
                      const SizedBox(height: 16),
                      Text(
                        'No messages yet',
                        style: Theme.of(context).textTheme.titleMedium?.copyWith(
                          color: Theme.of(context).colorScheme.onSurface.withOpacity(0.6),
                        ),
                      ),
                      const SizedBox(height: 8),
                      Text(
                        'When someone prays for this request, their encouraging words will appear here.',
                        textAlign: TextAlign.center,
                        style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                          color: Theme.of(context).colorScheme.onSurface.withOpacity(0.5),
                        ),
                      ),
                    ],
                  ),
                )
              : ListView.builder(
                  itemCount: requestMessages.length,
                  itemBuilder: (context, index) {
                    final message = requestMessages[index];
                    return Container(
                      margin: const EdgeInsets.only(bottom: 16),
                      decoration: BoxDecoration(
                        gradient: LinearGradient(
                          begin: Alignment.topLeft,
                          end: Alignment.bottomRight,
                          colors: [
                            Theme.of(context).colorScheme.primary.withOpacity(0.05),
                            Theme.of(context).colorScheme.secondary.withOpacity(0.05),
                          ],
                        ),
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(
                          color: Theme.of(context).colorScheme.primary.withOpacity(0.1),
                          width: 1,
                        ),
                      ),
                      child: Padding(
                        padding: const EdgeInsets.all(16),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            // Message content with quote styling
                            Container(
                              padding: const EdgeInsets.all(12),
                              decoration: BoxDecoration(
                                color: Colors.white.withOpacity(0.7),
                                borderRadius: BorderRadius.circular(8),
                                border: Border.all(
                                  color: Theme.of(context).colorScheme.primary.withOpacity(0.2),
                                  width: 1,
                                ),
                              ),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    '"${message.message}"',
                                    style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                                      fontStyle: FontStyle.italic,
                                      height: 1.4,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            const SizedBox(height: 12),
                            
                            // Footer with sender and date
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Row(
                                  children: [
                                    Icon(
                                      Icons.person,
                                      size: 16,
                                      color: Theme.of(context).colorScheme.onSurface.withOpacity(0.6),
                                    ),
                                    const SizedBox(width: 4),
                                    Text(
                                      'With love from ${message.intercessorName}',
                                      style: Theme.of(context).textTheme.bodySmall?.copyWith(
                                        color: Theme.of(context).colorScheme.onSurface.withOpacity(0.7),
                                        fontWeight: FontWeight.w500,
                                      ),
                                    ),
                                  ],
                                ),
                                Text(
                                  _formatDate(message.createdAt),
                                  style: Theme.of(context).textTheme.bodySmall?.copyWith(
                                    color: Theme.of(context).colorScheme.onSurface.withOpacity(0.5),
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                    );
                  },
                ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(),
            style: TextButton.styleFrom(
              padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 12),
            ),
            child: const Text(
              'Blessed',
              style: TextStyle(fontSize: 16, fontWeight: FontWeight.w500),
            ),
          ),
        ],
      ),
    );
  }
  
  String _formatDate(DateTime date) {
    final now = DateTime.now();
    final difference = now.difference(date);
    
    if (difference.inDays > 0) {
      return '${difference.inDays} day${difference.inDays == 1 ? '' : 's'} ago';
    } else if (difference.inHours > 0) {
      return '${difference.inHours} hour${difference.inHours == 1 ? '' : 's'} ago';
    } else if (difference.inMinutes > 0) {
      return '${difference.inMinutes} minute${difference.inMinutes == 1 ? '' : 's'} ago';
    } else {
      return 'Just now';
    }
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
