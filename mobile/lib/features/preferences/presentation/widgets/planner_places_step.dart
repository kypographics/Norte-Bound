import 'package:flutter/cupertino.dart' show CupertinoIcons;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_typography.dart';
import '../../../../shared/widgets/app_card.dart';
import '../../../../shared/widgets/loading_skeleton.dart';
import '../../../discovery/presentation/widgets/destination_artwork.dart';
import '../../domain/trip_plan_models.dart';

/// Step 3 of the AI Co-Pilot: review ranked, verified recommendations, pin
/// preferred stops, or relax constraints if zero places match.
class PlannerPlacesStep extends StatelessWidget {
  const PlannerPlacesStep({
    super.key,
    required this.prefs,
    required this.originLabel,
    required this.lockedStopNames,
    required this.isLoading,
    required this.response,
    required this.onPickOrigin,
    required this.onEditDetails,
    required this.onFindPlaces,
    required this.onToggleStop,
    required this.onApplyRelaxation,
    this.promptPinnedIds = const <int>{},
  });

  final TripPreferenceInput prefs;
  final String originLabel;
  final Map<int, String> lockedStopNames;
  final bool isLoading;
  final RecommendationResponse? response;
  final VoidCallback onPickOrigin;
  final VoidCallback onEditDetails;
  final VoidCallback onFindPlaces;
  final ValueChanged<int> onToggleStop;
  final ValueChanged<Map<String, dynamic>> onApplyRelaxation;
  final Set<int> promptPinnedIds;

  String get _transportLabel => switch (prefs.transportMode) {
        'privateCar' => 'Private car',
        'publicCommute' => 'Commute',
        _ => 'Motorcycle',
      };

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final budgetRounded = (prefs.budgetAmount ?? 2500).round();
    final scopeLabel =
        prefs.budgetScope == 'totalGroup' ? 'total' : '/person';

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        // Active preference summary bar + quiet origin chip
        AppCard(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  const Icon(
                    CupertinoIcons.slider_horizontal_3,
                    size: 16,
                    color: AppColors.terracotta,
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Text(
                      '${prefs.availableDays}d · ${prefs.groupSize} pax · ₱$budgetRounded $scopeLabel · $_transportLabel',
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: textTheme.bodySmall?.copyWith(
                        color: AppColors.deepForest,
                        fontWeight: FontWeight.w600,
                        fontFeatures: AppTypography.tabularFigures,
                      ),
                    ),
                  ),
                  TextButton(
                    onPressed: () {
                      HapticFeedback.lightImpact();
                      onEditDetails();
                    },
                    style: TextButton.styleFrom(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 6,
                      ),
                      minimumSize: Size.zero,
                      tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                    ),
                    child: const Text('Edit'),
                  ),
                ],
              ),
              const SizedBox(height: 6),
              InkWell(
                onTap: () {
                  HapticFeedback.lightImpact();
                  onPickOrigin();
                },
                borderRadius: BorderRadius.circular(99),
                child: Padding(
                  padding: const EdgeInsets.symmetric(vertical: 2),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Icon(
                        CupertinoIcons.location_solid,
                        size: 12,
                        color: AppColors.terracotta,
                      ),
                      const SizedBox(width: 5),
                      Flexible(
                        child: Text(
                          'From $originLabel ▾',
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: textTheme.labelSmall?.copyWith(
                            color: AppColors.mutedForest,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),

        // Removable pinned stops
        if (prefs.lockedDestinationIds.isNotEmpty) ...[
          const SizedBox(height: 12),
          AppCard(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Included stops',
                  style: textTheme.labelMedium?.copyWith(
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 8),
                Wrap(
                  spacing: 8,
                  runSpacing: 6,
                  children: [
                    for (final id in prefs.lockedDestinationIds)
                      InputChip(
                        label: Text(
                          lockedStopNames[id] ?? 'Stop #$id',
                          style: const TextStyle(color: AppColors.deepForest),
                        ),
                        backgroundColor: AppColors.skyBlueWash,
                        side: BorderSide.none,
                        onDeleted: () {
                          HapticFeedback.lightImpact();
                          onToggleStop(id);
                        },
                      ),
                  ],
                ),
              ],
            ),
          ),
        ],

        const SizedBox(height: 14),

        if (isLoading) ...[
          const LoadingSkeleton(height: 150, borderRadius: 24),
          const SizedBox(height: 12),
          const LoadingSkeleton(height: 150, borderRadius: 24),
        ] else if (response == null) ...[
          AppCard(
            padding: const EdgeInsets.all(18),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Ready to find matching places',
                  style: textTheme.titleSmall?.copyWith(
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 6),
                Text(
                  'Tap below to score verified Ilocos Norte destinations based on your trip details, or build an itinerary directly.',
                  style: textTheme.bodySmall?.copyWith(
                    color: AppColors.mutedForest,
                  ),
                ),
                const SizedBox(height: 14),
                SizedBox(
                  width: double.infinity,
                  child: OutlinedButton.icon(
                    onPressed: () {
                      HapticFeedback.lightImpact();
                      onFindPlaces();
                    },
                    style: OutlinedButton.styleFrom(
                      foregroundColor: AppColors.deepForest,
                      side: const BorderSide(color: AppColors.deepForest),
                      padding: const EdgeInsets.symmetric(vertical: 12),
                      shape: const ContinuousRectangleBorder(
                        borderRadius: BorderRadius.all(Radius.circular(16)),
                      ),
                    ),
                    icon: const Icon(CupertinoIcons.compass, size: 16),
                    label: const Text('Find matching places'),
                  ),
                ),
              ],
            ),
          ),
        ] else if (response!.items.isEmpty) ...[
          AppCard(
            padding: const EdgeInsets.all(18),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'No verified matches found',
                  style: textTheme.titleSmall?.copyWith(
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 6),
                Text(
                  'Adjust one constraint below to widen matching places.',
                  style: textTheme.bodySmall?.copyWith(
                    color: AppColors.mutedForest,
                  ),
                ),
                const SizedBox(height: 12),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    for (final suggestion in response!.relaxationSuggestions)
                      FilledButton(
                        onPressed: () {
                          HapticFeedback.lightImpact();
                          onApplyRelaxation(suggestion.patch);
                        },
                        style: FilledButton.styleFrom(
                          backgroundColor: AppColors.terracotta,
                          foregroundColor: AppColors.ivorySand,
                        ),
                        child: Text(suggestion.label),
                      ),
                  ],
                ),
              ],
            ),
          ),
        ] else ...[
          _MatchedPlacesList(
            response: response!,
            lockedIds: prefs.lockedDestinationIds,
            promptPinnedIds: promptPinnedIds,
            onToggleStop: onToggleStop,
          ),
        ],
      ],
    );
  }
}

class _MatchedPlacesList extends StatelessWidget {
  const _MatchedPlacesList({
    required this.response,
    required this.lockedIds,
    required this.promptPinnedIds,
    required this.onToggleStop,
  });

  final RecommendationResponse response;
  final List<int> lockedIds;
  final Set<int> promptPinnedIds;
  final ValueChanged<int> onToggleStop;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final pct = (response.dispersalSummary.lesserKnownRatio * 100).round();

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'Matching places (${response.items.length})',
          style: textTheme.headlineSmall,
        ),
        const SizedBox(height: 4),
        Text(
          '${response.dispersalSummary.lesserKnownCount} of ${response.dispersalSummary.totalCount} suggested stops are community or lesser-known places ($pct%).',
          style: textTheme.bodySmall?.copyWith(
            color: AppColors.mutedForest,
            fontFeatures: AppTypography.tabularFigures,
          ),
        ),
        const SizedBox(height: 12),
        for (final stop in response.items) ...[
          AppCard(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 5,
                      ),
                      decoration: const ShapeDecoration(
                        color: AppColors.skyBlueWash,
                        shape: StadiumBorder(),
                      ),
                      child: Text(
                        '${stop.matchPercentage}% match',
                        style: textTheme.labelSmall?.copyWith(
                          color: AppColors.deepForest,
                          fontWeight: FontWeight.w700,
                          fontFeatures: AppTypography.tabularFigures,
                        ),
                      ),
                    ),
                    if (promptPinnedIds.contains(stop.id) &&
                        lockedIds.contains(stop.id)) ...[
                      const SizedBox(width: 6),
                      Flexible(
                        child: Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 9,
                            vertical: 5,
                          ),
                          decoration: const ShapeDecoration(
                            color: AppColors.skyBlueWash,
                            shape: StadiumBorder(),
                          ),
                          child: Text(
                            'Pinned from prompt',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: textTheme.labelSmall?.copyWith(
                              color: AppColors.deepForest,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        ),
                      ),
                    ] else if (stop.isLesserKnown) ...[
                      const SizedBox(width: 6),
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 9,
                          vertical: 5,
                        ),
                        decoration: ShapeDecoration(
                          color: AppColors.terracottaWash,
                          shape: const StadiumBorder(),
                        ),
                        child: Text(
                          'Hidden gem',
                          style: textTheme.labelSmall?.copyWith(
                            color: AppColors.terracotta,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ),
                    ],
                    const Spacer(),
                    IconButton(
                      tooltip: lockedIds.contains(stop.id)
                          ? 'Remove stop'
                          : 'Include stop',
                      onPressed: () {
                        HapticFeedback.lightImpact();
                        onToggleStop(stop.id);
                      },
                      icon: Icon(
                        lockedIds.contains(stop.id)
                            ? CupertinoIcons.checkmark_circle_fill
                            : CupertinoIcons.plus_circle,
                        color: lockedIds.contains(stop.id)
                            ? AppColors.terracotta
                            : AppColors.deepForest,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    SizedBox(
                      width: 72,
                      height: 72,
                      child: DestinationArtwork(
                        categoryCode: stop.categoryCode,
                        slug: stop.slug,
                        name: stop.name,
                        imageUrl: stop.imageUrl,
                        borderRadius: 16,
                        iconSize: 26,
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          InkWell(
                            onTap: () => context.push(
                              '${AppRoutes.destinationDetail}/${stop.slug}',
                            ),
                            child: Text(
                              stop.name,
                              style: textTheme.titleMedium?.copyWith(
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            '${stop.lguName} · ${stop.entryLabel} · ${stop.estimatedTravelMinutes} mins away · ~${stop.recommendedDurationMinutes} mins',
                            style: textTheme.bodySmall?.copyWith(
                              color: AppColors.mutedForest,
                              fontFeatures: AppTypography.tabularFigures,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
                if (stop.explanationReasons.isNotEmpty) ...[
                  const SizedBox(height: 10),
                  Wrap(
                    spacing: 6,
                    runSpacing: 6,
                    children: [
                      for (final reason in stop.explanationReasons.take(2))
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 10,
                            vertical: 4,
                          ),
                          decoration: BoxDecoration(
                            color: AppColors.warmSand.withValues(alpha: 0.7),
                            borderRadius: const BorderRadius.all(
                              Radius.circular(10),
                            ),
                          ),
                          child: Text(
                            reason,
                            style: textTheme.labelSmall?.copyWith(
                              color: AppColors.deepForest,
                            ),
                          ),
                        ),
                    ],
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(height: 10),
        ],
      ],
    );
  }
}
