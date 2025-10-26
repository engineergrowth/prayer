import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

class ExplorePage extends StatelessWidget {
  const ExplorePage({super.key});

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      child: SingleChildScrollView(
        child: Padding(
          padding: const EdgeInsets.all(24.0),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const SizedBox(height: 20),
              Text(
                'Explore',
                style: Theme.of(context).textTheme.headlineLarge?.copyWith(
                  fontWeight: FontWeight.bold,
                  color: Theme.of(context).colorScheme.primary,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                'Discover more ways to grow your faith',
                style: Theme.of(context).textTheme.titleMedium?.copyWith(
                  color: Colors.grey[600],
                ),
              ),
              const SizedBox(height: 32),

              // Explore options as cards
              _buildExploreCard(
                context,
                icon: Icons.music_note_outlined,
                title: 'Music',
                subtitle: 'Explore Christian music',
                onTap: () => context.go('/main/music'),
              ),
              const SizedBox(height: 16),
              _buildExploreCard(
                context,
                icon: Icons.music_video_outlined,
                title: 'Live Worship Music',
                subtitle: 'Watch our favorite live worship videos',
                onTap: () => context.go('/main/live-music'),
              ),
              const SizedBox(height: 16),
              _buildExploreCard(
                context,
                icon: Icons.menu_book_outlined,
                title: 'Books',
                subtitle: 'Recommended reading',
                onTap: () => context.go('/main/books'),
              ),
              const SizedBox(height: 16),
              _buildExploreCard(
                context,
                icon: Icons.calendar_today_outlined,
                title: 'Concerts',
                subtitle: 'Find Christian concerts near you',
                onTap: () => context.go('/main/concerts'),
              ),
              const SizedBox(height: 16),
              _buildExploreCard(
                context,
                icon: Icons.school_outlined,
                title: 'Bible 101',
                subtitle: 'Learn the foundations',
                onTap: () => context.go('/main/bible101'),
              ),
              const SizedBox(height: 16),
              _buildExploreCard(
                context,
                icon: Icons.person_outline,
                title: 'Account',
                subtitle: 'Manage your profile',
                onTap: () => context.go('/main/account'),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildExploreCard(
    BuildContext context, {
    required IconData icon,
    required String title,
    required String subtitle,
    required VoidCallback onTap,
  }) {
    return Card(
      elevation: 2,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
      ),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(16),
        child: Padding(
          padding: const EdgeInsets.all(20.0),
          child: Row(
            children: [
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: Theme.of(context).colorScheme.primary.withOpacity(0.1),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Icon(
                  icon,
                  color: Theme.of(context).colorScheme.primary,
                  size: 32,
                ),
              ),
              const SizedBox(width: 16),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: Theme.of(context).textTheme.titleLarge?.copyWith(
                        fontWeight: FontWeight.w600,
                        color: Theme.of(context).colorScheme.primary,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      subtitle,
                      style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                        color: Colors.grey[600],
                      ),
                    ),
                  ],
                ),
              ),
              Icon(
                Icons.chevron_right,
                color: Theme.of(context).colorScheme.primary,
              ),
            ],
          ),
        ),
      ),
    );
  }
}
