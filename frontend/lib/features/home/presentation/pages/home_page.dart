import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

class HomePage extends StatelessWidget {
  const HomePage({super.key});

  @override
  Widget build(BuildContext context) {
    // Redirect to Verse of the Day tab (index 1)
    WidgetsBinding.instance.addPostFrameCallback((_) {
      context.go('/main?tab=1');
    });

    return const Scaffold(
      body: Center(
        child: CircularProgressIndicator(),
      ),
    );
  }
}
