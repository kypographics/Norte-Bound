import 'package:flutter/material.dart';

import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_typography.dart';

/// Slim conversational progress indicator shown during the 5-question flow.
class PlannerProgressHeader extends StatelessWidget {
  const PlannerProgressHeader({
    super.key,
    required this.currentQuestion,
    required this.totalQuestions,
    this.onSkipToPlaces,
  });

  final int currentQuestion;
  final int totalQuestions;
  final VoidCallback? onSkipToPlaces;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final progress = (currentQuestion + 1) / totalQuestions;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Wrap(
          alignment: WrapAlignment.spaceBetween,
          crossAxisAlignment: WrapCrossAlignment.center,
          spacing: 8,
          runSpacing: 4,
          children: [
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
              decoration: const ShapeDecoration(
                color: AppColors.skyBlueWash,
                shape: StadiumBorder(),
              ),
              child: Text(
                'Question ${currentQuestion + 1} of $totalQuestions',
                style: textTheme.labelSmall?.copyWith(
                  color: AppColors.deepForest,
                  fontWeight: FontWeight.w700,
                  fontFeatures: AppTypography.tabularFigures,
                ),
              ),
            ),
            if (onSkipToPlaces != null)
              TextButton(
                onPressed: onSkipToPlaces,
                style: TextButton.styleFrom(
                  foregroundColor: AppColors.mutedForest,
                  padding: const EdgeInsets.symmetric(
                    horizontal: 8,
                    vertical: 4,
                  ),
                  minimumSize: Size.zero,
                  tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                  textStyle: textTheme.labelMedium?.copyWith(
                    fontWeight: FontWeight.w600,
                  ),
                ),
                child: const Text('Skip to places â†’'),
              ),
          ],
        ),
        const SizedBox(height: 8),
        ClipRRect(
          borderRadius: BorderRadius.circular(99),
          child: TweenAnimationBuilder<double>(
            tween: Tween<double>(begin: 0, end: progress),
            duration: const Duration(milliseconds: 280),
            curve: Curves.easeOutCubic,
            builder: (context, value, _) => LinearProgressIndicator(
              value: value,
              minHeight: 5,
              backgroundColor: AppColors.deepForest.withValues(alpha: 0.1),
              valueColor: const AlwaysStoppedAnimation<Color>(
                AppColors.terracotta,
              ),
            ),
          ),
        ),
      ],
    );
  }
}
