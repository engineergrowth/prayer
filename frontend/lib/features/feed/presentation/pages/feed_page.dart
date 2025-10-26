import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:youtube_player_flutter/youtube_player_flutter.dart';
import '../../../../core/models/feed.dart';
import '../../providers/feed_provider.dart';
import '../widgets/app_news_card.dart';
import '../widgets/christian_news_card.dart';
import '../widgets/music_release_card.dart';
import '../widgets/book_review_card.dart';
import '../widgets/church_highlight_card.dart';
import '../widgets/people_highlight_card.dart';

class FeedPage extends ConsumerWidget {
  const FeedPage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final feedAsync = ref.watch(feedProvider);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Feed'),
        centerTitle: true,
      ),
      body: feedAsync.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (error, stack) => Center(
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              const Icon(Icons.error_outline, size: 64, color: Colors.red),
              const SizedBox(height: 16),
              Text('Error loading feed: $error'),
              const SizedBox(height: 16),
              ElevatedButton(
                onPressed: () => ref.refresh(feedProvider),
                child: const Text('Retry'),
              ),
            ],
          ),
        ),
        data: (items) {
          if (items.isEmpty) {
            return const Center(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Icon(Icons.rss_feed, size: 64, color: Colors.grey),
                  SizedBox(height: 16),
                  Text('No feed items yet'),
                ],
              ),
            );
          }

          return RefreshIndicator(
            onRefresh: () async {
              ref.invalidate(feedProvider);
            },
            child: ListView.builder(
              padding: const EdgeInsets.all(16),
              itemCount: items.length,
              itemBuilder: (context, index) {
                final item = items[index];
                return Padding(
                  padding: const EdgeInsets.only(bottom: 16),
                  child: _buildFeedCard(context, item),
                );
              },
            ),
          );
        },
      ),
    );
  }

  Widget _buildFeedCard(BuildContext context, FeedItem item) {
    switch (item.type) {
      case FeedItemType.appNews:
        return AppNewsCard(item: item);
      case FeedItemType.christianNews:
        return ChristianNewsCard(item: item);
      case FeedItemType.musicRelease:
        return MusicReleaseCard(item: item);
      case FeedItemType.bookReview:
        return BookReviewCard(item: item);
      case FeedItemType.churchHighlight:
        return ChurchHighlightCard(item: item);
      case FeedItemType.peopleHighlight:
        return PeopleHighlightCard(item: item);
    }
  }
}
