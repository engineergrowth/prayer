## Investigation Summary

1. **More screen UI** - `ExplorePage` (`frontend/lib/features/explore/presentation/pages/explore_page.dart`) renders the "More" tab, including the `_buildExploreCard` helper that lays out each quick-link tile.
2. **Bible 101 launcher tile** - the `_buildExploreCard` invocation with `title: 'Bible 101'` inside `ExplorePage.build` defines the existing button and wires its `onTap` to the Bible course.
3. **Launch mechanism** - tapping the tile calls `context.go('/main/bible101')`, so GoRouter pushes the `bible101` child route declared in `frontend/lib/core/router/app_router.dart`. There is no modal sheet; navigation is a full-screen route change.
4. **Course content widget** - the `/main/bible101` route builds the `Bible101Page` (`frontend/lib/features/bible101/presentation/pages/bible101_page.dart`), a `ConsumerStatefulWidget` that loads lessons, tracks progress, and internally uses a `showModalBottomSheet` only for its in-page section picker.

## Implementation Plan

1. **Create MiniCoursesPage**
   - Add `frontend/lib/features/mini_courses/presentation/pages/mini_courses_page.dart` with a `StatelessWidget` (`MiniCoursesPage`) that shows a Scaffold/SafeArea containing a data-driven `ListView`.
   - Define a simple `MiniCourse` model (title, description, icon, target route) and seed it with the Bible 101 entry whose action calls `context.go('/main/bible101')`. This keeps the launch logic alongside the course metadata and makes it trivial to append future courses.
   - Optionally extract a reusable card widget (e.g., `MiniCourseCard`) if the UI mirrors `_buildExploreCard`; otherwise, keep styling inline but match the More screen aesthetic.

2. **Wire routing**
   - In `frontend/lib/core/router/app_router.dart`, add a `GoRoute` under the `/main` branch with `path: 'mini-courses'` that returns the new `MiniCoursesPage`.
   - Keep the route grouped with other "More" destinations to preserve navigation behavior (the Explore tab will still be active when visiting the page).

3. **Update the More tab entry point**
   - Modify `frontend/lib/features/explore/presentation/pages/explore_page.dart` so the Bible 101 card is replaced by a "Mini-Courses" card whose `onTap` navigates to `/main/mini-courses`. Reuse `_buildExploreCard` for consistent layout.
   - Move the Bible 101 subtitle text ("Learn the foundations") into the MiniCoursesPage list item so users still see the description near the actual course entry.

4. **Ensure reusability for future courses**
   - Inside `MiniCoursesPage`, keep the course data in a list so adding "Christianity 101," "Prayer 101," etc., only requires inserting new `MiniCourse` items with their icons, descriptions, and route callbacks.
   - If additional courses will share the Explore card appearance, consider extracting `_buildExploreCard` into a shared widget (e.g., `MoreMenuCard`) housed in `frontend/lib/features/explore/presentation/widgets/` so both ExplorePage and MiniCoursesPage consume it. This refactor can happen now if desired or later without impacting routing.

5. **Validation**
   - After implementation, run the Flutter app and manually verify:
     - The More tab now lists "Mini-Courses" instead of "Bible 101".
     - Navigating to Mini-Courses shows a scalable list with Bible 101 as the first entry.
     - Selecting Bible 101 still reaches `Bible101Page` via GoRouter, preserving lesson progress and any in-page sheet behavior.
