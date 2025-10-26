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

    return Scaffold(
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
            return Center(
              child: Padding(
                padding: const EdgeInsets.all(24.0),
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Image.asset(
                      'assets/images/logo-transparent.png',
                      width: 120,
                      height: 120,
                    ),
                    const SizedBox(height: 24),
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
                // Modern header with gradient
                SliverToBoxAdapter(
                  child: Container(
                    decoration: BoxDecoration(
                      gradient: LinearGradient(
                        begin: Alignment.topLeft,
                        end: Alignment.bottomRight,
                        colors: [
                          Theme.of(context).colorScheme.primary.withOpacity(0.1),
                          Theme.of(context).colorScheme.secondary.withOpacity(0.05),
                        ],
                      ),
                    ),
                    child: SafeArea(
                      bottom: false,
                      child: Padding(
                        padding: const EdgeInsets.fromLTRB(24, 20, 24, 24),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Image.asset(
                                  'assets/images/logo-transparent.png',
                                  width: 48,
                                  height: 48,
                                ),
                                const SizedBox(width: 12),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        'Christ Growth',
                                        style: Theme.of(context).textTheme.headlineSmall?.copyWith(
                                          fontWeight: FontWeight.bold,
                                          color: Theme.of(context).colorScheme.primary,
                                          letterSpacing: -0.5,
                                        ),
                                      ),
                                      const SizedBox(height: 2),
                                      Text(
                                        'Your faith community',
                                        style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                                          color: Theme.of(context).colorScheme.onSurface.withOpacity(0.7),
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),

                // App News Section (if any)
                if (appNews.isNotEmpty) ...[
                  SliverPadding(
                    padding: const EdgeInsets.fromLTRB(20, 8, 20, 16),
                    sliver: SliverList(
                      delegate: SliverChildBuilderDelegate(
                        (context, index) {
                          final item = appNews[index];
                          return Padding(
                            padding: const EdgeInsets.only(bottom: 16),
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
                  SliverPadding(
                    padding: const EdgeInsets.fromLTRB(20, 0, 20, 24),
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
