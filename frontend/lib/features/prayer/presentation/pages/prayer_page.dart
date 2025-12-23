import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/models/prayer.dart';
import '../../../../core/network/api_error_handler.dart';
import '../../../../core/providers/auth_provider.dart';
import '../../../../core/providers/subscription_provider.dart';
import '../../../../core/di/injection.dart';
import '../../../../core/network/api_client.dart';
import '../widgets/prayer_request_card.dart';
import '../widgets/prayer_task_card.dart';
import '../widgets/prayer_request_sheet.dart';
import '../widgets/prayer_report_dialog.dart';
import '../widgets/prayer_message_inbox_dialog.dart';
import '../widgets/prayer_encouragement_sheet.dart';

class PrayerPage extends ConsumerStatefulWidget {
  final bool isActive;
  
  const PrayerPage({super.key, this.isActive = false});

  @override
  ConsumerState<PrayerPage> createState() => _PrayerPageState();
}

class _PrayerPageState extends ConsumerState<PrayerPage> {
  final List<PrayerRequest> _requests = [];
  final List<PrayerMessage> _messages = [];
  final Map<String, List<PrayerMessage>> _requestMessages = {};
  PrayerTask? _currentTask;
  bool _isLoading = false;
  bool _isInDialogFlow = false;
  bool _showMyRequests = false;
  Timer? _prayerTimeoutTimer;
  bool _processingUnseenMessages = false;
  bool _wasActive = false; // Track previous active state

  // Simple daily limits (loaded from backend API)
  int _prayersRemaining = 0; // Pray for others
  int _prayersLimit = 15; // Default fallback, updated from API
  int _requestsRemaining = 0; // Post prayer requests
  int _requestsLimit = 3; // Default fallback, updated from API
  int _skipsRemaining = 0; // Skip prayer requests
  int _skipsLimit = 5; // Default fallback, updated from API
  int _reportsRemaining = 0; // Report requests
  int _reportsLimit = 3; // Default fallback, updated from API
  int _availableCount = 0; // Approximate available prayer requests in queue
  bool _hasAvailableRequests = false; // Whether there are prayer requests available to pray for
  bool _isUserBanned = false; // Whether user is banned from prayer feature

  @override
  void initState() {
    super.initState();
    _wasActive = widget.isActive;
    _loadData();
  }

  @override
  void didUpdateWidget(PrayerPage oldWidget) {
    super.didUpdateWidget(oldWidget);
    // If tab just became active (wasn't active before, now is), reload messages to check for new ones
    // But don't auto-show popup - let the button notify them instead
    if (!oldWidget.isActive && widget.isActive && !_isInDialogFlow) {
      _wasActive = true;
      // Reload messages when navigating back to Prayer tab (button will update if new messages exist)
      _loadMessages();
    } else if (!widget.isActive) {
      _wasActive = false;
    }
  }

  @override
  void dispose() {
    _prayerTimeoutTimer?.cancel();

    // Modal handles cleanup when dismissed
    // No need to cancel here since modal .then() handles it

    super.dispose();
  }

  // Helper that safely shows a SnackBar only when the widget is still mounted.
  void _showSnackBar(SnackBar snack) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(snack);
  }

  Future<void> _loadData() async {
    setState(() {
      _isLoading = true;
    });

    try {
      final apiClient = ref.read(apiClientProvider);
      
      // IMPORTANT: Clean up any stale PENDING matches on page load
      // This handles browser refresh, crashes, or force-quit scenarios
      await _cleanupStalePendingMatches();
      
      // Load user's requests
      final requestsResponse = await apiClient.getPrayerRequests(mine: true);
      if (requestsResponse.statusCode == 200) {
        final requestsData = requestsResponse.data as Map<String, dynamic>;
        final requestsList = requestsData['requests'] as List<dynamic>;
        final messagesMap = _buildRequestMessagesMap(requestsList);

        setState(() {
          _requests.clear();
          _requests.addAll(requestsList.map((json) => PrayerRequest.fromJson(json)));
          _requestMessages
            ..clear()
            ..addAll(messagesMap);
        });
      }

      // Load messages
      await _loadMessages();
      
      // Load all limits and availability
      await _loadAllLimits();
      await _loadQueueAvailability();
      
    } catch (e) {
      print('Error loading prayer data: $e');
    } finally {
      if (mounted) {
        setState(() {
          _isLoading = false;
        });
      }
    }
  }

  Future<void> _cleanupStalePendingMatches() async {
    try {
      final apiClient = ref.read(apiClientProvider);
      
      // Get user's pending matches
      final response = await apiClient.getMyPrayerMatches(limit: 100);
      if (response.statusCode == 200) {
        final data = response.data as Map<String, dynamic>;
        final matches = data['matches'] as List<dynamic>;
        
        // Cancel any PENDING matches (these are abandoned from refresh/crash)
        for (final matchData in matches) {
          if (matchData['status'] == 'PENDING') {
            final matchId = matchData['id'] as String;
            print('Cleaning up stale PENDING match: $matchId');
            
            // Fire and forget - don't wait for response
            apiClient.cancelPrayerMatch(matchId).catchError((e) {
              print('Error canceling stale match $matchId: $e');
            });
          }
        }
      }
    } catch (e) {
      print('Error cleaning up stale matches: $e');
      // Don't block page load if cleanup fails
    }
  }

  Future<void> _loadMyRequests() async {
    try {
      final apiClient = ref.read(apiClientProvider);
      final requestsResponse = await apiClient.getPrayerRequests(mine: true);
      
      if (requestsResponse.statusCode == 200) {
        final requestsData = requestsResponse.data as Map<String, dynamic>;
        final requestsList = requestsData['requests'] as List<dynamic>;
        final messagesMap = _buildRequestMessagesMap(requestsList);

        setState(() {
          _requests.clear();
          _requests.addAll(requestsList.map((json) => PrayerRequest.fromJson(json)));
          _requestMessages
            ..clear()
            ..addAll(messagesMap);
        });
      }

      await _loadMessages();
    } catch (e) {
      print('Error loading my requests: $e');
    }
  }
  
  Map<String, List<PrayerMessage>> _buildRequestMessagesMap(List<dynamic> requestJsonList) {
    final map = <String, List<PrayerMessage>>{};

    for (final raw in requestJsonList) {
      if (raw is! Map<String, dynamic>) {
        continue;
      }
      final requestId = raw['id'];
      if (requestId is! String) {
        continue;
      }

      final messagesRaw = raw['messages'];
      if (messagesRaw is! List) {
        continue;
      }

      final requestTitle = (raw['title'] as String?)?.trim();
      final fallbackTitle = (raw['details'] as String?)?.trim();
      final List<PrayerMessage> parsed = [];

      for (final messageRaw in messagesRaw) {
        if (messageRaw is! Map<String, dynamic>) {
          continue;
        }
        final data = Map<String, dynamic>.from(messageRaw);
        data['requestId'] = data['requestId'] ?? requestId;
        data['requestTitle'] = data['requestTitle'] ?? requestTitle ?? fallbackTitle ?? '';
        try {
          parsed.add(PrayerMessage.fromJson(data));
        } catch (e) {
          print('Failed to parse prayer message for request $requestId: $e');
        }
      }

      if (parsed.isNotEmpty) {
        parsed.sort((a, b) => b.createdAt.compareTo(a.createdAt));
        map[requestId] = parsed;
      }
    }

    return map;
  }

  void _mergeMessagesIntoRequestMap(List<PrayerMessage> newMessages) {
    if (newMessages.isEmpty) {
      return;
    }

    for (final message in newMessages) {
      final requestId = message.requestId;
      final existing = List<PrayerMessage>.from(_requestMessages[requestId] ?? const []);
      final hasMessage = existing.any((m) => m.id == message.id);
      if (!hasMessage) {
        existing.add(message);
        existing.sort((a, b) => b.createdAt.compareTo(a.createdAt));
        _requestMessages[requestId] = existing;
      }
    }
  }

  Future<void> _loadMessages() async {
    try {
      final apiClient = ref.read(apiClientProvider);
      final messagesResponse = await apiClient.getPrayerMessages();

      if (messagesResponse.statusCode == 200) {
        final messagesData = messagesResponse.data as Map<String, dynamic>;
        final messagesList = messagesData['messages'] as List<dynamic>;
        final parsedMessages = messagesList
            .map((json) => PrayerMessage.fromJson(json as Map<String, dynamic>))
            .toList();

        setState(() {
          _messages.clear();
          _messages.addAll(parsedMessages);
          _mergeMessagesIntoRequestMap(parsedMessages);
        });

        // Don't auto-show popup - let the button notify users instead
        // Button will show "You have a new message" if unseen messages exist
        // User can click button when ready to view messages
      }
    } catch (e) {
      print('Error loading messages: $e');
    }
  }

  Future<void> _handleUnseenMessages() async {
    if (_processingUnseenMessages || !mounted) {
      return;
    }

    if (_messages.isEmpty) {
      return;
    }

    _processingUnseenMessages = true;
    try {
      final sortedMessages = List<PrayerMessage>.from(_messages)
        ..sort((a, b) => a.createdAt.compareTo(b.createdAt));

      final acknowledgedIds = await _showPrayerMessagesInbox(sortedMessages);
      if (acknowledgedIds.isEmpty) {
        return;
      }

      final idSet = acknowledgedIds.toSet();
      final acknowledgedMessages = sortedMessages.where((message) => idSet.contains(message.id)).toList();

      for (final id in idSet) {
        await _markMessageAsSeen(id);
      }

      if (mounted) {
        setState(() {
          _mergeMessagesIntoRequestMap(acknowledgedMessages);
          _messages.removeWhere((message) => idSet.contains(message.id));
        });
      }
    } finally {
      _processingUnseenMessages = false;
    }
  }

  Future<List<String>> _showPrayerMessagesInbox(List<PrayerMessage> messages) async {
    if (!mounted || messages.isEmpty) {
      return [];
    }

    final result = await showDialog<List<String>>(
      context: context,
      barrierDismissible: false,
      builder: (dialogContext) => PrayerMessagesInboxDialog(
        messages: messages,
      ),
    );

    return result ?? <String>[];
  }

  Future<void> _markMessageAsSeen(String matchId) async {
    try {
      final apiClient = ref.read(apiClientProvider);
      await apiClient.markPrayerMessageSeen(matchId);
    } catch (e) {
      // Log but do not block the user experience
      print('Error marking message as seen: $e');
    }
  }

  Future<void> _deletePrayerRequest(String requestId, String? requestTitle) async {
    // Show confirmation dialog
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        title: const Text('Delete Prayer Request'),
        content: Text(
          requestTitle != null && requestTitle.trim().isNotEmpty
              ? 'Are you sure you want to delete "${requestTitle.trim()}"?'
              : 'Are you sure you want to delete this prayer request?',
          style: const TextStyle(fontSize: 16),
        ),
        actions: [
          TextButton(
            onPressed: () {
              if (!mounted) return;
              Navigator.of(context).pop(false);
            },
            child: const Text('Cancel'),
          ),
          TextButton(
            onPressed: () {
              if (!mounted) return;
              Navigator.of(context).pop(true);
            },
            style: TextButton.styleFrom(
              foregroundColor: Theme.of(context).colorScheme.error,
            ),
            child: const Text('Delete'),
          ),
        ],
      ),
    );

    if (confirmed != true) return;

    try {
      final apiClient = ref.read(apiClientProvider);
      final response = await apiClient.deletePrayerRequest(requestId);

      if (response.statusCode == 200) {
        if (mounted) {
          _showSnackBar(
            const SnackBar(
              content: Text('Prayer request deleted successfully'),
              backgroundColor: Colors.green,
            ),
          );
        }

        // Reload the requests list
        await _loadMyRequests();
      }
      } catch (e) {
      if (mounted) {
        _showSnackBar(
          SnackBar(
            content: Text('Error deleting prayer request: $e'),
            backgroundColor: Colors.red,
          ),
        );
      }
    }
  }

  Future<void> _loadAllLimits() async {
    try {
      final apiClient = ref.read(apiClientProvider);
      final response = await apiClient.getPrayerLimits();
      
      if (response.statusCode == 200) {
        final data = response.data as Map<String, dynamic>;
        setState(() {
          _prayersRemaining = data['prayersRemaining'] as int;
          _prayersLimit = data['prayersLimit'] as int? ?? 15;
          _requestsRemaining = data['requestsRemaining'] as int;
          _requestsLimit = data['requestsLimit'] as int? ?? 3;
          _skipsRemaining = data['skipsRemaining'] as int;
          _skipsLimit = data['skipsLimit'] as int? ?? 5;
          _reportsRemaining = (data['reportsRemaining'] as int?) ?? _reportsRemaining;
          _reportsLimit = (data['reportsLimit'] as int?) ?? _reportsLimit;
          // Proactively hide actions when banned
          final banned = data['isBanned'] as bool?;
          if (banned != null) {
            _isUserBanned = banned;
          }
        });
      }
    } catch (e) {
      print('Error loading limits: $e');
      // Don't change the counts on error - keep current values
    }
  }

  Future<void> _loadQueueAvailability() async {
    try {
      final apiClient = ref.read(apiClientProvider);
      final response = await apiClient.getPrayerQueueAvailability();
      if (!mounted) return;
      if (response.statusCode == 200) {
        final data = response.data as Map<String, dynamic>;
        setState(() {
          _hasAvailableRequests = (data['available'] as bool?) ?? false;
          _availableCount = (data['approxCount'] as int?) ?? 0;
        });
      }
    } catch (e) {
      // If availability check fails, don't show the button to avoid false positives
      if (mounted) {
        setState(() {
          _hasAvailableRequests = false;
          _availableCount = 0;
        });
      }
    }
  }

  Future<void> _loadSkipCount() async {
    try {
      // Calculate skip count based on today's skips
      final today = DateTime.now();
      final startOfDay = DateTime(today.year, today.month, today.day);
      final endOfDay = startOfDay.add(const Duration(days: 1));
      
      final apiClient = ref.read(apiClientProvider);
      final response = await apiClient.getPrayerRequests(mine: false);
      
      if (response.statusCode == 200) {
        // For now, we'll assume 5 skips max and let the backend handle the real count
        // The actual count will be updated when they skip a request
        setState(() {
          _skipsRemaining = 5; // Will be updated when they actually skip
        });
      }
    } catch (e) {
      print('Error loading skip count: $e');
      // Don't change the count on error - keep current value
    }
  }

  Future<void> _loadNextPrayerTask() async {
    try {
      print('Calling getNextPrayerTask API...');
      final apiClient = ref.read(apiClientProvider);
      final response = await apiClient.getNextPrayerTask();
      
      print('API response status: ${response.statusCode}');
      
      if (response.statusCode == 200) {
        final data = response.data as Map<String, dynamic>;
        
        if (data.containsKey('match')) {
          final matchData = data['match'] as Map<String, dynamic>;
          print('Got prayer task: ${matchData['id']}');

          // Extract prayer limit data to keep counter in sync
          final prayerLimitData = data['prayerLimit'] as Map<String, dynamic>?;
          if (prayerLimitData != null) {
            final remaining = prayerLimitData['remaining'] as int?;
            if (remaining != null) {
              print('Current prayers remaining: $remaining');
            }
          }

          if (!mounted) {
            return;
          }

          setState(() {
            _currentTask = PrayerTask(
              id: matchData['id'] as String,
              request: PrayerRequest.fromJson(matchData['request']),
            );
            _isInDialogFlow = false;

            // Update remaining count if available
            if (prayerLimitData != null) {
              final remaining = prayerLimitData['remaining'] as int?;
              if (remaining != null) {
                _prayersRemaining = remaining;
              }
            }
          });

          _startPrayerTimeout();

          if (mounted) {
            _showPrayerTaskModal();
          }
        } else {
          print('No prayer tasks available');

          // Extract prayer limit data if present (e.g., when user hits rate limit)
          final prayerLimitData = data['prayerLimit'] as Map<String, dynamic>?;
          if (prayerLimitData != null) {
            final remaining = prayerLimitData['remaining'] as int?;
              if (remaining != null) {
                print('Updating prayers remaining from API response: $remaining');
                if (mounted) {
                  setState(() {
                    _prayersRemaining = remaining;
                    _currentTask = null;
                    _isInDialogFlow = false;
                  });
                }
                if (remaining <= 0) {
                  WidgetsBinding.instance.addPostFrameCallback((_) {
                    if (mounted) {
                      _showPrayerLimitMessage();
                    }
                  });
                }
                // Refresh availability snapshot separately to keep it accurate
                // and decoupled from task loading results.
                unawaited(_loadQueueAvailability());
                return;
              }
            }

          if (mounted) {
            setState(() {
              _currentTask = null;
              _isInDialogFlow = false;
            });
          }
          // Refresh availability regardless to ensure UI reflects queue state
          unawaited(_loadQueueAvailability());
        }
      } else {
        if (mounted) {
          setState(() {
            _currentTask = null;
            _isInDialogFlow = false;
          });
        }
      }
    } catch (e) {
      print('Error loading next prayer task: ${e}');

      // Check if user is banned
      if (e.toString().contains('suspended') || e.toString().contains('violation of our Terms of Service')) {
        if (mounted) {
          setState(() {
            _isUserBanned = true;
            _currentTask = null;
            _isInDialogFlow = false;
          });
        }
      } else if (mounted) {
        setState(() {
          _currentTask = null;
          _isInDialogFlow = false;
        });
      }
    }
  }


  void _onPrayForOthers() {
    print('Pray for Others clicked. Prayers remaining: $_prayersRemaining, Available requests: $_hasAvailableRequests');
    
    if (_prayersRemaining <= 0) {
      print('Prayer limit reached, showing limit message');
      _showPrayerLimitMessage();
      return;
    }
    
    if (!_hasAvailableRequests) {
      print('No available requests, showing message');
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: const Text('No prayer requests available at this time.'),
          backgroundColor: Theme.of(context).colorScheme.primary,
        ),
      );
      return;
    }
    
    print('Loading next prayer task...');
    setState(() {
      _isInDialogFlow = true;
    });
    
    _loadNextPrayerTask();
  }

  void _onNeedPrayer() {
    if (_requestsRemaining <= 0) {
      _showRequestLimitMessage();
      return;
    }

    setState(() {
      _isInDialogFlow = true;
    });

    _showPrayerRequestSheet();
  }

  void _showPrayerTaskModal() {
    // Capture task at the start to avoid race conditions with setState
    final task = _currentTask;
    if (task == null) {
      print('ERROR: Attempted to show prayer modal with null task');
      return;
    }

    final sheetFuture = showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      useSafeArea: true,
      isDismissible: true,
      enableDrag: true,
      builder: (context) => WillPopScope(
        onWillPop: () async {
          // Handle back button - cancel the match
          final apiClient = ref.read(apiClientProvider);
          apiClient.cancelPrayerMatch(task.id).catchError((e) {
            print('Error cancelling prayer match: $e');
          });
          setState(() {
            _currentTask = null;
          });
          return true;
        },
        child: FractionallySizedBox(
          heightFactor: 1.0,
          child: DecoratedBox(
            decoration: BoxDecoration(
              color: Theme.of(context).scaffoldBackgroundColor,
              borderRadius: const BorderRadius.vertical(top: Radius.circular(20)),
            ),
            child: PrayerTaskCard(
              task: task,
              prayersRemaining: _prayersRemaining,
              onCompleted: () {
                // Use captured task variable to avoid race conditions
                // Clear task BEFORE dismissing to prevent modal cleanup from cancelling
                setState(() {
                  _currentTask = null;
                });

                Navigator.of(context).pop();
                _onTaskCompleted(task);
              },
              onSkipped: () {
                final taskId = task.id;
                final requestId = task.request.id;
                setState(() {
                  _currentTask = null;
                });
                Navigator.of(context).pop();
                _onTaskSkipped(taskId, requestId);
              },
              onReported: (requestDetails) {
                final taskId = task.id;
                final requestId = task.request.id;
                setState(() {
                  _currentTask = null;
                });
                Navigator.of(context).pop();
                _onTaskReported(taskId, requestId, requestDetails);
              },
              skipsRemaining: _skipsRemaining,
              reportsRemaining: _reportsRemaining,
            ),
          ),
        ),
      ),
    );

    sheetFuture.then((_) {
      // Modal dismissed - cleanup if task still active
      // This handles cases like user swiping away or back button
      // If _currentTask is null, it means we're completing it, so don't cancel
      if (_currentTask != null) {
        final taskId = _currentTask!.id;
        final apiClient = ref.read(apiClientProvider);
        apiClient.cancelPrayerMatch(taskId).catchError((e) {
          print('Error cancelling prayer match: $e');
        });
        setState(() {
          _currentTask = null;
        });
      }
    });
  }

  void _onTaskCompleted(PrayerTask task) async {
    // Cancel the timeout timer
    _prayerTimeoutTimer?.cancel();

    setState(() {
      _isInDialogFlow = false;
    });

    // Small delay to let modal dismiss smoothly
    await Future.delayed(const Duration(milliseconds: 300));
    
    if (mounted) {
      _showPrayerCompletionDialog(task);
    }
  }

  void _onTaskSkipped(String? taskId, String? requestId) async {
    // Cancel the timeout timer
    _prayerTimeoutTimer?.cancel();
    
    if (_skipsRemaining > 0 && requestId != null) {
      try {
        final apiClient = ref.read(apiClientProvider);
        final response = await apiClient.skipPrayerRequest(requestId);
        
        if (response.statusCode == 200) {
          final data = response.data as Map<String, dynamic>;
          final skipsRemaining = data['skipsRemaining'] as int;
          
          setState(() {
            _skipsRemaining = skipsRemaining;
            _currentTask = null;
          });
          
          // Refresh all limits to ensure UI is up to date
          await _loadAllLimits();
          
          // Refresh availability and optionally load next task
          await _loadAllLimits();
          await _loadQueueAvailability();
          if (_prayersRemaining > 0 && _hasAvailableRequests) {
            _loadNextPrayerTask();
          }
        } else if (response.statusCode == 429) {
          // Skip limit reached
          final data = response.data as Map<String, dynamic>;
          final skipsRemaining = data['skipsRemaining'] as int;

          setState(() {
            _skipsRemaining = skipsRemaining;
            _currentTask = null;
          });
          
          // Refresh all limits to ensure UI is up to date
          await _loadAllLimits();
          
          _showSnackBar(
            SnackBar(
              content: Text('You have reached your daily skip limit of $_skipsLimit. Please try again tomorrow.'),
              backgroundColor: Theme.of(context).colorScheme.primary,
            ),
          );
          
          await _loadAllLimits();
          await _loadQueueAvailability();
          if (_prayersRemaining > 0 && _hasAvailableRequests) {
            _loadNextPrayerTask();
          }
        }
      } catch (e) {
        print('Error skipping prayer request: $e');
        _showSnackBar(
          SnackBar(
            content: Text('Failed to skip prayer request: ${e.toString()}'),
            backgroundColor: Theme.of(context).colorScheme.error,
          ),
        );
      }
    }
  }

  void _onTaskReported(String? taskId, String? requestId, String requestDetails) {
    if (requestId != null) {
      showDialog(
        context: context,
        builder: (context) => PrayerReportDialog(
          requestTitle: requestDetails,
          onReported: (reason) {
            _handleReport(reason, requestId);
          },
        ),
      );
    }
  }

  void _handleReport(String reason, String requestId) async {
    try {
      final apiClient = ref.read(apiClientProvider);
      await apiClient.reportPrayerRequest(
        requestId,
        reason,
      );
        
        if (mounted) {
          _showSnackBar(
            SnackBar(
              content: const Text('Thank you for reporting. We\'ll review this request.'),
              backgroundColor: Theme.of(context).colorScheme.primary,
            ),
          );
        }
        
        // Clear task if it exists
        setState(() {
          _currentTask = null;
        });
        
        _loadNextPrayerTask();
      } catch (e) {
        if (mounted) {
          _showSnackBar(
            SnackBar(
              content: Text('Failed to submit report: ${e.toString()}'),
              backgroundColor: Theme.of(context).colorScheme.error,
            ),
          );
        }
      }
  }

  void _showPrayerCompletionDialog(PrayerTask task) {
    final primaryColor = Theme.of(context).colorScheme.primary;
    final scaffoldMessenger = ScaffoldMessenger.of(context);

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      useSafeArea: true,
      isDismissible: false,
      builder: (sheetContext) => FractionallySizedBox(
        heightFactor: 0.9,
        child: DecoratedBox(
          decoration: BoxDecoration(
            color: Theme.of(context).scaffoldBackgroundColor,
            borderRadius: const BorderRadius.vertical(top: Radius.circular(20)),
          ),
          child: PrayerEncouragementSheet(
            matchId: task.id,
            onSubmitted: () async {
              await _loadAllLimits();
              if (!mounted) return;
              setState(() {
                _isInDialogFlow = false;
              });
              // Refresh availability independently of limits
              unawaited(_loadQueueAvailability());
              scaffoldMessenger.showSnackBar(
                SnackBar(
                  content: const Text('Thank you for praying! Your encouragement has been sent.'),
                  backgroundColor: primaryColor,
                  duration: const Duration(seconds: 3),
                ),
              );
            },
            onSkip: () async {
              await _loadAllLimits();
              if (!mounted) return;
              setState(() {
                _isInDialogFlow = false;
              });
              // Refresh availability independently of limits
              unawaited(_loadQueueAvailability());
              scaffoldMessenger.showSnackBar(
                SnackBar(
                  content: const Text('Thank you for praying! God bless you.'),
                  backgroundColor: primaryColor,
                  duration: const Duration(seconds: 3),
                ),
              );
            },
          ),
        ),
      ),
    );
  }

  void _showPrayerRequestSheet() {
    final parentContext = context;
    final scaffoldMessenger = ScaffoldMessenger.of(parentContext);
    final theme = Theme.of(parentContext);

    final inlineError = ValueNotifier<String?>(null);

    showModalBottomSheet<bool>(
      context: parentContext,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      useSafeArea: true,
      isDismissible: true,
      enableDrag: true,
      builder: (sheetContext) => WillPopScope(
        onWillPop: () async {
          Navigator.of(sheetContext).pop(false);
          return false;
        },
        child: FractionallySizedBox(
          heightFactor: 1.0,
          child: PrayerRequestSheet(
            requestsRemaining: _requestsRemaining,
            errorNotifier: inlineError,
            onSubmit: (details) async {
              try {
                final apiClient = ref.read(apiClientProvider);
                final response = await apiClient.createPrayerRequest(details: details);

                if (response.statusCode == 201) {
                  final responseData = response.data as Map<String, dynamic>;
                  final requestData = responseData['request'] as Map<String, dynamic>;

                  final newRequest = PrayerRequest.fromJson(requestData);

                  if (mounted) {
                    setState(() {
                      _requests.insert(0, newRequest);
                      _isInDialogFlow = false;
                    });
                  }

                  await _loadAllLimits();
                  Navigator.of(sheetContext).pop(true);
                  return true;
                } else {
                  throw Exception('Failed to create prayer request');
                }
              } catch (e) {
                print('Error creating prayer request: $e');

                final errorInfo = ApiErrorHandler.parseError(e);

                // Check if user is banned
                if (ApiErrorHandler.isBanError(e)) {
                  if (mounted) {
                    setState(() {
                      _isUserBanned = true;
                      _isInDialogFlow = false;
                    });
                  }
                  Navigator.of(sheetContext).pop(false);

                  // Show ban message
                  scaffoldMessenger.showSnackBar(
                    SnackBar(
                      content: Text(errorInfo.message),
                      backgroundColor: theme.colorScheme.error,
                      duration: const Duration(seconds: 8),
                    ),
                  );
                  return false;
                }

                if (mounted) {
                  // Show inline error instead of snackbar for Tier 2 and keep the sheet open
                  inlineError
                    ..value = null
                    ..value = errorInfo.message;
                }
                return false;
              }
            },
            onCancel: () {
              Navigator.of(sheetContext).pop(false);
            },
          ),
        ),
      ),
    ).then((result) {
      if (result == true) {
        _showRequestSuccessMessage();
      } else {
        if (mounted) {
          setState(() {
            _isInDialogFlow = false;
          });
        }
      }
    });
  }

  void _showThankYouMessage() {
    showDialog(
      context: context,
      barrierDismissible: false,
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
              'Thank You for Your Heart',
              style: TextStyle(fontSize: 20, fontWeight: FontWeight.w600),
            ),
          ],
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(
              Icons.favorite,
              color: Theme.of(context).colorScheme.primary.withOpacity(0.7),
              size: 48,
            ),
            const SizedBox(height: 16),
            Text(
              'What a blessing you have been to our community today!',
              style: Theme.of(context).textTheme.titleMedium?.copyWith(
                fontWeight: FontWeight.w600,
                color: Theme.of(context).colorScheme.primary,
              ),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 12),
            Text(
              'Your prayers have touched hearts and brought hope. We invite you to come back tomorrow to continue being a light in our community.',
              style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                height: 1.4,
                color: Theme.of(context).colorScheme.onSurface.withOpacity(0.8),
              ),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 16),
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: Theme.of(context).colorScheme.primary.withOpacity(0.1),
                borderRadius: BorderRadius.circular(8),
                border: Border.all(
                  color: Theme.of(context).colorScheme.primary.withOpacity(0.2),
                ),
              ),
              child: Row(
                children: [
                  Icon(
                    Icons.schedule,
                    color: Theme.of(context).colorScheme.primary,
                    size: 16,
                  ),
                  const SizedBox(width: 8),
                  Text(
                    'Come back tomorrow to pray for others again',
                    style: Theme.of(context).textTheme.bodySmall?.copyWith(
                      color: Theme.of(context).colorScheme.primary,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
        actions: [
          ElevatedButton(
            onPressed: () {
              if (!mounted) return;
              Navigator.of(context).pop();
              // Clear current task and go back to main screen
    setState(() {
                _currentTask = null;
              });
            },
            style: ElevatedButton.styleFrom(
              backgroundColor: Theme.of(context).colorScheme.primary,
              foregroundColor: Colors.white,
              padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 12),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(12),
              ),
            ),
            child: const Text(
              'Blessed to Return Tomorrow',
              style: TextStyle(fontSize: 16, fontWeight: FontWeight.w500),
            ),
          ),
        ],
      ),
    );
  }

  void _showRequestSuccessMessage() {
    showDialog(
      context: context,
      barrierDismissible: false,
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
              'Prayer Request Sent',
              style: TextStyle(fontSize: 20, fontWeight: FontWeight.w600),
            ),
          ],
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              'Your prayer request has been shared with our community.',
              style: Theme.of(context).textTheme.titleMedium?.copyWith(
                fontWeight: FontWeight.w600,
                color: Theme.of(context).colorScheme.primary,
              ),
              textAlign: TextAlign.center,
            ),
          ],
        ),
        actions: [
          ElevatedButton(
            onPressed: () {
              if (!mounted) return;
              Navigator.of(context).pop();
            },
            style: ElevatedButton.styleFrom(
              backgroundColor: Theme.of(context).colorScheme.primary,
              foregroundColor: Colors.white,
              padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 12),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(12),
              ),
            ),
            child: const Text(
              'Amen',
              style: TextStyle(fontSize: 16, fontWeight: FontWeight.w500),
            ),
          ),
        ],
      ),
    );
  }

  void _showPrayerLimitMessage() {
    showDialog(
      context: context,
      barrierDismissible: false,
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
              'Daily Prayer Limit Reached',
              style: TextStyle(fontSize: 20, fontWeight: FontWeight.w600),
            ),
          ],
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(
              Icons.favorite,
              color: Theme.of(context).colorScheme.primary.withOpacity(0.7),
              size: 48,
            ),
            const SizedBox(height: 16),
            Text(
              'Thank you for your faithful prayers today!',
              style: Theme.of(context).textTheme.titleMedium?.copyWith(
                fontWeight: FontWeight.w600,
                color: Theme.of(context).colorScheme.primary,
              ),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 12),
            Text(
              'You have reached your daily limit of $_prayersLimit prayers for others. You can still share your own prayer needs.',
              style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                height: 1.4,
                color: Theme.of(context).colorScheme.onSurface.withOpacity(0.8),
              ),
              textAlign: TextAlign.center,
            ),
          ],
        ),
        actions: [
          ElevatedButton(
            onPressed: () {
              if (!mounted) return;
              Navigator.of(context).pop();
            },
            style: ElevatedButton.styleFrom(
              backgroundColor: Theme.of(context).colorScheme.primary,
              foregroundColor: Colors.white,
              padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 12),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(12),
              ),
            ),
            child: const Text(
              'Amen',
              style: TextStyle(fontSize: 16, fontWeight: FontWeight.w500),
            ),
          ),
        ],
      ),
    );
  }

  void _showRequestLimitMessage() {
    showDialog(
      context: context,
      barrierDismissible: false,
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
              'Daily Request Limit Reached',
              style: TextStyle(fontSize: 20, fontWeight: FontWeight.w600),
            ),
          ],
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(
              Icons.favorite,
              color: Theme.of(context).colorScheme.primary.withOpacity(0.7),
              size: 48,
            ),
            const SizedBox(height: 16),
            Text(
              "You've shared all $_requestsLimit prayer requests for today.",
              style: Theme.of(context).textTheme.titleMedium?.copyWith(
                fontWeight: FontWeight.w600,
                color: Theme.of(context).colorScheme.primary,
              ),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 12),
            Text(
              'Thank you for trusting the community with your needs. Please come back tomorrow to share new requests.',
              style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                height: 1.4,
                color: Theme.of(context).colorScheme.onSurface.withOpacity(0.8),
              ),
              textAlign: TextAlign.center,
            ),
          ],
        ),
        actions: [
          ElevatedButton(
            onPressed: () {
              if (!mounted) return;
              Navigator.of(context).pop();
            },
            style: ElevatedButton.styleFrom(
              backgroundColor: Theme.of(context).colorScheme.primary,
              foregroundColor: Colors.white,
              padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 12),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(12),
              ),
            ),
            child: const Text(
              'Amen',
              style: TextStyle(fontSize: 16, fontWeight: FontWeight.w500),
            ),
          ),
        ],
      ),
    );
  }

  String _getPrayerMessage() {
    if (_prayersRemaining <= 0) {
      return "Wow—you prayed for $_prayersLimit people today. Thank you for praying for our community!";
    } else if (_prayersRemaining == 1) {
      return 'You can pray for 1 more person today.';
    } else {
      return 'You can pray for $_prayersRemaining more people today.';
    }
  }

  String _getRequestMessage() {
    if (_requestsRemaining <= 0) {
      return "You've shared all $_requestsLimit of your prayer requests for today. New prayer requests will be available tomorrow.";
    } else if (_requestsRemaining == 1) {
      return 'You can request prayer 1 more time today.';
    } else {
      return 'You can request prayer $_requestsRemaining more times today.';
    }
  }

  String _getWelcomeMessage() {
    // If user is out of both pray-for-others and request limits,
    // show a single, warm message instead of the default prompt.
    if (_prayersRemaining <= 0 && _requestsRemaining <= 0) {
      return "Thank you for being part of our prayer community today. You've prayed for $_prayersLimit people and shared your $_requestsLimit requests. Come back tomorrow for more opportunities.";
    }

    // If there are no requests available to pray for, keep the prompt focused on requesting prayer
    if (!_hasAvailableRequests) {
      return 'Welcome! Do you need prayer today?';
    }

    return 'Welcome! Do you need prayer today, or would you like to pray for someone else?';
  }

  String _getStatusText() {
    List<String> messages = [];
    
    if (_prayersRemaining > 0) {
      messages.add(_getPrayerMessage());
    }
    
    if (_requestsRemaining > 0) {
      messages.add(_getRequestMessage());
    }
    
    return messages.join(' • ');
  }

  void _startPrayerTimeout() {
    // Cancel any existing timer
    _prayerTimeoutTimer?.cancel();
    
    // Start a 30-minute timer
    _prayerTimeoutTimer = Timer(const Duration(minutes: 30), () {
      _cancelCurrentPrayerMatch();
    });
  }

  void _cancelCurrentPrayerMatch() {
    if (_currentTask != null) {
      print('Prayer match timed out, cancelling: ${_currentTask!.id}');
      
      // Cancel the match on the backend
      final apiClient = ref.read(apiClientProvider);
      apiClient.cancelPrayerMatch(_currentTask!.id).catchError((error) {
        print('Error cancelling prayer match: $error');
      });
      
      // Clear the current task
      setState(() {
        _currentTask = null;
        _isInDialogFlow = false;
      });
      
      // Show a message to the user
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: const Text('Prayer session timed out. The request has been returned to the queue.'),
            backgroundColor: Theme.of(context).colorScheme.primary,
            duration: const Duration(seconds: 3),
          ),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    // Check subscription status and whitelist
    return FutureBuilder<bool>(
      future: _checkPremiumAccess(),
      builder: (context, snapshot) {
        // Show loading while checking
        if (snapshot.connectionState == ConnectionState.waiting) {
          return const Scaffold(
            body: Center(child: CircularProgressIndicator()),
          );
        }

        // If user doesn't have premium access, show premium gate
        final hasPremiumAccess = snapshot.data ?? false;
        if (!hasPremiumAccess) {
          return _buildPremiumGate();
        }

        // User has premium access, show normal prayer page
        return Scaffold(
          body: _isLoading
              ? const Center(child: CircularProgressIndicator())
              : _showMyRequests
                  ? _buildMyRequestsView()
                  : _buildPrayForOthersTab(),
        );
      },
    );
  }

  Future<bool> _checkPremiumAccess() async {
    // Check whitelist first
    try {
      final apiClient = getIt<ApiClient>();
      final whitelistResponse = await apiClient.checkWhitelist();
      if (whitelistResponse.statusCode == 200) {
        final data = whitelistResponse.data as Map<String, dynamic>;
        final isWhitelisted = data['isWhitelisted'] == true;
        if (isWhitelisted) {
          return true; // Whitelist bypass
        }
      }
    } catch (e) {
      print('Error checking whitelist: $e');
    }

    // Check subscription status
    final subscriptionState = ref.read(hasSubscriptionProvider);
    return subscriptionState.when(
      data: (hasSubscription) => hasSubscription,
      loading: () => false,
      error: (_, __) => false,
    );
  }

  Widget _buildPremiumGate() {
    return Scaffold(
      body: SafeArea(
        child: Center(
          child: Padding(
            padding: const EdgeInsets.all(32.0),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                // Lock icon
                Container(
                  padding: const EdgeInsets.all(24),
                  decoration: BoxDecoration(
                    color: Theme.of(context).colorScheme.primary.withOpacity(0.1),
                    shape: BoxShape.circle,
                  ),
                  child: Icon(
                    Icons.lock_outline,
                    size: 64,
                    color: Theme.of(context).colorScheme.primary,
                  ),
                ),
                const SizedBox(height: 32),

                // Title
                Text(
                  'Prayer Community',
                  style: Theme.of(context).textTheme.headlineMedium?.copyWith(
                    fontWeight: FontWeight.bold,
                  ),
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 16),

                // Message
                Text(
                  'To keep our prayer community safe, clean, and moderated, we require a premium subscription.',
                  style: Theme.of(context).textTheme.bodyLarge?.copyWith(
                    color: Colors.grey[600],
                    height: 1.5,
                  ),
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 32),

                // Features list
                _buildFeatureItem(Icons.shield_outlined, 'Safe & Moderated Community'),
                const SizedBox(height: 12),
                _buildFeatureItem(Icons.people_outline, 'Connect with Believers'),
                const SizedBox(height: 12),
                _buildFeatureItem(Icons.favorite_border, 'Share Prayer Requests'),
                const SizedBox(height: 12),
                _buildFeatureItem(Icons.check_circle_outline, '7-Day Free Trial'),
                const SizedBox(height: 32),

                // CTA Button
                SizedBox(
                  width: double.infinity,
                  child: ElevatedButton(
                    onPressed: () {
                      context.push('/paywall');
                    },
                    style: ElevatedButton.styleFrom(
                      padding: const EdgeInsets.symmetric(vertical: 16),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(12),
                      ),
                    ),
                    child: const Text(
                      'Start Free Trial',
                      style: TextStyle(
                        fontSize: 16,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                ),
                const SizedBox(height: 16),

                // Restore purchases link
                TextButton(
                  onPressed: () async {
                    try {
                      await ref.read(subscriptionNotifierProvider.notifier).restorePurchases();
                      setState(() {}); // Refresh to recheck subscription
                    } catch (e) {
                      if (mounted) {
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(content: Text('Failed to restore purchases: $e')),
                        );
                      }
                    }
                  },
                  child: Text(
                    'Restore Purchases',
                    style: TextStyle(
                      color: Colors.grey[600],
                      decoration: TextDecoration.underline,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildFeatureItem(IconData icon, String text) {
    return Row(
      children: [
        Icon(icon, color: Theme.of(context).colorScheme.primary, size: 24),
        const SizedBox(width: 12),
        Expanded(
          child: Text(
            text,
            style: Theme.of(context).textTheme.bodyMedium,
          ),
        ),
      ],
    );
  }

  Widget _buildPrayForOthersTab() {
    // Show blank background during dialog flow
    if (_isInDialogFlow) {
      return Container(
        color: Theme.of(context).scaffoldBackgroundColor,
        child: const Center(
          child: CircularProgressIndicator(),
        ),
      );
    }
    
    // Prayer task now shown as modal, not full page

    // Main screen with premium styling - vertically centered
    return SafeArea(
      child: Stack(
        children: [
          // Main content
          Center(
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(24),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.center,
                mainAxisSize: MainAxisSize.min,
                children: [
            // Cross image at the top
            Image.asset(
              'assets/images/cross.PNG',
              height: 180,
              width: 180,
              fit: BoxFit.contain,
              errorBuilder: (context, error, stackTrace) {
                // Fallback if image fails to load
                return Container(
                  height: 180,
                  width: 180,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    gradient: LinearGradient(
                      begin: Alignment.topLeft,
                      end: Alignment.bottomRight,
                      colors: [
                        Theme.of(context).colorScheme.primary,
                        Theme.of(context).colorScheme.primary.withOpacity(0.8),
                      ],
                    ),
                  ),
                  child: Icon(
                    Icons.close,
                    size: 90,
                    color: Colors.white,
                  ),
                );
              },
            ),
            const SizedBox(height: 40),
                // Warm welcome heading
                Text(
                  'Christ Growth',
                  style: Theme.of(context).textTheme.displaySmall?.copyWith(
                    fontWeight: FontWeight.bold,
                    color: Theme.of(context).colorScheme.primary,
                    letterSpacing: -0.5,
                    fontSize: 32,
                  ),
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 8),
                // Warm subtitle
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 16.0),
                  child: Text(
                    _getWelcomeMessage(),
                    style: Theme.of(context).textTheme.bodyLarge?.copyWith(
                      color: Theme.of(context).colorScheme.onSurface.withOpacity(0.6),
                      height: 1.6,
                      fontSize: 15,
                    ),
                    textAlign: TextAlign.center,
                  ),
                ),
            const SizedBox(height: 32),

            // Premium action buttons - constrained width for tablets
            ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 500),
              child: Column(
                children: [
                  // Show suspended message if user is banned from prayer
                  if (_isUserBanned) ...[
                    Container(
                      padding: const EdgeInsets.all(28),
                      decoration: BoxDecoration(
                        gradient: LinearGradient(
                          begin: Alignment.topLeft,
                          end: Alignment.bottomRight,
                          colors: [
                            Theme.of(context).colorScheme.surfaceVariant,
                            Theme.of(context).colorScheme.surface,
                          ],
                        ),
                        borderRadius: BorderRadius.circular(20),
                        border: Border.all(
                          color: Theme.of(context).colorScheme.outline.withOpacity(0.2),
                          width: 1,
                        ),
                      ),
                      child: Column(
                        children: [
                          Container(
                            padding: const EdgeInsets.all(16),
                            decoration: BoxDecoration(
                              color: Theme.of(context).colorScheme.primary.withOpacity(0.1),
                              shape: BoxShape.circle,
                            ),
                            child: Icon(
                              Icons.info_outline,
                              color: Theme.of(context).colorScheme.primary,
                              size: 40,
                            ),
                          ),
                          const SizedBox(height: 20),
                          Text(
                            'Prayer Feature Suspended',
                            style: Theme.of(context).textTheme.titleLarge?.copyWith(
                              color: Theme.of(context).colorScheme.onSurface,
                              fontWeight: FontWeight.bold,
                            ),
                            textAlign: TextAlign.center,
                          ),
                          const SizedBox(height: 16),
                          Text(
                            'Your prayer feature is currently suspended due to a possible violation of our Terms of Service.',
                            style: Theme.of(context).textTheme.bodyLarge?.copyWith(
                              height: 1.6,
                              color: Theme.of(context).colorScheme.onSurface.withOpacity(0.85),
                            ),
                            textAlign: TextAlign.center,
                          ),
                          const SizedBox(height: 16),
                          Container(
                            padding: const EdgeInsets.all(16),
                            decoration: BoxDecoration(
                              color: Theme.of(context).colorScheme.primary.withOpacity(0.05),
                              borderRadius: BorderRadius.circular(12),
                            ),
                            child: Text(
                              'You can still access the rest of the app to strengthen your relationship with Jesus.',
                              style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                                height: 1.5,
                                color: Theme.of(context).colorScheme.primary,
                                fontWeight: FontWeight.w500,
                              ),
                              textAlign: TextAlign.center,
                            ),
                          ),
                          const SizedBox(height: 20),
                          Text(
                            'If this was a mistake, please reach out to support@christgrowth.com',
                            style: Theme.of(context).textTheme.bodySmall?.copyWith(
                              color: Theme.of(context).colorScheme.onSurface.withOpacity(0.6),
                              height: 1.5,
                            ),
                            textAlign: TextAlign.center,
                          ),
                        ],
                      ),
                    ),
                  ]
                  // Show buttons only if user is NOT banned
                  else ...[
                    // Request Prayer first
                    if (_requestsRemaining > 0) ...[
                      Center(
                        child: SizedBox(
                          width: 280,
                        child: OutlinedButton(
                          onPressed: _onNeedPrayer,
                          style: OutlinedButton.styleFrom(
                            foregroundColor: Theme.of(context).colorScheme.primary,
                            backgroundColor: Colors.white,
                            side: BorderSide(
                              color: Theme.of(context).colorScheme.primary.withOpacity(0.35),
                              width: 1,
                            ),
                            padding: const EdgeInsets.symmetric(vertical: 16, horizontal: 14),
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(16),
                            ),
                          ),
                          child: Row(
                            mainAxisAlignment: MainAxisAlignment.center,
                            mainAxisSize: MainAxisSize.min,
                              children: [
                                Transform.translate(
                                  offset: const Offset(0, 1),
                                  child: const Icon(Icons.favorite_outline, size: 18),
                                ),
                                const SizedBox(width: 10),
                                const Text(
                                  'Request Prayer',
                                  style: TextStyle(
                                    fontSize: 16,
                                    fontWeight: FontWeight.w700,
                                    letterSpacing: 0.2,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ),
                    ] else ...[
                      if (!(_prayersRemaining <= 0 && _requestsRemaining <= 0))
                        Padding(
                          padding: const EdgeInsets.symmetric(vertical: 8),
                        child: Text(
                          'You\'ve shared all $_requestsLimit of your prayer requests for today. Thank you for being a blessing to our community.',
                            style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                                  color: Theme.of(context).colorScheme.onSurface.withOpacity(0.7),
                                  height: 1.5,
                                ),
                            textAlign: TextAlign.center,
                          ),
                        ),
                    ],

                    const SizedBox(height: 16),

                    // Then Pray for Others
                    if (_prayersRemaining > 0 && _hasAvailableRequests) ...[
                      Center(
                        child: SizedBox(
                          width: 280,
                        child: OutlinedButton(
                          onPressed: _onPrayForOthers,
                          style: OutlinedButton.styleFrom(
                            foregroundColor: Theme.of(context).colorScheme.primary,
                            backgroundColor: Colors.white,
                            side: BorderSide(
                              color: Theme.of(context).colorScheme.primary.withOpacity(0.35),
                              width: 1,
                            ),
                            padding: const EdgeInsets.symmetric(vertical: 16, horizontal: 14),
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(16),
                            ),
                          ),
                          child: Row(
                            mainAxisAlignment: MainAxisAlignment.center,
                            mainAxisSize: MainAxisSize.min,
                              children: [
                                Transform.translate(
                                  offset: const Offset(0, 1),
                                  child: const Icon(Icons.favorite_outline, size: 18),
                                ),
                                const SizedBox(width: 10),
                                const Text(
                                  'Pray for Others',
                                  style: TextStyle(
                                    fontSize: 16,
                                    fontWeight: FontWeight.w700,
                                    letterSpacing: 0.2,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ),
                      if (_availableCount > 0) ...[
                        const SizedBox(height: 8),
                        Text(
                          _availableCount >= 25
                              ? '25+ people are waiting for prayer.'
                              : _availableCount == 1
                                  ? '1 person is waiting for prayer.'
                                  : '$_availableCount people are waiting for prayer.',
                          style: Theme.of(context).textTheme.bodySmall?.copyWith(
                                color: Theme.of(context).colorScheme.onSurface.withOpacity(0.6),
                              ),
                          textAlign: TextAlign.center,
                        ),
                      ],
                    ] else if (_prayersRemaining <= 0 && !(_requestsRemaining <= 0)) ...[
                      Padding(
                        padding: const EdgeInsets.symmetric(vertical: 8),
                        child: Text(
                          'You\'ve reached your $_prayersLimit prayers for others today. Thank you for praying so faithfully!',
                          style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                                color: Theme.of(context).colorScheme.onSurface.withOpacity(0.7),
                                height: 1.5,
                              ),
                          textAlign: TextAlign.center,
                        ),
                      ),
                    ] else if (!_hasAvailableRequests && !(_prayersRemaining <= 0 && _requestsRemaining <= 0)) ...[
                      Padding(
                        padding: const EdgeInsets.symmetric(vertical: 8),
                        child: Text(
                          'Everyone in our community has been prayed for.',
                          style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                                color: Theme.of(context).colorScheme.onSurface.withOpacity(0.7),
                                height: 1.5,
                              ),
                          textAlign: TextAlign.center,
                        ),
                      ),
                    ],
                  ], // End of else block (buttons)
                ],
              ),
            ),
            const SizedBox(height: 24),
                  // My Prayer Requests button at the bottom - shows "You have a new message" if unseen messages exist
                  if (_requests.isNotEmpty) ...[
                    SizedBox(
                      width: double.infinity,
                      child: TextButton.icon(
                        onPressed: () {
                          // If there are unseen messages, show the message inbox dialog
                          if (_messages.isNotEmpty) {
                            _handleUnseenMessages();
                          } else {
                            // Otherwise, show the requests view as usual
                            setState(() {
                              _showMyRequests = true;
                            });
                          }
                        },
                        icon: Icon(
                          _messages.isNotEmpty ? Icons.message : Icons.list_alt,
                          color: Theme.of(context).colorScheme.primary,
                          size: 20,
                        ),
                        label: Text(
                          _messages.isNotEmpty ? 'You have a new message' : 'My Prayer Requests',
                          style: TextStyle(
                            color: Theme.of(context).colorScheme.primary,
                            fontSize: 16,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                        style: TextButton.styleFrom(
                          padding: const EdgeInsets.symmetric(vertical: 16),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(12),
                          ),
                        ),
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildMyRequestsView() {
    final totalMessages = _requestMessages.values.fold<int>(0, (sum, msgs) => sum + msgs.length);

    return SafeArea(
      child: Container(
        color: Theme.of(context).colorScheme.surface,
        child: Column(
        children: [
          // Premium header matching Reflect's "Your Journey" style
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 16),
            decoration: BoxDecoration(
              color: Colors.white,
              border: Border(
                bottom: BorderSide(
                  color: const Color(0xFFE5E7EB),
                  width: 1,
                ),
              ),
            ),
            child: Row(
              children: [
                Container(
                  decoration: BoxDecoration(
                    color: Theme.of(context).colorScheme.primary.withOpacity(0.1),
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: IconButton(
                    icon: const Icon(Icons.arrow_back, size: 20),
                    onPressed: () {
                      setState(() {
                        _showMyRequests = false;
                      });
                    },
                    color: Theme.of(context).colorScheme.primary,
                  ),
                ),
                const SizedBox(width: 16),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'My Prayer Requests',
                        style: Theme.of(context).textTheme.titleLarge?.copyWith(
                          fontWeight: FontWeight.bold,
                          color: Theme.of(context).colorScheme.primary,
                          letterSpacing: -0.5,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        'Supported by our community',
                        style: Theme.of(context).textTheme.bodySmall?.copyWith(
                          color: Theme.of(context).colorScheme.onSurface.withOpacity(0.6),
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),

          // Body content
          Expanded(
            child: _requests.isEmpty
          ? Center(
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
                      'You haven\'t submitted any prayer requests yet.',
                      style: Theme.of(context).textTheme.bodyLarge?.copyWith(
                        color: Theme.of(context).colorScheme.onSurface.withOpacity(0.7),
                        height: 1.5,
                      ),
                      textAlign: TextAlign.center,
                    ),
                    const SizedBox(height: 32),
                    ElevatedButton.icon(
                      onPressed: () {
                        setState(() {
                          _showMyRequests = false;
                        });
                      },
                      icon: const Icon(Icons.favorite),
                      label: const Text('Back to Prayer'),
                      style: ElevatedButton.styleFrom(
                        padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 12),
                      ),
                    ),
                  ],
                ),
              ),
            )
          : RefreshIndicator(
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
                        'Encouraging Messages (${totalMessages})',
                        style: Theme.of(context).textTheme.titleMedium?.copyWith(
                          color: Theme.of(context).colorScheme.primary,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Text(
                    totalMessages > 0
                        ? 'You have received ${totalMessages} encouraging message${totalMessages == 1 ? '' : 's'} from people who prayed for you. 💝'
                        : 'When someone prays for you, their encouragement will appear here. 💝',
                    style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                      color: Theme.of(context).colorScheme.onSurface.withOpacity(0.8),
                    ),
                  ),
                  const SizedBox(height: 12),
                  ElevatedButton.icon(
                    onPressed: totalMessages > 0 ? _showMessagesDialog : null,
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
                final requestMessages = List<PrayerMessage>.from(_requestMessages[request.id] ?? const []);
                final messageCount = requestMessages.length;
                return Padding(
                  padding: const EdgeInsets.only(bottom: 16),
                  child: PrayerRequestCard(
                    request: request,
                    messages: requestMessages,
                    onViewMessages: messageCount > 0 ? () => _showMessagesForRequest(request.id) : null,
                    onDelete: () => _deletePrayerRequest(
                      request.id,
                      request.title ?? request.details,
                    ),
                  ),
                );
              }).toList(),
            ],
          ),
        ),
          ),
        ],
      ),
    ),
    );
  }
  
  void _showMessagesDialog() {
    final allMessages = _requestMessages.values
        .expand((messages) => messages)
        .toList()
      ..sort((a, b) => b.createdAt.compareTo(a.createdAt));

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
          child: allMessages.isEmpty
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
                  itemCount: allMessages.length,
                  itemBuilder: (context, index) {
                    final message = allMessages[index];
                    return Container(
                      margin: const EdgeInsets.only(bottom: 16),
                      decoration: BoxDecoration(
                        color: Theme.of(context).colorScheme.primary.withOpacity(0.05),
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
                              child: Text(
                                '"${message.message}"',
                                style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                                  fontStyle: FontStyle.italic,
                                  height: 1.4,
                                ),
                              ),
                            ),
                            const SizedBox(height: 12),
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
              'Amen',
              style: TextStyle(fontSize: 16, fontWeight: FontWeight.w500),
            ),
          ),
        ],
      ),
    );
  }
  void _showMessagesForRequest(String requestId) {
    final requestMessages = List<PrayerMessage>.from(_requestMessages[requestId] ?? const []);
    requestMessages.sort((a, b) => b.createdAt.compareTo(a.createdAt));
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
                request.title != null && request.title!.trim().isNotEmpty
                    ? 'Prayer for "${request.title!.trim()}"'
                    : 'Prayer for this request',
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
                        color: Theme.of(context).colorScheme.primary.withOpacity(0.05),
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
              'Amen',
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

class PrayerCompletionDialog extends ConsumerStatefulWidget {
  final PrayerTask task; // Pass the task object instead of just ID
  final Function(String) onMessageSubmitted;
  final VoidCallback onSkip;

  const PrayerCompletionDialog({
    super.key,
    required this.task,
    required this.onMessageSubmitted,
    required this.onSkip,
  });

  @override
  ConsumerState<PrayerCompletionDialog> createState() => _PrayerCompletionDialogState();
}

class _PrayerCompletionDialogState extends ConsumerState<PrayerCompletionDialog> {
  final _messageController = TextEditingController();
  bool _isSubmitting = false;

  @override
  void dispose() {
    _messageController.dispose();
    super.dispose();
  }

  Future<void> _submitMessage() async {
    final message = _messageController.text.trim();

    // If no message, just complete without message
    if (message.isEmpty) {
      await _completeWithoutMessage();
      return;
    }

    setState(() {
      _isSubmitting = true;
    });

    try {
      // Complete the prayer match with message via API
      final apiClient = ref.read(apiClientProvider);
      await apiClient.completePrayerMatch(widget.task.id, message: message);
      print('Prayer match completed with message');

      widget.onMessageSubmitted(message);
    } catch (e) {
      if (!mounted) return;
      final errorInfo = ApiErrorHandler.parseError(e);

      // If banned (Tier 3), close dialog immediately
      if (ApiErrorHandler.isBanError(e)) {
        Navigator.of(context).pop();
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(errorInfo.message),
            backgroundColor: Theme.of(context).colorScheme.error,
            duration: const Duration(seconds: 8),
          ),
        );
        return;
      }

      // Show warm moderation or general error and keep dialog open for revision
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(errorInfo.message),
          backgroundColor: Theme.of(context).colorScheme.error,
          duration: errorInfo.isModerationError ? const Duration(seconds: 6) : const Duration(seconds: 4),
        ),
      );
    } finally {
      if (mounted) {
        setState(() {
          _isSubmitting = false;
        });
      }
    }
  }

  Future<void> _completeWithoutMessage() async {
    setState(() {
      _isSubmitting = true;
    });

    try {
      // Complete the prayer match without message via API
      final apiClient = ref.read(apiClientProvider);
      await apiClient.completePrayerMatch(widget.task.id);
      print('Prayer match completed without message');

      widget.onSkip();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Failed to complete prayer: ${e.toString()}'),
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
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
      contentPadding: EdgeInsets.zero,
      content: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Header with title and close button in top right
          Container(
            padding: const EdgeInsets.fromLTRB(24, 24, 12, 16),
            child: Row(
              children: [
                Icon(
                  Icons.favorite, 
                  color: Theme.of(context).colorScheme.primary,
                  size: 28,
                ),
                const SizedBox(width: 12),
                const Expanded(
                  child: Text(
                    'Prayer Completed!',
                    style: TextStyle(fontSize: 22, fontWeight: FontWeight.bold),
                  ),
                ),
                // Skip button in top right
                TextButton(
                  onPressed: _isSubmitting ? null : _completeWithoutMessage,
                  style: TextButton.styleFrom(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                    minimumSize: Size.zero,
                    tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                  ),
                  child: Text(
                    'Skip',
                    style: TextStyle(
                      color: Theme.of(context).colorScheme.onSurface.withOpacity(0.6),
                      fontSize: 14,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                ),
              ],
            ),
          ),
          // Content with extra spacing
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 24),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'You\'re a blessing! Would you like to encourage them with a personal message?',
                  style: Theme.of(context).textTheme.bodyLarge?.copyWith(
                    fontSize: 16,
                    height: 1.6,
                    color: Theme.of(context).colorScheme.onSurface.withOpacity(0.8),
                  ),
                ),
                const SizedBox(height: 32),
                TextField(
                  controller: _messageController,
                  maxLines: 4,
                  maxLength: 500,
                  autofocus: true,
                  decoration: InputDecoration(
                    hintText: 'I\'m praying for you! God is with you...',
                    hintStyle: TextStyle(
                      color: Theme.of(context).colorScheme.onSurface.withOpacity(0.4),
                      fontStyle: FontStyle.italic,
                    ),
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(12),
                      borderSide: BorderSide(
                        color: Theme.of(context).colorScheme.primary.withOpacity(0.3),
                      ),
                    ),
                    enabledBorder: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(12),
                      borderSide: BorderSide(
                        color: Theme.of(context).colorScheme.primary.withOpacity(0.2),
                      ),
                    ),
                    focusedBorder: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(12),
                      borderSide: BorderSide(
                        color: Theme.of(context).colorScheme.primary,
                        width: 2,
                      ),
                    ),
                  ),
                ),
                const SizedBox(height: 32),
              ],
            ),
          ),
        ],
      ),
      actions: [
        Padding(
          padding: const EdgeInsets.fromLTRB(24, 0, 24, 24),
          child: SizedBox(
            width: double.infinity,
            child: ElevatedButton(
              onPressed: _isSubmitting ? null : _submitMessage,
              style: ElevatedButton.styleFrom(
                backgroundColor: Theme.of(context).colorScheme.primary,
                foregroundColor: Colors.white,
                padding: const EdgeInsets.symmetric(vertical: 18),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(12),
                ),
              ),
              child: _isSubmitting
                  ? const SizedBox(
                      height: 20,
                      width: 20,
                      child: CircularProgressIndicator(
                        strokeWidth: 2,
                        color: Colors.white,
                      ),
                    )
                  : const Text(
                      'Send Message',
                      style: TextStyle(
                        fontWeight: FontWeight.w600,
                        fontSize: 16,
                      ),
                    ),
            ),
          ),
        ),
      ],
    );
  }
}
