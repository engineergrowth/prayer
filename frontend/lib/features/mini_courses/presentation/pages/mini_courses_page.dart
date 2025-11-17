import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../explore/presentation/widgets/more_menu_card.dart';
import '../../../main/presentation/widgets/bottom_navigation.dart';
import '../../../bible101/providers/bible101_provider.dart';

class MiniCourse {
  const MiniCourse({
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.route,
    this.trackCompletion = false,
  });

  final IconData icon;
  final String title;
  final String subtitle;
  final String route;
  final bool trackCompletion;
}

class MiniCoursesPage extends ConsumerWidget {
  const MiniCoursesPage({super.key});

  static const int _exploreTabIndex = 4;
  static final List<MiniCourse> _courses = [
    const MiniCourse(
      icon: Icons.school_outlined,
      title: 'Bible 101',
      subtitle: 'An intro to get you started with reading the Bible',
      route: '/main/bible101',
      trackCompletion: true,
    ),
  ];

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final bible101Completion = ref.watch(bible101CompletedProvider);

    return Scaffold(
      body: SafeArea(
        child: ListView.separated(
          padding: const EdgeInsets.all(24.0),
          itemBuilder: (context, index) {
            if (index == 0) {
              return _buildHeader(context);
            }

            final course = _courses[index - 1];
            final bool isCompleted = course.trackCompletion
                ? bible101Completion.maybeWhen(
                    data: (value) => value,
                    orElse: () => false,
                  )
                : false;

            return MoreMenuCard(
              icon: Icon(course.icon),
              title: course.title,
              subtitle: course.subtitle,
              onTap: () => context.go(course.route),
              trailing: isCompleted
                  ? Icon(
                      Icons.check_circle,
                      color: Theme.of(context).colorScheme.primary,
                    )
                  : null,
            );
          },
          separatorBuilder: (context, index) {
            // Add extra spacing between header and first card
            if (index == 0) {
              return const SizedBox(height: 24);
            }
            return const SizedBox(height: 16);
          },
          itemCount: _courses.length + 1,
        ),
      ),
      bottomNavigationBar: BottomNavigation(
        currentIndex: _exploreTabIndex,
        onTap: (index) => context.go('/main?tab=$index'),
      ),
    );
  }

  Widget _buildHeader(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'Mini-Courses',
          style: Theme.of(context).textTheme.displaySmall?.copyWith(
                fontWeight: FontWeight.bold,
                color: Theme.of(context).colorScheme.primary,
                letterSpacing: -0.5,
                fontSize: 32,
              ),
        ),
        const SizedBox(height: 8),
        Text(
          'Short, easy lessons designed to help you grasp the basics with confidence.',
          style: Theme.of(context).textTheme.bodyLarge?.copyWith(
                color: Theme.of(context).colorScheme.onSurface.withOpacity(0.7),
                fontSize: 16,
                height: 1.35,
              ),
        ),
      ],
    );
  }
}
