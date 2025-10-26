import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../feed/providers/feed_provider.dart';
import '../../../feed/presentation/widgets/app_news_card.dart';
import '../../../feed/presentation/widgets/christian_news_card.dart';
import '../../../feed/presentation/widgets/music_release_card.dart';
import '../../../feed/presentation/widgets/book_review_card.dart';
import '../../../feed/presentation/widgets/church_highlight_card.dart';
import '../../../feed/presentation/widgets/people_highlight_card.dart';
import '../../../../core/models/feed.dart';

class HomePage extends ConsumerWidget {
  const HomePage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final feedAsync = ref.watch(feedProvider);

    return SafeArea(
      child: feedAsync.when(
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
            return Center(
              child: Padding(
                padding: const EdgeInsets.all(24.0),
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Text(
                      'Christ Growth',
                      style: Theme.of(context).textTheme.headlineLarge?.copyWith(
                        fontWeight: FontWeight.bold,
                        color: Theme.of(context).colorScheme.primary,
                      ),
                    ),
                    const SizedBox(height: 8),
                    Text(
                      'Welcome to your faith community',
                      style: Theme.of(context).textTheme.titleMedium?.copyWith(
                        color: Colors.grey[600],
                      ),
                    ),
                    const SizedBox(height: 40),
                    Icon(
                      Icons.rss_feed,
                      size: 80,
                      color: Theme.of(context).colorScheme.primary.withOpacity(0.3),
                    ),
                    const SizedBox(height: 16),
                    Text(
                      'No content yet',
                      style: Theme.of(context).textTheme.bodyLarge?.copyWith(
                        color: Colors.grey[500],
                      ),
                    ),
                  ],
                ),
              ),
            );
          }

          // Separate app news (pinned at top) from other content
          final appNews = items.where((item) => item.type == FeedItemType.appNews).toList();
          final otherContent = items.where((item) => item.type != FeedItemType.appNews).toList();

          return RefreshIndicator(
            onRefresh: () async {
              ref.invalidate(feedProvider);
            },
            child: CustomScrollView(
              slivers: [
                // Header
                SliverToBoxAdapter(
                  child: Padding(
                    padding: const EdgeInsets.fromLTRB(24, 20, 24, 16),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Christ Growth',
                          style: Theme.of(context).textTheme.headlineLarge?.copyWith(
                            fontWeight: FontWeight.bold,
                            color: Theme.of(context).colorScheme.primary,
                          ),
                        ),
                        const SizedBox(height: 8),
                        Text(
                          'Welcome to your faith community',
                          style: Theme.of(context).textTheme.titleMedium?.copyWith(
                            color: Colors.grey[600],
                          ),
                        ),
                      ],
                    ),
                  ),
                ),

                // App News Section (if any)
                if (appNews.isNotEmpty) ...[
                  SliverToBoxAdapter(
                    child: Padding(
                      padding: const EdgeInsets.fromLTRB(24, 8, 24, 8),
                      child: Row(
                        children: [
                          Icon(
                            Icons.campaign,
                            size: 20,
                            color: Theme.of(context).colorScheme.primary,
                          ),
                          const SizedBox(width: 8),
                          Text(
                            'Announcements',
                            style: Theme.of(context).textTheme.titleMedium?.copyWith(
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                  SliverPadding(
                    padding: const EdgeInsets.fromLTRB(16, 0, 16, 8),
                    sliver: SliverList(
                      delegate: SliverChildBuilderDelegate(
                        (context, index) {
                          final item = appNews[index];
                          return Padding(
                            padding: const EdgeInsets.only(bottom: 12),
                            child: AppNewsCard(item: item),
                          );
                        },
                        childCount: appNews.length,
                      ),
                    ),
                  ),
                ],

                // Other Content Section
                if (otherContent.isNotEmpty) ...[
                  if (appNews.isNotEmpty)
                    SliverToBoxAdapter(
                      child: Padding(
                        padding: const EdgeInsets.fromLTRB(24, 16, 24, 8),
                        child: Divider(
                          thickness: 1,
                          color: Colors.grey[300],
                        ),
                      ),
                    ),
                  SliverPadding(
                    padding: const EdgeInsets.fromLTRB(16, 8, 16, 16),
                    sliver: SliverList(
                      delegate: SliverChildBuilderDelegate(
                        (context, index) {
                          final item = otherContent[index];
                          return Padding(
                            padding: const EdgeInsets.only(bottom: 16),
                            child: _buildFeedCard(context, item),
                          );
                        },
                        childCount: otherContent.length,
                      ),
                    ),
                  ),
                ],
              ],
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
