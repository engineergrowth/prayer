import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:youtube_player_flutter/youtube_player_flutter.dart';
import '../../providers/testimonies_provider.dart';
import '../widgets/comment_list.dart';

class TestimonyDetailPage extends ConsumerStatefulWidget {
  final String testimonyId;

  const TestimonyDetailPage({
    super.key,
    required this.testimonyId,
  });

  @override
  ConsumerState<TestimonyDetailPage> createState() => _TestimonyDetailPageState();
}

class _TestimonyDetailPageState extends ConsumerState<TestimonyDetailPage> {
  YoutubePlayerController? _youtubeController;
  final TextEditingController _commentController = TextEditingController();
  bool _isLiked = false;
  int _likeCount = 0;
  bool _isSubmittingComment = false;

  @override
  void dispose() {
    _youtubeController?.dispose();
    _commentController.dispose();
    super.dispose();
  }

  String? _extractVideoId(String youtubeUrl) {
    return YoutubePlayer.convertUrlToId(youtubeUrl);
  }

  void _initializeYoutubePlayer(String youtubeUrl) {
    final videoId = _extractVideoId(youtubeUrl);
    if (videoId != null && _youtubeController == null) {
      _youtubeController = YoutubePlayerController(
        initialVideoId: videoId,
        flags: const YoutubePlayerFlags(
          autoPlay: false,
          mute: false,
        ),
      );
    }
  }

  Future<void> _toggleLike() async {
    final service = ref.read(testimoniesServiceProvider);
    final wasLiked = _isLiked;

    // Optimistic update
    setState(() {
      _isLiked = !_isLiked;
      _likeCount += _isLiked ? 1 : -1;
    });

    try {
      final response = _isLiked
          ? await service.likeTestimony(widget.testimonyId)
          : await service.unlikeTestimony(widget.testimonyId);

      // Update with actual count from server
      if (mounted) {
        setState(() {
          _likeCount = response['likeCount'] ?? _likeCount;
        });
      }
    } catch (e) {
      // Revert on error
      if (mounted) {
        setState(() {
          _isLiked = wasLiked;
          _likeCount += wasLiked ? 1 : -1;
        });
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Failed to update like')),
        );
      }
    }
  }

  Future<void> _postComment() async {
    if (_commentController.text.trim().isEmpty) return;

    setState(() {
      _isSubmittingComment = true;
    });

    final service = ref.read(testimoniesServiceProvider);
    final content = _commentController.text.trim();

    try {
      await service.postComment(widget.testimonyId, content);
      _commentController.clear();

      // Refresh the testimony details to show new comment
      ref.invalidate(testimonyDetailsProvider(widget.testimonyId));

      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Comment posted successfully')),
        );
        FocusScope.of(context).unfocus();
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(e.toString().replaceAll('Exception: ', '')),
            backgroundColor: Colors.red,
            duration: const Duration(seconds: 4),
          ),
        );
      }
    } finally {
      if (mounted) {
        setState(() {
          _isSubmittingComment = false;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final testimonyAsync = ref.watch(testimonyDetailsProvider(widget.testimonyId));

    return Scaffold(
      backgroundColor: Colors.white,
      appBar: AppBar(
        backgroundColor: Colors.white,
        elevation: 0,
        leading: IconButton(
          icon: Icon(Icons.arrow_back, color: Theme.of(context).colorScheme.primary),
          onPressed: () => Navigator.pop(context),
        ),
      ),
      body: testimonyAsync.when(
        data: (testimony) {
          // Initialize YouTube player
          _initializeYoutubePlayer(testimony.youtubeUrl);

          // Initialize state from server on first load
          WidgetsBinding.instance.addPostFrameCallback((_) {
            if (mounted && _likeCount == 0) {
              setState(() {
                _likeCount = testimony.counts.likes;
                _isLiked = testimony.isLikedByUser ?? false;
              });
            }
          });

          return Column(
            children: [
              // Video Player
              if (_youtubeController != null)
                YoutubePlayer(
                  controller: _youtubeController!,
                  showVideoProgressIndicator: true,
                  progressColors: ProgressBarColors(
                    playedColor: Theme.of(context).colorScheme.primary,
                    handleColor: Theme.of(context).colorScheme.primary,
                  ),
                ),

              // Content
              Expanded(
                child: ListView(
                  padding: const EdgeInsets.all(20),
                  children: [
                    // Title
                    Text(
                      testimony.title,
                      style: const TextStyle(
                        fontSize: 24,
                        fontWeight: FontWeight.bold,
                        color: Colors.black87,
                      ),
                    ),
                    const SizedBox(height: 16),

                    // Like button
                    Row(
                      children: [
                        IconButton(
                          onPressed: _toggleLike,
                          icon: Icon(
                            _isLiked ? Icons.favorite : Icons.favorite_border,
                            color: _isLiked ? Colors.red : Colors.grey[600],
                            size: 28,
                          ),
                        ),
                        Text(
                          '$_likeCount',
                          style: TextStyle(
                            fontSize: 16,
                            color: Colors.grey[700],
                            fontWeight: FontWeight.w500,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 16),

                    // Description
                    Text(
                      testimony.description,
                      style: TextStyle(
                        fontSize: 15,
                        color: Colors.grey[700],
                        height: 1.6,
                      ),
                    ),
                    const SizedBox(height: 24),

                    // Comments section header
                    Text(
                      'Comments (${testimony.comments.length})',
                      style: const TextStyle(
                        fontSize: 20,
                        fontWeight: FontWeight.bold,
                        color: Colors.black87,
                      ),
                    ),
                    const SizedBox(height: 16),

                    // Comment input
                    Container(
                      decoration: BoxDecoration(
                        color: Colors.grey[100],
                        borderRadius: BorderRadius.circular(12),
                      ),
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
                      child: Row(
                        children: [
                          Expanded(
                            child: TextField(
                              controller: _commentController,
                              decoration: const InputDecoration(
                                hintText: 'Add a comment...',
                                border: InputBorder.none,
                              ),
                              maxLines: null,
                              textCapitalization: TextCapitalization.sentences,
                            ),
                          ),
                          const SizedBox(width: 8),
                          IconButton(
                            onPressed: _isSubmittingComment ? null : _postComment,
                            icon: _isSubmittingComment
                                ? const SizedBox(
                                    width: 20,
                                    height: 20,
                                    child: CircularProgressIndicator(strokeWidth: 2),
                                  )
                                : Icon(
                                    Icons.send,
                                    color: Theme.of(context).colorScheme.primary,
                                  ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 16),

                    // Comments list
                    CommentList(comments: testimony.comments),
                  ],
                ),
              ),
            ],
          );
        },
        loading: () => const Center(
          child: CircularProgressIndicator(),
        ),
        error: (error, stack) => Center(
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              const Icon(
                Icons.error_outline,
                size: 64,
                color: Colors.red,
              ),
              const SizedBox(height: 16),
              Text(
                'Failed to load testimony',
                style: TextStyle(
                  fontSize: 18,
                  color: Colors.grey[600],
                ),
              ),
              const SizedBox(height: 8),
              TextButton(
                onPressed: () {
                  ref.invalidate(testimonyDetailsProvider(widget.testimonyId));
                },
                child: const Text('Retry'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
