import 'dart:ui';

import 'package:flutter/cupertino.dart' show CupertinoIcons;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/router/app_routes.dart';
import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../features/preferences/presentation/planner_providers.dart';

class AppShellScaffold extends ConsumerWidget {
  const AppShellScaffold({super.key, required this.navigationShell});

  final StatefulNavigationShell navigationShell;

  static const _dockShape = ContinuousRectangleBorder(
    borderRadius: BorderRadius.all(Radius.circular(28)),
  );

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final planner = ref.watch(plannerProvider);
    final pinnedCount = planner.preferences.lockedDestinationIds.length;
    final currentTab = navigationShell.currentIndex;

    String? nextStopName;
    if (planner.isNavigating && planner.itinerary != null) {
      final days = planner.itinerary!.days;
      if (days.isNotEmpty) {
        final day = days[planner.activeNavDayIndex.clamp(0, days.length - 1)];
        if (day.stops.isNotEmpty) {
          final stop =
              day.stops[planner.activeNavStopIndex.clamp(
                0,
                day.stops.length - 1,
              )];
          nextStopName = stop.name;
        }
      }
    }

    final showActiveRouteBanner = nextStopName != null;
    final showTripBasket =
        !showActiveRouteBanner &&
        pinnedCount > 0 &&
        (currentTab == 0 || currentTab == 2);

    const destinations = <_DockDestination>[
      _DockDestination(
        index: 0,
        icon: CupertinoIcons.compass,
        label: 'Explore',
      ),
      _DockDestination(
        index: 1,
        icon: CupertinoIcons.sparkles,
        label: 'AI Co-Pilot',
      ),
      _DockDestination(
        index: 2,
        icon: CupertinoIcons.map_fill,
        label: 'My Trips',
      ),
      _DockDestination(
        index: 3,
        icon: CupertinoIcons.person_crop_circle,
        label: 'Profile',
      ),
    ];

    return Scaffold(
      backgroundColor: AppColors.warmSand,
      extendBody: true,
      body: navigationShell,
      bottomNavigationBar: SafeArea(
        top: false,
        minimum: const EdgeInsets.fromLTRB(16, 0, 16, 12),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (showActiveRouteBanner) ...[
              _ActiveRouteMiniBanner(
                stopName: nextStopName,
                onTap: () {
                  HapticFeedback.lightImpact();
                  context.push(AppRoutes.itineraryMap);
                },
              ),
              const SizedBox(height: 8),
            ] else if (showTripBasket) ...[
              _FloatingTripBasketPill(
                pinnedCount: pinnedCount,
                onTap: () {
                  HapticFeedback.lightImpact();
                  navigationShell.goBranch(1);
                },
              ),
              const SizedBox(height: 8),
            ],
            DecoratedBox(
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(28),
                boxShadow: [
                  BoxShadow(
                    color: AppColors.deepForest.withValues(alpha: 0.2),
                    blurRadius: 28,
                    offset: const Offset(0, 12),
                  ),
                ],
              ),
              child: ClipPath(
                clipper: const ShapeBorderClipper(shape: _dockShape),
                child: BackdropFilter(
                  filter: ImageFilter.blur(sigmaX: 20, sigmaY: 20),
                  child: Container(
                    height: 72,
                    padding: const EdgeInsets.symmetric(
                      horizontal: 6,
                      vertical: 6,
                    ),
                    decoration: ShapeDecoration(
                      color: AppColors.deepForest.withValues(alpha: 0.82),
                      shape: const ContinuousRectangleBorder(
                        borderRadius: BorderRadius.all(Radius.circular(28)),
                        side: BorderSide(color: Color(0x2EFAF4EC), width: 0.5),
                      ),
                    ),
                    child: Row(
                      children: [
                        for (final destination in destinations)
                          Expanded(
                            child: _DockItem(
                              destination: destination,
                              selected: currentTab == destination.index,
                              onTap: () {
                                HapticFeedback.lightImpact();
                                navigationShell.goBranch(
                                  destination.index,
                                  initialLocation:
                                      currentTab == destination.index,
                                );
                              },
                            ),
                          ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _FloatingTripBasketPill extends StatelessWidget {
  const _FloatingTripBasketPill({
    required this.pinnedCount,
    required this.onTap,
  });

  final int pinnedCount;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;

    return ConstrainedBox(
      constraints: const BoxConstraints(maxWidth: 460),
      child: Material(
        color: AppColors.ivorySand.withValues(alpha: 0.95),
        shape: const ContinuousRectangleBorder(
          borderRadius: BorderRadius.all(Radius.circular(20)),
          side: BorderSide(color: AppColors.hairline, width: 0.5),
        ),
        elevation: 4,
        shadowColor: AppColors.deepForest.withValues(alpha: 0.14),
        child: InkWell(
          onTap: onTap,
          customBorder: const ContinuousRectangleBorder(
            borderRadius: BorderRadius.all(Radius.circular(20)),
          ),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
            child: Row(
              children: [
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 8,
                    vertical: 4,
                  ),
                  decoration: const ShapeDecoration(
                    color: AppColors.skyBlueWash,
                    shape: StadiumBorder(),
                  ),
                  child: Text(
                    '$pinnedCount pinned',
                    style: textTheme.labelSmall?.copyWith(
                      color: AppColors.deepForest,
                      fontWeight: FontWeight.w700,
                      fontFeatures: AppTypography.tabularFigures,
                    ),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Text(
                    pinnedCount == 1
                        ? '1 place in your trip basket'
                        : '$pinnedCount places in your trip basket',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: textTheme.bodySmall?.copyWith(
                      color: AppColors.deepForest,
                      fontWeight: FontWeight.w600,
                      fontFeatures: AppTypography.tabularFigures,
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                Text(
                  'Plan Trip →',
                  style: textTheme.labelMedium?.copyWith(
                    color: AppColors.terracotta,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _ActiveRouteMiniBanner extends StatelessWidget {
  const _ActiveRouteMiniBanner({required this.stopName, required this.onTap});

  final String stopName;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;

    return ConstrainedBox(
      constraints: const BoxConstraints(maxWidth: 480),
      child: Material(
        color: AppColors.terracotta,
        shape: const ContinuousRectangleBorder(
          borderRadius: BorderRadius.all(Radius.circular(20)),
        ),
        elevation: 5,
        child: InkWell(
          onTap: onTap,
          customBorder: const ContinuousRectangleBorder(
            borderRadius: BorderRadius.all(Radius.circular(20)),
          ),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
            child: Row(
              children: [
                const Icon(
                  CupertinoIcons.location_north_fill,
                  size: 16,
                  color: AppColors.ivorySand,
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    'Heading to $stopName',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: textTheme.labelMedium?.copyWith(
                      color: AppColors.ivorySand,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                Text(
                  'Resume Map →',
                  style: textTheme.labelSmall?.copyWith(
                    color: AppColors.ivorySand,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _DockDestination {
  const _DockDestination({
    required this.index,
    required this.icon,
    required this.label,
  });

  final int index;
  final IconData icon;
  final String label;
}

class _DockItem extends StatelessWidget {
  const _DockItem({
    required this.destination,
    required this.selected,
    required this.onTap,
  });

  final _DockDestination destination;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;

    return Semantics(
      button: true,
      selected: selected,
      label: destination.label,
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(18),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 2, vertical: 4),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                AnimatedContainer(
                  duration: const Duration(milliseconds: 180),
                  curve: Curves.easeOut,
                  width: 34,
                  height: 26,
                  decoration: ShapeDecoration(
                    color: selected ? AppColors.terracotta : Colors.transparent,
                    shape: const ContinuousRectangleBorder(
                      borderRadius: BorderRadius.all(Radius.circular(10)),
                    ),
                  ),
                  child: Icon(
                    destination.icon,
                    size: 18,
                    color: selected
                        ? AppColors.ivorySand
                        : AppColors.ivorySand.withValues(alpha: 0.72),
                  ),
                ),
                const SizedBox(height: 3),
                Text(
                  destination.label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: textTheme.labelSmall?.copyWith(
                    fontSize: 10.5,
                    fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
                    color: selected
                        ? AppColors.ivorySand
                        : AppColors.ivorySand.withValues(alpha: 0.72),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
