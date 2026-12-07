import 'package:flutter/cupertino.dart' show CupertinoIcons;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/router/app_routes.dart';
import '../../../core/storage/traveler_local_store.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../shared/widgets/app_card.dart';
import '../../discovery/presentation/widgets/destination_artwork.dart';
import '../../preferences/domain/trip_plan_models.dart';
import '../../preferences/presentation/planner_providers.dart';

/// Dedicated home for the traveler's Active Itinerary, Saved Plans, and
/// Saved Places (Favorites / Bucket List).
class MyTripsScreen extends ConsumerStatefulWidget {
  const MyTripsScreen({super.key});

  @override
  ConsumerState<MyTripsScreen> createState() => _MyTripsScreenState();
}

class _MyTripsScreenState extends ConsumerState<MyTripsScreen> {
  @override
  void initState() {
    super.initState();
    Future.microtask(() {
      if (mounted) {
        ref.read(plannerProvider.notifier).loadSavedItineraries();
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final planner = ref.watch(plannerProvider);
    final localStore = ref.watch(travelerLocalStoreProvider);
    final activeItinerary = planner.itinerary;
    final savedPlans = planner.savedItineraries;
    final favorites = localStore.favorites;

    return Scaffold(
      body: DecoratedBox(
        decoration: const BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [AppColors.warmSand, Color(0xFFF0DFC9)],
          ),
        ),
        child: SafeArea(
          bottom: false,
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 760),
              child: RefreshIndicator(
                color: AppColors.terracotta,
                backgroundColor: AppColors.ivorySand,
                onRefresh: () =>
                    ref.read(plannerProvider.notifier).loadSavedItineraries(),
                child: ListView(
                  physics: const BouncingScrollPhysics(
                    parent: AlwaysScrollableScrollPhysics(),
                  ),
                  padding: const EdgeInsets.fromLTRB(20, 18, 20, 140),
                  children: [
                    Text(
                      'YOUR JOURNEYS',
                      style: textTheme.labelSmall?.copyWith(
                        color: AppColors.terracotta,
                        letterSpacing: 1.4,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text('My trips.', style: textTheme.displayMedium),
                    const SizedBox(height: 8),
                    Text(
                      'Your active itinerary, saved road trips, and bucket-list places across Ilocos Norte.',
                      style: textTheme.bodyMedium?.copyWith(
                        color: AppColors.mutedForest,
                        height: 1.45,
                      ),
                    ),
                    const SizedBox(height: 22),

                    // 1. Active Itinerary Card
                    if (activeItinerary != null) ...[
                      _ActiveTripCard(
                        itinerary: activeItinerary,
                        isNavigating: planner.isNavigating,
                        onOpenItinerary: () {
                          HapticFeedback.lightImpact();
                          context.push(AppRoutes.itinerary);
                        },
                        onOpenMap: () {
                          HapticFeedback.lightImpact();
                          context.push(AppRoutes.itineraryMap);
                        },
                      ),
                      const SizedBox(height: 22),
                    ],

                    // 2. Saved Plans Section
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            'Saved itineraries',
                            style: textTheme.headlineSmall,
                          ),
                        ),
                        IconButton(
                          tooltip: 'Refresh saved plans',
                          visualDensity: VisualDensity.compact,
                          onPressed: () {
                            HapticFeedback.lightImpact();
                            ref
                                .read(plannerProvider.notifier)
                                .loadSavedItineraries();
                          },
                          icon: const Icon(CupertinoIcons.refresh, size: 18),
                        ),
                      ],
                    ),
                    const SizedBox(height: 10),
                    if (savedPlans.isEmpty)
                      AppCard(
                        padding: const EdgeInsets.all(20),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Container(
                                  width: 38,
                                  height: 38,
                                  decoration: const ShapeDecoration(
                                    color: AppColors.skyBlueWash,
                                    shape: ContinuousRectangleBorder(
                                      borderRadius: BorderRadius.all(
                                        Radius.circular(12),
                                      ),
                                    ),
                                  ),
                                  child: const Icon(
                                    CupertinoIcons.map_fill,
                                    size: 18,
                                    color: AppColors.deepForest,
                                  ),
                                ),
                                const SizedBox(width: 12),
                                Expanded(
                                  child: Text(
                                    'No saved itineraries yet',
                                    style: textTheme.titleSmall?.copyWith(
                                      fontWeight: FontWeight.w700,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 8),
                            Text(
                              'Build a custom route with the AI Co-Pilot and tap Save so you can reopen it anytime.',
                              style: textTheme.bodySmall?.copyWith(
                                color: AppColors.mutedForest,
                              ),
                            ),
                            const SizedBox(height: 14),
                            FilledButton.icon(
                              onPressed: () {
                                HapticFeedback.lightImpact();
                                context.go(AppRoutes.planner);
                              },
                              style: FilledButton.styleFrom(
                                backgroundColor: AppColors.terracotta,
                                foregroundColor: AppColors.ivorySand,
                              ),
                              icon: const Icon(
                                CupertinoIcons.sparkles,
                                size: 15,
                              ),
                              label: const Text('Plan a trip with AI'),
                            ),
                          ],
                        ),
                      )
                    else
                      for (final plan in savedPlans) ...[
                        _SavedPlanTile(
                          plan: plan,
                          isOfflineReady: localStore.hasOfflinePlan(plan.id),
                          onOpen: () async {
                            HapticFeedback.lightImpact();
                            final ok = await ref
                                .read(plannerProvider.notifier)
                                .openSavedItinerary(plan.id);
                            if (ok && context.mounted) {
                              context.push(AppRoutes.itinerary);
                            }
                          },
                          onDelete: () {
                            HapticFeedback.lightImpact();
                            ref
                                .read(plannerProvider.notifier)
                                .deleteSavedItinerary(plan.id);
                          },
                        ),
                        const SizedBox(height: 10),
                      ],

                    const SizedBox(height: 24),

                    // 3. Saved Places (Favorites / Bucket List)
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            'Saved places (${favorites.length})',
                            style: textTheme.headlineSmall?.copyWith(
                              fontFeatures: AppTypography.tabularFigures,
                            ),
                          ),
                        ),
                        TextButton(
                          onPressed: () => context.go(AppRoutes.discovery),
                          child: const Text('Browse more'),
                        ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    if (favorites.isEmpty)
                      AppCard(
                        padding: const EdgeInsets.all(18),
                        child: Text(
                          'Tap the heart icon on any destination in Explore to build your Ilocos Norte bucket list here.',
                          style: textTheme.bodySmall?.copyWith(
                            color: AppColors.mutedForest,
                          ),
                        ),
                      )
                    else
                      for (final fav in favorites) ...[
                        _FavoritePlaceTile(
                          favorite: fav,
                          isPinned: planner.preferences.lockedDestinationIds
                              .contains(fav.id),
                          onOpen: () => context.push(
                            '${AppRoutes.destinationDetail}/${fav.slug}',
                          ),
                          onTogglePin: () {
                            HapticFeedback.lightImpact();
                            ref
                                .read(plannerProvider.notifier)
                                .toggleLockedDestination(
                                  fav.id,
                                  name: fav.name,
                                );
                          },
                          onRemoveFavorite: () {
                            HapticFeedback.lightImpact();
                            ref
                                .read(travelerLocalStoreProvider.notifier)
                                .toggleFavorite(fav);
                          },
                        ),
                        const SizedBox(height: 10),
                      ],
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _ActiveTripCard extends StatelessWidget {
  const _ActiveTripCard({
    required this.itinerary,
    required this.isNavigating,
    required this.onOpenItinerary,
    required this.onOpenMap,
  });

  final GeneratedItinerary itinerary;
  final bool isNavigating;
  final VoidCallback onOpenItinerary;
  final VoidCallback onOpenMap;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;

    return Container(
      padding: const EdgeInsets.all(20),
      decoration: const ShapeDecoration(
        color: AppColors.deepForest,
        shape: ContinuousRectangleBorder(
          borderRadius: BorderRadius.all(Radius.circular(26)),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 10,
                  vertical: 4,
                ),
                decoration: const ShapeDecoration(
                  color: AppColors.terracotta,
                  shape: StadiumBorder(),
                ),
                child: Text(
                  isNavigating ? 'LIVE NAVIGATION ACTIVE' : 'CURRENT TRIP',
                  style: textTheme.labelSmall?.copyWith(
                    color: AppColors.ivorySand,
                    fontWeight: FontWeight.w700,
                    letterSpacing: 0.8,
                  ),
                ),
              ),
              const Spacer(),
              Text(
                '₱${itinerary.expenseBreakdown.totalEstimatedCost.round()}',
                style: textTheme.titleMedium?.copyWith(
                  color: AppColors.ivorySand,
                  fontWeight: FontWeight.w800,
                  fontFeatures: AppTypography.tabularFigures,
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Text(
            '${itinerary.totalDays}-Day Ilocos Norte Itinerary',
            style: textTheme.headlineSmall?.copyWith(
              color: AppColors.ivorySand,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            '${itinerary.totalStops} verified stops · ${itinerary.totalDistanceKm} km total route',
            style: textTheme.bodySmall?.copyWith(
              color: AppColors.ivorySand.withValues(alpha: 0.76),
              fontFeatures: AppTypography.tabularFigures,
            ),
          ),
          const SizedBox(height: 16),
          Wrap(
            spacing: 10,
            runSpacing: 8,
            children: [
              FilledButton.icon(
                onPressed: onOpenItinerary,
                style: FilledButton.styleFrom(
                  backgroundColor: AppColors.terracotta,
                  foregroundColor: AppColors.ivorySand,
                ),
                icon: const Icon(CupertinoIcons.list_bullet, size: 15),
                label: const Text('View schedule'),
              ),
              OutlinedButton.icon(
                onPressed: onOpenMap,
                style: OutlinedButton.styleFrom(
                  foregroundColor: AppColors.ivorySand,
                  side: BorderSide(
                    color: AppColors.ivorySand.withValues(alpha: 0.35),
                  ),
                ),
                icon: const Icon(CupertinoIcons.location_north_fill, size: 14),
                label: Text(isNavigating ? 'Resume live map' : 'Open map'),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _SavedPlanTile extends StatelessWidget {
  const _SavedPlanTile({
    required this.plan,
    required this.isOfflineReady,
    required this.onOpen,
    required this.onDelete,
  });

  final SavedItinerarySummary plan;
  final bool isOfflineReady;
  final VoidCallback onOpen;
  final VoidCallback onDelete;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;

    return AppCard(
      onTap: onOpen,
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
      child: Row(
        children: [
          Container(
            width: 44,
            height: 44,
            decoration: const ShapeDecoration(
              color: AppColors.skyBlueWash,
              shape: ContinuousRectangleBorder(
                borderRadius: BorderRadius.all(Radius.circular(14)),
              ),
            ),
            child: const Icon(
              CupertinoIcons.bookmark_fill,
              color: AppColors.deepForest,
              size: 19,
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  plan.title,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: textTheme.titleSmall?.copyWith(
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 3),
                Text(
                  '${plan.totalDays}d · ${plan.stopCount} stops · ₱${plan.totalEstimatedCost.round()}${isOfflineReady ? ' · Offline ready' : ''}',
                  style: textTheme.bodySmall?.copyWith(
                    color: AppColors.mutedForest,
                    fontFeatures: AppTypography.tabularFigures,
                  ),
                ),
              ],
            ),
          ),
          IconButton(
            tooltip: 'Delete saved plan',
            onPressed: onDelete,
            icon: const Icon(
              CupertinoIcons.trash,
              size: 18,
              color: AppColors.mutedForest,
            ),
          ),
        ],
      ),
    );
  }
}

class _FavoritePlaceTile extends StatelessWidget {
  const _FavoritePlaceTile({
    required this.favorite,
    required this.isPinned,
    required this.onOpen,
    required this.onTogglePin,
    required this.onRemoveFavorite,
  });

  final FavoriteDestination favorite;
  final bool isPinned;
  final VoidCallback onOpen;
  final VoidCallback onTogglePin;
  final VoidCallback onRemoveFavorite;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;

    return AppCard(
      onTap: onOpen,
      padding: const EdgeInsets.all(12),
      child: Row(
        children: [
          SizedBox(
            width: 58,
            height: 58,
            child: DestinationArtwork(
              categoryCode: favorite.categoryCode,
              slug: favorite.slug,
              name: favorite.name,
              imageUrl: favorite.imageUrl,
              borderRadius: 14,
              iconSize: 22,
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  favorite.name,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: textTheme.titleSmall?.copyWith(
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 3),
                Text(
                  favorite.lguName,
                  style: textTheme.bodySmall?.copyWith(
                    color: AppColors.mutedForest,
                  ),
                ),
              ],
            ),
          ),
          TextButton(
            onPressed: onTogglePin,
            style: TextButton.styleFrom(
              backgroundColor: isPinned
                  ? AppColors.skyBlueWash
                  : AppColors.warmSand.withValues(alpha: 0.7),
              foregroundColor: AppColors.deepForest,
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
              minimumSize: Size.zero,
              tapTargetSize: MaterialTapTargetSize.shrinkWrap,
              shape: const StadiumBorder(),
            ),
            child: Text(
              isPinned ? '✓ Pinned' : '+ Pin',
              style: textTheme.labelSmall?.copyWith(
                color: AppColors.deepForest,
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
          IconButton(
            tooltip: 'Remove favorite',
            visualDensity: VisualDensity.compact,
            onPressed: onRemoveFavorite,
            icon: const Icon(
              CupertinoIcons.heart_fill,
              size: 18,
              color: AppColors.terracotta,
            ),
          ),
        ],
      ),
    );
  }
}
