import 'package:flutter/material.dart';

import '../../../../core/models/reflection.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/di/injection.dart';
import '../widgets/reflection_card.dart';

class ReflectPage extends StatefulWidget {
  const ReflectPage({super.key});

  @override
  State<ReflectPage> createState() => _ReflectPageState();
}

class _ReflectPageState extends State<ReflectPage> {
  final List<Reflection> _reflections = [];
  bool _isLoading = false;
  bool _showPastReflections = false;
  bool _showReflectionResult = false;
  final TextEditingController _reflectionController = TextEditingController();
  bool _isSubmitting = false;
  Reflection? _currentReflection;
  Map<String, dynamic>? _currentResponse;
  int _currentPage = 1;
  bool _hasMoreReflections = true;
  bool _isLoadingMore = false;
  int _remainingReflections = 3;
  String? _deepDiveText;
  bool _isLoadingDeepDive = false;
  bool _showDeepDive = false;

  @override
  void initState() {
    super.initState();
    _loadReflections();
    _loadReflectionStats();
  }

  @override
  void dispose() {
    _reflectionController.dispose();
    super.dispose();
  }

  Future<void> _loadReflectionStats() async {
    try {
      final apiClient = getIt<ApiClient>();
      final response = await apiClient.getReflectionStats();

      if (response.statusCode == 200) {
        final data = response.data as Map<String, dynamic>;
        setState(() {
          _remainingReflections = data['remainingReflections'] as int;
        });
      }
    } catch (e) {
      print('Error loading reflection stats: $e');
    }
  }

  Future<void> _loadReflections({bool reset = false}) async {
    if (reset) {
      setState(() {
        _currentPage = 1;
        _hasMoreReflections = true;
        _reflections.clear();
      });
    }

    setState(() {
      _isLoading = true;
    });

    try {
      final apiClient = getIt<ApiClient>();
      final response = await apiClient.getReflections(
        page: _currentPage,
        limit: 10, // Load 10 at a time
      );
      
      if (response.statusCode == 200) {
        final data = response.data as Map<String, dynamic>;
        final reflectionsData = data['reflections'] as List<dynamic>;
        final pagination = data['pagination'] as Map<String, dynamic>;
        final reflections = reflectionsData.map((json) => Reflection.fromJson(json)).toList();
        
        setState(() {
          if (reset) {
            _reflections.clear();
          }
          _reflections.addAll(reflections);
          _hasMoreReflections = _currentPage < (pagination['totalPages'] as int);
        });
      }
    } catch (e) {
      print('Error loading reflections: $e');
    } finally {
      if (mounted) {
        setState(() {
          _isLoading = false;
        });
      }
    }
  }

  Future<void> _loadMoreReflections() async {
    if (_isLoadingMore || !_hasMoreReflections) return;

    setState(() {
      _isLoadingMore = true;
    });

    try {
      _currentPage++;
      final apiClient = getIt<ApiClient>();
      final response = await apiClient.getReflections(
        page: _currentPage,
        limit: 10,
      );
      
      if (response.statusCode == 200) {
        final data = response.data as Map<String, dynamic>;
        final reflectionsData = data['reflections'] as List<dynamic>;
        final pagination = data['pagination'] as Map<String, dynamic>;
        final reflections = reflectionsData.map((json) => Reflection.fromJson(json)).toList();
        
        setState(() {
          _reflections.addAll(reflections);
          _hasMoreReflections = _currentPage < (pagination['totalPages'] as int);
        });
      }
    } catch (e) {
      print('Error loading more reflections: $e');
      _currentPage--; // Revert page on error
    } finally {
      setState(() {
        _isLoadingMore = false;
      });
    }
  }


  Future<void> _submitReflection() async {
    if (_reflectionController.text.trim().isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Please share your thoughts before submitting')),
      );
      return;
    }

    setState(() {
      _isSubmitting = true;
    });

    try {
      final apiClient = getIt<ApiClient>();
      final response = await apiClient.createReflection(
        _reflectionController.text.trim(),
      );

      if (response.statusCode == 201) {
        final data = response.data as Map<String, dynamic>;
        final reflection = Reflection.fromJson(data['reflection']);

        setState(() {
          _reflections.insert(0, reflection);
          _reflectionController.clear();
          _currentReflection = reflection;
          _currentResponse = data['response'];
          _remainingReflections = data['remainingReflections'] as int? ?? 0;
          _showReflectionResult = true;
          _deepDiveText = null;
          _showDeepDive = false;
          _isLoadingDeepDive = false;
        });
      }
    } catch (e) {
      print('Error creating reflection: $e');
      if (mounted) {
        // Check if it's a rate limit error
        final errorMessage = e.toString().contains('Rate limit')
            ? 'You can only create 3 reflections per day. Come back tomorrow!'
            : 'Failed to share reflection. Please try again.';

        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(errorMessage)),
        );
      }
    } finally {
      setState(() {
        _isSubmitting = false;
      });
    }
  }

  Future<void> _loadDeepDive() async {
    if (_currentReflection == null) return;

    setState(() {
      _isLoadingDeepDive = true;
    });

    try {
      final apiClient = getIt<ApiClient>();
      final response = await apiClient.getDeepDive(_currentReflection!.id);

      if (response.statusCode == 200) {
        final data = response.data as Map<String, dynamic>;
        setState(() {
          _deepDiveText = data['deepDiveText'] as String;
          _showDeepDive = true;
        });
      }
    } catch (e) {
      print('Error loading deep dive: $e');
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Failed to load deep dive. Please try again.')),
        );
      }
    } finally {
      setState(() {
        _isLoadingDeepDive = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: _isLoading
          ? const Center(child: CircularProgressIndicator())
          : _showReflectionResult
              ? _buildReflectionResultView()
              : _showPastReflections
                  ? _buildPastReflectionsView()
                  : _buildMainReflectionView(),
    );
  }

  Widget _buildMainReflectionView() {
    return SafeArea(
      child: Stack(
        children: [
          // Main content
          Center(
            child: SingleChildScrollView(
              child: Padding(
                padding: const EdgeInsets.all(24.0),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const SizedBox(height: 24),

                // App logo with warm presentation
                Container(
                  width: 124,
                  height: 124,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    boxShadow: [
                      BoxShadow(
                        color: Theme.of(context).colorScheme.primary.withOpacity(0.15),
                        blurRadius: 25,
                        offset: const Offset(0, 5),
                      ),
                    ],
                  ),
                  child: Image.asset(
                    'assets/images/logo-transparent.png',
                    fit: BoxFit.contain,
                  ),
                ),
                const SizedBox(height: 24),

                // Header
                Text(
                  'Daily Reflection',
                  style: Theme.of(context).textTheme.displaySmall?.copyWith(
                    color: Theme.of(context).colorScheme.primary,
                    fontWeight: FontWeight.bold,
                    letterSpacing: -0.5,
                    fontSize: 30,
                  ),
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 24),

                // Modern text input with soft styling
                Container(
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(color: const Color(0xFFE5E7EB), width: 1),
                    boxShadow: [
                      BoxShadow(
                        color: Colors.black.withOpacity(0.04),
                        blurRadius: 10,
                        offset: const Offset(0, 2),
                      ),
                    ],
                  ),
                  child: TextField(
                    controller: _reflectionController,
                    minLines: 6,
                    maxLines: 10,
                    textAlignVertical: TextAlignVertical.top,
                    scrollPadding: const EdgeInsets.only(bottom: 120),
                    decoration: InputDecoration(
                      hintText: 'Share what\'s on your heart…',
                      hintMaxLines: 3,
                      hintStyle: const TextStyle(
                        color: Color(0xFF9CA3AF),
                        fontSize: 15,
                        height: 1.5,
                      ),
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(16),
                        borderSide: const BorderSide(color: Color(0xFFE5E7EB)),
                      ),
                      enabledBorder: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(16),
                        borderSide: const BorderSide(color: Color(0xFFE5E7EB)),
                      ),
                      focusedBorder: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(16),
                        borderSide: BorderSide(color: Theme.of(context).colorScheme.primary, width: 2),
                      ),
                      contentPadding: const EdgeInsets.all(20),
                    ),
                    style: const TextStyle(
                      fontSize: 15,
                      height: 1.6,
                      color: Color(0xFF1A1A1A),
                    ),
                  ),
                ),
                const SizedBox(height: 24),

                // Submit button styled to match Prayer buttons (minus icon)
                Column(
                  children: [
                    ConstrainedBox(
                      constraints: const BoxConstraints(maxWidth: 500),
                      child: Container(
                        width: double.infinity,
                        decoration: BoxDecoration(
                          gradient: LinearGradient(
                            begin: Alignment.topLeft,
                            end: Alignment.bottomRight,
                            colors: [
                              Theme.of(context).colorScheme.primary,
                              Theme.of(context).colorScheme.primary.withOpacity(0.85),
                            ],
                          ),
                          borderRadius: BorderRadius.circular(16),
                          boxShadow: [
                            BoxShadow(
                              color: Theme.of(context).colorScheme.primary.withOpacity(0.3),
                              blurRadius: 12,
                              offset: const Offset(0, 4),
                            ),
                          ],
                        ),
                        child: ElevatedButton(
                          onPressed: (_isSubmitting || _remainingReflections <= 0) ? null : _submitReflection,
                          style: ElevatedButton.styleFrom(
                            backgroundColor: Colors.transparent,
                            foregroundColor: Colors.white,
                            shadowColor: Colors.transparent,
                            padding: const EdgeInsets.symmetric(vertical: 20),
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(16),
                            ),
                          ),
                          child: _isSubmitting
                              ? const SizedBox(
                                  height: 20,
                                  width: 20,
                                  child: CircularProgressIndicator(
                                    color: Colors.white,
                                    strokeWidth: 2.5,
                                  ),
                                )
                              : const Text(
                                  'Submit Reflection',
                                  style: TextStyle(
                                    fontSize: 17,
                                    fontWeight: FontWeight.w600,
                                    letterSpacing: 0.3,
                                  ),
                                ),
                        ),
                      ),
                    ),
                    if (_remainingReflections <= 0) ...[
                      const SizedBox(height: 16),
                      Container(
                        padding: const EdgeInsets.all(16),
                        decoration: BoxDecoration(
                          color: const Color(0xFFFEF3C7),
                          borderRadius: BorderRadius.circular(12),
                          border: Border.all(
                            color: const Color(0xFFFCD34D),
                          ),
                        ),
                        child: Row(
                          children: [
                            const Icon(
                              Icons.info_outline,
                              color: Color(0xFFB45309),
                              size: 20,
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Text(
                                'Come back tomorrow for more reflections. We\'ll be here!',
                                style: const TextStyle(
                                  color: Color(0xFFB45309),
                                  fontSize: 14,
                                  fontWeight: FontWeight.w500,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                    // Disclaimer
                    const SizedBox(height: 16),
                    Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 8.0),
                      child: Text(
                        'Reflect is a helpful tool to connect Scripture with your life, but it should never replace conversations with a pastor or your church community.',
                        style: const TextStyle(
                          color: Color(0xFF6B7280),
                          fontSize: 12,
                          height: 1.5,
                        ),
                        textAlign: TextAlign.center,
                      ),
                    ),
                  ],
                ),

                // Remaining reflections indicator - subtle
                if (_remainingReflections > 0 && _remainingReflections <= 20) ...[
                  const SizedBox(height: 16),
                  Text(
                    '$_remainingReflections ${_remainingReflections == 1 ? 'reflection' : 'reflections'} left today',
                    style: const TextStyle(
                      color: Color(0xFF9CA3AF),
                      fontSize: 13,
                    ),
                    textAlign: TextAlign.center,
                  ),
                ],

                const SizedBox(height: 32),
                  ],
                ),
              ),
            ),
          ),
          // Top right icon button for Your Journey
          if (_reflections.isNotEmpty)
            Positioned(
              top: 16,
              right: 16,
              child: Container(
                decoration: BoxDecoration(
                  color: Theme.of(context).colorScheme.primary.withOpacity(0.1),
                  shape: BoxShape.circle,
                ),
                child: IconButton(
                  icon: Icon(
                    Icons.auto_stories,
                    color: Theme.of(context).colorScheme.primary,
                    size: 24,
                  ),
                  onPressed: () {
                    setState(() {
                      _showPastReflections = true;
                    });
                  },
                  tooltip: 'View Your Journey',
                ),
              ),
            ),
        ],
      ),
    );
  }

  Widget _buildReflectionResultView() {
    return SafeArea(
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(24.0),
        child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const SizedBox(height: 20),
              // Success message with premium design
              Center(
                child: Column(
                  children: [
                    Container(
                      padding: const EdgeInsets.all(20),
                      decoration: BoxDecoration(
                        color: Theme.of(context).colorScheme.primary.withOpacity(0.1),
                        shape: BoxShape.circle,
                      ),
                      child: Icon(
                        Icons.check_circle,
                        size: 48,
                        color: Theme.of(context).colorScheme.primary,
                      ),
                    ),
                    const SizedBox(height: 20),
                    Text(
                      'Reflection Received',
                      style: Theme.of(context).textTheme.displaySmall?.copyWith(
                        color: Theme.of(context).colorScheme.primary,
                        fontWeight: FontWeight.bold,
                        letterSpacing: -0.5,
                      ),
                    ),
                    const SizedBox(height: 8),
                    Text(
                      'Here\'s your personalized encouragement',
                      style: Theme.of(context).textTheme.bodyLarge?.copyWith(
                        color: const Color(0xFF6B7280),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 40),

              // Your reflection - Modern card design
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(24),
                decoration: BoxDecoration(
                  color: const Color(0xFFF8FAF9),
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(
                    color: const Color(0xFFE5E7EB),
                  ),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Container(
                          padding: const EdgeInsets.all(8),
                          decoration: BoxDecoration(
                            color: Theme.of(context).colorScheme.primary.withOpacity(0.1),
                            borderRadius: BorderRadius.circular(8),
                          ),
                          child: Icon(
                            Icons.edit_note,
                            size: 20,
                            color: Theme.of(context).colorScheme.primary,
                          ),
                        ),
                        const SizedBox(width: 12),
                        Text(
                          'Your Reflection',
                          style: Theme.of(context).textTheme.titleLarge?.copyWith(
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 16),
                    Text(
                      _currentReflection?.text ?? '',
                      style: Theme.of(context).textTheme.bodyLarge?.copyWith(
                        height: 1.6,
                        color: const Color(0xFF374151),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 24),

              // AI Response - Premium card with readable background
              Container(
                width: double.infinity,
                decoration: BoxDecoration(
                  color: const Color(0xFFF8FAF9),
                  borderRadius: BorderRadius.circular(20),
                  border: Border.all(
                    color: Theme.of(context).colorScheme.primary.withOpacity(0.2),
                    width: 1.5,
                  ),
                  boxShadow: [
                    BoxShadow(
                      color: Theme.of(context).colorScheme.primary.withOpacity(0.1),
                      blurRadius: 20,
                      offset: const Offset(0, 4),
                    ),
                  ],
                ),
                child: Padding(
                  padding: const EdgeInsets.all(24),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Container(
                            padding: const EdgeInsets.all(10),
                            decoration: BoxDecoration(
                              color: Theme.of(context).colorScheme.primary,
                              borderRadius: BorderRadius.circular(10),
                            ),
                            child: const Icon(
                              Icons.auto_awesome,
                              color: Colors.white,
                              size: 20,
                            ),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Text(
                              'Word of Encouragement',
                              style: Theme.of(context).textTheme.titleLarge?.copyWith(
                                fontWeight: FontWeight.bold,
                                color: Theme.of(context).colorScheme.primary,
                              ),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 24),

                      // Bible verse - Enhanced design
                      if (_currentResponse?['scriptureRef'] != null) ...[
                        Container(
                          padding: const EdgeInsets.all(20),
                          decoration: BoxDecoration(
                            color: Colors.white,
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
                                    Icons.menu_book,
                                    size: 18,
                                    color: Theme.of(context).colorScheme.primary,
                                  ),
                                  const SizedBox(width: 8),
                                  Text(
                                    _currentResponse!['scriptureRef'],
                                    style: Theme.of(context).textTheme.titleMedium?.copyWith(
                                      color: Theme.of(context).colorScheme.primary,
                                      fontWeight: FontWeight.bold,
                                    ),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 12),
                              Text(
                                '"${_currentResponse!['scriptureText']}"',
                                style: Theme.of(context).textTheme.bodyLarge?.copyWith(
                                  fontStyle: FontStyle.italic,
                                  height: 1.6,
                                  color: const Color(0xFF4B5563),
                                ),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(height: 20),
                      ],

                      // AI response text
                      Text(
                        _currentResponse?['responseText'] ?? '',
                        style: Theme.of(context).textTheme.bodyLarge?.copyWith(
                          height: 1.7,
                          fontSize: 16,
                          color: const Color(0xFF4B5563),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 32),

              // Deep Dive button
              if (!_showDeepDive && !_isLoadingDeepDive)
                Center(
                  child: OutlinedButton.icon(
                    onPressed: _loadDeepDive,
                    icon: const Icon(Icons.school_outlined),
                    label: const Text('Deep Dive'),
                    style: OutlinedButton.styleFrom(
                      padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 12),
                      side: BorderSide(color: Theme.of(context).colorScheme.primary),
                    ),
                  ),
                ),

              // Loading indicator
              if (_isLoadingDeepDive)
                const Center(
                  child: Column(
                    children: [
                      CircularProgressIndicator(),
                      SizedBox(height: 16),
                      Text('Generating deep dive...'),
                    ],
                  ),
                ),

              // Deep dive content
              if (_showDeepDive && _deepDiveText != null)
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(20),
                  decoration: BoxDecoration(
                    color: Colors.green.withOpacity(0.05),
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: Colors.green.withOpacity(0.2)),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Icon(Icons.school, color: Colors.green[700]),
                          const SizedBox(width: 8),
                          Text(
                            'Deep Dive Bible Study',
                            style: Theme.of(context).textTheme.titleLarge?.copyWith(
                              color: Colors.green[700],
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 16),
                      Text(
                        _deepDiveText!,
                        style: Theme.of(context).textTheme.bodyLarge?.copyWith(
                          height: 1.8,
                          color: Colors.grey[800],
                        ),
                      ),
                    ],
                  ),
                ),

              const SizedBox(height: 32),

              // Action button
              Column(
                children: [
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton(
                      onPressed: _remainingReflections > 0
                          ? () {
                              setState(() {
                                _showReflectionResult = false;
                                _currentReflection = null;
                                _currentResponse = null;
                                _deepDiveText = null;
                                _showDeepDive = false;
                                _isLoadingDeepDive = false;
                              });
                            }
                          : null,
                      style: ElevatedButton.styleFrom(
                        backgroundColor: Theme.of(context).colorScheme.primary,
                        padding: const EdgeInsets.symmetric(vertical: 16),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(12),
                        ),
                        disabledBackgroundColor: Colors.grey.shade300,
                      ),
                      child: const Text(
                        'Reflect Again',
                        style: TextStyle(
                          color: Colors.white,
                          fontSize: 16,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                  ),
                  if (_remainingReflections <= 0) ...[
                    const SizedBox(height: 12),
                    Text(
                      'You\'ve reached your daily limit. Please come back tomorrow!',
                      style: TextStyle(
                        color: Colors.grey[600],
                        fontSize: 14,
                      ),
                      textAlign: TextAlign.center,
                    ),
                  ],
                ],
              ),

              const SizedBox(height: 32),

              // Past Reflections link at bottom
              if (_reflections.isNotEmpty)
                Center(
                  child: TextButton.icon(
                    onPressed: () async {
                      await _loadReflections(reset: true);
                      setState(() {
                        _showReflectionResult = false;
                        _showPastReflections = true;
                      });
                    },
                    icon: Icon(
                      Icons.article,
                      size: 20,
                      color: Theme.of(context).colorScheme.primary,
                    ),
                    label: Text(
                      'View Past Reflections',
                      style: TextStyle(
                        fontSize: 16,
                        color: Theme.of(context).colorScheme.primary,
                      ),
                    ),
                  ),
                ),
            ],
          ),
        ),
      );
  }

  Widget _buildPastReflectionsView() {
    return SafeArea(
      child: Column(
        children: [
          // Modern, warm header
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
                        _showPastReflections = false;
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
                        'Your Journey',
                        style: Theme.of(context).textTheme.titleLarge?.copyWith(
                          fontWeight: FontWeight.bold,
                          color: Theme.of(context).colorScheme.primary,
                          letterSpacing: -0.5,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        'Reflecting on your path with God',
                        style: Theme.of(context).textTheme.bodySmall?.copyWith(
                          color: const Color(0xFF6B7280),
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
            child: _reflections.isEmpty
          ? _buildEmptyPastReflections()
          : RefreshIndicator(
              onRefresh: () => _loadReflections(reset: true),
              child: ListView.builder(
                padding: const EdgeInsets.all(16),
                itemCount: _reflections.length + (_hasMoreReflections ? 1 : 0),
                itemBuilder: (context, index) {
                  if (index == _reflections.length) {
                    // Load more button
                    return _hasMoreReflections
                        ? Padding(
                            padding: const EdgeInsets.all(16),
                            child: Center(
                              child: _isLoadingMore
                                  ? const CircularProgressIndicator()
                                  : ElevatedButton(
                                      onPressed: _loadMoreReflections,
                                      child: const Text('Load More Reflections'),
                                    ),
                            ),
                          )
                        : const SizedBox.shrink();
                  }
                  
                  final reflection = _reflections[index];
                  return Padding(
                    padding: const EdgeInsets.only(bottom: 16),
                    child: ReflectionCard(
                      reflection: reflection,
                      onDelete: () => _confirmDeleteReflection(reflection, index),
                    ),
                  );
                },
              ),
            ),
          ),
        ],
      ),
    );
  }

  Future<void> _confirmDeleteReflection(Reflection reflection, int index) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Delete Reflection'),
        content: const Text('Are you sure you want to delete this reflection? This action cannot be undone.'),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: const Text('Cancel'),
          ),
          TextButton(
            onPressed: () => Navigator.of(context).pop(true),
            style: TextButton.styleFrom(foregroundColor: Colors.red),
            child: const Text('Delete'),
          ),
        ],
      ),
    );

    if (confirmed == true) {
      try {
        // Delete reflection via API
        final apiClient = getIt<ApiClient>();
        await apiClient.deleteReflection(reflection.id);

        // Remove from local list only after successful API call
        setState(() {
          _reflections.removeAt(index);
        });

        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Reflection deleted')),
          );
        }
      } catch (e) {
        print('Error deleting reflection: $e');
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text('Failed to delete reflection: ${e.toString()}'),
              backgroundColor: Theme.of(context).colorScheme.error,
            ),
          );
        }
      }
    }
  }

  Widget _buildEmptyPastReflections() {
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
              'No Reflections Yet',
              style: Theme.of(context).textTheme.headlineMedium,
            ),
            const SizedBox(height: 8),
            Text(
              'Start your reflection journey by sharing your thoughts and feelings.',
              style: Theme.of(context).textTheme.bodyLarge?.copyWith(
                color: Theme.of(context).colorScheme.onSurface.withOpacity(0.7),
              ),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 32),
            ElevatedButton.icon(
              onPressed: () {
                setState(() {
                  _showPastReflections = false;
                });
              },
              icon: const Icon(Icons.add),
              label: const Text('Start Reflecting'),
            ),
          ],
        ),
      ),
    );
  }
}
