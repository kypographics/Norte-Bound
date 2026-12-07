import 'package:flutter/cupertino.dart' show CupertinoIcons;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_typography.dart';
import '../../../preferences/domain/trip_plan_models.dart';

class CuratedTripTemplate {
  const CuratedTripTemplate({
    required this.title,
    required this.subtitle,
    required this.badge,
    required this.daysLabel,
    required this.budgetLabel,
    required this.icon,
    required this.preferences,
  });

  final String title;
  final String subtitle;
  final String badge;
  final String daysLabel;
  final String budgetLabel;
  final IconData icon;
  final TripPreferenceInput preferences;
}

const kCuratedTripTemplates = <CuratedTripTemplate>[
  CuratedTripTemplate(
    title: 'Pagudpud Coastal Classic',
    subtitle: 'White-sand coves, Patapat coastal views & northern waterfalls',
    badge: 'NORTHERN COAST',
    daysLabel: '2 days',
    budgetLabel: '₱2,500 /pax',
    icon: CupertinoIcons.sun_max_fill,
    preferences: TripPreferenceInput(
      availableDays: 2,
      budgetAmount: 2500,
      budgetLevel: 'moderate',
      preferredScenery: ['coastal', 'highland'],
      categories: ['natural_attraction', 'food_culinary'],
      preferredLgus: ['pagudpud', 'bangui', 'burgos'],
      overnightLguCode: 'pagudpud',
      pacing: 'moderate',
    ),
  ),
  CuratedTripTemplate(
    title: 'Heritage & Empanada Crawl',
    subtitle: 'UNESCO baroque churches, sand dunes & iconic Batac food stops',
    badge: 'SOUTH & CENTRAL',
    daysLabel: '1 day',
    budgetLabel: '₱1,500 /pax',
    icon: CupertinoIcons.flame_fill,
    preferences: TripPreferenceInput(
      availableDays: 1,
      budgetAmount: 1500,
      budgetLevel: 'budget',
      preferredScenery: ['heritage_urban', 'coastal'],
      categories: ['heritage_cultural', 'food_culinary', 'recreation_adventure'],
      preferredLgus: ['laoag-city', 'paoay', 'batac-city'],
      pacing: 'moderate',
    ),
  ),
  CuratedTripTemplate(
    title: 'Adams Highland Escape',
    subtitle: 'Misty mountain trails, rainforest cascades & local bugnay wine',
    badge: 'HIDDEN HIGHLANDS',
    daysLabel: '2 days',
    budgetLabel: '₱2,200 /pax',
    icon: CupertinoIcons.tree,
    preferences: TripPreferenceInput(
      availableDays: 2,
      budgetAmount: 2200,
      budgetLevel: 'moderate',
      preferredScenery: ['highland', 'rural_agro'],
      categories: ['natural_attraction', 'agro_eco_tourism'],
      preferredLgus: ['adams', 'solsona', 'dingras'],
      overnightLguCode: 'adams',
      pacing: 'relaxed',
    ),
  ),
];

class CuratedTripsRail extends StatelessWidget {
  const CuratedTripsRail({
    super.key,
    required this.isBuilding,
    required this.onSelectTemplate,
  });

  final bool isBuilding;
  final ValueChanged<CuratedTripTemplate> onSelectTemplate;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;

    return SizedBox(
      height: 196,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        physics: const BouncingScrollPhysics(),
        itemCount: kCuratedTripTemplates.length,
        separatorBuilder: (_, _) => const SizedBox(width: 12),
        itemBuilder: (context, index) {
          final tpl = kCuratedTripTemplates[index];
          return Container(
            width: 278,
            padding: const EdgeInsets.all(18),
            decoration: ShapeDecoration(
              color: index == 0 ? AppColors.deepForest : AppColors.ivorySand,
              shape: ContinuousRectangleBorder(
                borderRadius: const BorderRadius.all(Radius.circular(24)),
                side: BorderSide(
                  color: index == 0 ? Colors.transparent : AppColors.hairline,
                  width: 0.5,
                ),
              ),
            ),
            child: InkWell(
              onTap: isBuilding
                  ? null
                  : () {
                      HapticFeedback.lightImpact();
                      onSelectTemplate(tpl);
                    },
              borderRadius: BorderRadius.circular(20),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 9,
                          vertical: 4,
                        ),
                        decoration: ShapeDecoration(
                          color: index == 0
                              ? AppColors.terracotta
                              : AppColors.skyBlueWash,
                          shape: const StadiumBorder(),
                        ),
                        child: Text(
                          tpl.badge,
                          style: textTheme.labelSmall?.copyWith(
                            fontSize: 9,
                            letterSpacing: 0.8,
                            fontWeight: FontWeight.w700,
                            color: index == 0
                                ? AppColors.ivorySand
                                : AppColors.deepForest,
                          ),
                        ),
                      ),
                      const Spacer(),
                      Icon(
                        tpl.icon,
                        size: 18,
                        color: index == 0
                            ? AppColors.ivorySand.withValues(alpha: 0.85)
                            : AppColors.terracotta,
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  Text(
                    tpl.title,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: textTheme.titleMedium?.copyWith(
                      fontWeight: FontWeight.w800,
                      color: index == 0
                          ? AppColors.ivorySand
                          : AppColors.deepForest,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Expanded(
                    child: Text(
                      tpl.subtitle,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: textTheme.bodySmall?.copyWith(
                        color: index == 0
                            ? AppColors.ivorySand.withValues(alpha: 0.76)
                            : AppColors.mutedForest,
                      ),
                    ),
                  ),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          '${tpl.daysLabel} · ${tpl.budgetLabel}',
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: textTheme.labelSmall?.copyWith(
                            fontWeight: FontWeight.w700,
                            fontFeatures: AppTypography.tabularFigures,
                            color: index == 0
                                ? AppColors.ivorySand
                                : AppColors.deepForest,
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Text(
                        'Plan →',
                        style: textTheme.labelSmall?.copyWith(
                          fontWeight: FontWeight.w700,
                          color: AppColors.terracotta,
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          );
        },
      ),
    );
  }
}
