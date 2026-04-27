import 'package:flutter/material.dart';
import 'package:font_awesome_flutter/font_awesome_flutter.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/di/injection.dart';
import '../../../../core/network/api_client.dart';
import '../widgets/more_menu_card.dart';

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
              const SizedBox(height: 12),
              Text(
                'More',
                style: Theme.of(context).textTheme.displaySmall?.copyWith(
                      fontWeight: FontWeight.bold,
                      color: Theme.of(context).colorScheme.primary,
                      letterSpacing: -0.5,
                      fontSize: 32,
                    ),
              ),
              const SizedBox(height: 24),
              FutureBuilder(
                future: getIt<ApiClient>().getMe(),
                builder: (context, snapshot) {
                  final enabled = snapshot.hasData
                      ? ((snapshot.data!.data['profile']?['encouragementAiEnabled'] ?? true) != false)
                      : true;

                  if (snapshot.connectionState == ConnectionState.done && !enabled) {
                    return const SizedBox.shrink();
                  }

                  return Column(
                    children: [
                      MoreMenuCard(
                        icon: const FaIcon(FontAwesomeIcons.featherPointed),
                        title: 'Encouragement',
                        subtitle: 'Daily encouragement with Scripture',
                        onTap: () => context.go('/main/reflect'),
                      ),
                      const SizedBox(height: 16),
                    ],
                  );
                },
              ),
              MoreMenuCard(
                icon: const FaIcon(FontAwesomeIcons.book),
                title: 'Books',
                subtitle: 'Recommended reading',
                onTap: () => context.go('/main/books'),
              ),
              const SizedBox(height: 16),
              // MoreMenuCard(
              //   icon: const FaIcon(FontAwesomeIcons.guitar),
              //   title: 'Concerts',
              //   subtitle: 'Live concert information',
              //   onTap: () => context.go('/main/concerts'),
              // ),
              // const SizedBox(height: 16),
              MoreMenuCard(
                icon: const FaIcon(FontAwesomeIcons.chalkboardUser),
                title: 'Mini-Courses',
                subtitle: 'Intro lessons for beginners',
                onTap: () => context.go('/main/mini-courses'),
              ),
              const SizedBox(height: 16),
              MoreMenuCard(
                icon: const FaIcon(FontAwesomeIcons.user),
                title: 'Account',
                subtitle: 'Manage your profile',
                onTap: () => context.go('/main/account'),
              ),
              const SizedBox(height: 16),
              MoreMenuCard(
                icon: const FaIcon(FontAwesomeIcons.circleInfo),
                title: 'About',
                subtitle: 'App news and credits',
                onTap: () => context.go('/main/about'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
