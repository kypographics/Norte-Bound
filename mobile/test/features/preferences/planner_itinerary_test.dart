import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:norte_bound/core/theme/app_theme.dart';
import 'package:norte_bound/features/auth/presentation/auth_providers.dart';
import 'package:norte_bound/features/discovery/presentation/discovery_providers.dart';
import 'package:norte_bound/features/itinerary/presentation/itinerary_screen.dart';
import 'package:norte_bound/features/map/presentation/itinerary_map_screen.dart';
import 'package:norte_bound/features/preferences/data/planner_repository.dart';
import 'package:norte_bound/features/preferences/domain/trip_plan_models.dart';
import 'package:norte_bound/features/preferences/presentation/planner_providers.dart';
import 'package:norte_bound/features/preferences/presentation/planner_screen.dart';

import '../../support/fake_auth_notifier.dart';
import '../../support/fake_discovery.dart';

class _FakePlannerRepository extends PlannerRepository {
  _FakePlannerRepository() : super(Dio());

  @override
  Future<List<SavedItinerarySummary>> fetchSavedItineraries() async {
    return const [
      SavedItinerarySummary(
        id: 1,
        title: 'Laoag City 2-Day Plan',
        totalDays: 2,
        totalEstimatedCost: 1450,
        stopCount: 6,
      ),
    ];
  }

  @override
  Future<void> deleteSavedItinerary(int itineraryId) async {}

  @override
  Future<int> saveItinerary({
    required String title,
    required GeneratedItinerary itinerary,
    required TripPreferenceInput preferences,
  }) async => 42;

  @override
  Future<ParsedIntentResult> parseIntent({
    required String prompt,
    String? originLguCode,
    double? latitude,
    double? longitude,
  }) async {
    return const ParsedIntentResult(
      source: 'deterministic-rule-parser',
      originLguCode: 'laoag-city',
      requiresUserConfirmation: true,
      explicitFields: ['days', 'vibe'],
      guideNote:
          'Excited for your 2-day trip around Pagudpud! I locked in what you shared — let’s quickly cover the remaining details below.',
      confidenceHighlights: ['2 days', 'Pagudpud', 'Coastal'],
      extractedPreferences: TripPreferenceInput(
        categories: ['natural_attraction'],
        preferredScenery: ['coastal'],
        preferredLgus: ['pagudpud', 'adams'],
        budgetAmount: 2500,
        availableDays: 2,
      ),
    );
  }

  @override
  Future<RecommendationResponse> fetchRecommendations(
    TripPreferenceInput input,
  ) async {
    return const RecommendationResponse(
      originName: 'Laoag City',
      totalMatches: 2,
      dispersalSummary: DispersalSummary(
        lesserKnownCount: 1,
        totalCount: 2,
        lesserKnownRatio: 0.5,
        meetsThirtyPercentTarget: true,
      ),
      relaxationSuggestions: [],
      items: [
        RecommendedStop(
          id: 7,
          slug: 'anuplig-falls',
          name: 'Anuplig Falls',
          lguCode: 'adams',
          lguName: 'Adams',
          tourismCluster: 'northern_coast',
          categoryCode: 'natural_attraction',
          categoryName: 'Natural Attraction',
          popularityTier: 'hidden_gem',
          isCommunityBased: true,
          isLesserKnown: true,
          recommendedDurationMinutes: 90,
          matchPercentage: 92,
          distanceKm: 64.5,
          estimatedTravelMinutes: 72,
          entryFeePhp: 50,
          isFree: false,
          explanationReasons: ['Matches Natural Attraction', 'Community spot in Adams'],
        ),
        RecommendedStop(
          id: 1,
          slug: 'pagudpud-saud-white-beach',
          name: 'Saud White Beach',
          lguCode: 'pagudpud',
          lguName: 'Pagudpud',
          tourismCluster: 'northern_coast',
          categoryCode: 'natural_attraction',
          categoryName: 'Natural Attraction',
          popularityTier: 'iconic_hub',
          isCommunityBased: false,
          isLesserKnown: false,
          recommendedDurationMinutes: 150,
          matchPercentage: 84,
          distanceKm: 58.2,
          estimatedTravelMinutes: 65,
          entryFeePhp: 0,
          isFree: true,
          explanationReasons: ['Open 24 hours', 'Free entry'],
        ),
      ],
    );
  }

  @override
  Future<GeneratedItinerary> generateItinerary(TripPreferenceInput input) async {
    return const GeneratedItinerary(
      originName: 'Laoag City',
      originLatitude: 18.1978,
      originLongitude: 120.5936,
      totalDays: 1,
      totalStops: 2,
      totalDistanceKm: 64.5,
      totalTravelMinutes: 72,
      totalVisitMinutes: 150,
      recalculationTimeMs: 18,
      lesserKnownCount: 1,
      lesserKnownRatio: 0.5,
      expenseBreakdown: ItineraryExpenseBreakdown(
        entranceAndActivityCost: 50,
        parkingCost: 20,
        mealsCost: 220,
        transportCost: 225,
        totalEstimatedCost: 515,
        budgetAmount: 2500,
        remainingBudget: 1985,
      ),
      feasibilityReport: FeasibilityReport(
        isFeasible: true,
        timeBudgetCompliant: true,
        operatingHoursCompliant: true,
        financialBudgetCompliant: true,
        timeWindowCompliant: true,
        routesCalculable: true,
        violatedConstraints: [],
      ),
      days: [
        ItineraryDayPlan(
          dayNumber: 1,
          dayOfWeek: 1,
          startTime: '08:00',
          endTime: '13:30',
          stops: [
            ItineraryStopItem(
              sequenceOrder: 1,
              destinationId: 7,
              slug: 'anuplig-falls',
              name: 'Anuplig Falls',
              lguCode: 'adams',
              lguName: 'Adams',
              categoryCode: 'natural_attraction',
              categoryName: 'Natural Attraction',
              popularityTier: 'hidden_gem',
              isCommunityBased: true,
              isLesserKnown: true,
              startTime: '09:12',
              endTime: '10:42',
              estimatedDurationMinutes: 90,
              travelTimeFromPrevMinutes: 72,
              distanceFromPrevKm: 64.5,
              legTransportCostPhp: 225,
              entryCostPhp: 70,
              estimatedMealCostPhp: 0,
              operatingWindowLabel: 'Open 24 hours',
              isOpenCompliant: true,
              latitude: 18.46,
              longitude: 120.90,
            ),
          ],
        ),
      ],
    );
  }
}

void main() {
  testWidgets('planner extracts intent, confirms constraints, and renders explainable recommendations', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(900, 1700);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          authNotifierProvider.overrideWith(
            () => FixedAuthNotifier(testTourist),
          ),
          lgusProvider.overrideWith((ref) async => fakeLguDirectory),
          taxonomyProvider.overrideWith((ref) async => fakeTaxonomy),
          plannerRepositoryProvider.overrideWithValue(_FakePlannerRepository()),
        ],
        child: MaterialApp(
          theme: AppTheme.light,
          home: const PlannerScreen(),
        ),
      ),
    );

    await tester.pumpAndSettle();

    expect(find.text('Plan your north.'), findsOneWidget);
    expect(find.text('Starting from Laoag City'), findsNothing);
    expect(find.text('1. Idea'), findsNothing);
    expect(find.text('2. Details'), findsNothing);
    expect(find.text('3. Places'), findsNothing);

    // Opener: enter natural-language prompt and extract
    await tester.enterText(
      find.byType(TextField),
      '2-day coastal trip near Pagudpud under 2500',
    );
    await tester.ensureVisible(find.text('Extract & Continue'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Extract & Continue'));
    await tester.pumpAndSettle();

    // Days & Vibe were explicitly stated -> automatically skipped!
    // Starts directly at Travelers (Question 1 of 4) with grounded AI note.
    expect(find.text('Question 1 of 4'), findsOneWidget);
    expect(
      find.text("Who's joining you on this adventure?"),
      findsOneWidget,
    );
    expect(
      find.text(
        'Excited for your 2-day trip around Pagudpud! I locked in what you shared — let’s quickly cover the remaining details below.',
      ),
      findsOneWidget,
    );
    expect(find.text('✓ 2 days'), findsOneWidget);
    await tester.tap(find.text('Couple / Duo'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Next'));
    await tester.pumpAndSettle();

    // Question 2 of 4: Budget
    expect(find.text('Question 2 of 4'), findsOneWidget);
    expect(find.text("What's your travel budget?"), findsOneWidget);
    expect(find.text('Per person'), findsOneWidget);
    expect(find.text('Total group'), findsOneWidget);

    await tester.tap(find.text('Total group'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('₱5,000'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Next'));
    await tester.pumpAndSettle();

    // Question 3 of 4: Transport
    expect(find.text('Question 3 of 4'), findsOneWidget);
    expect(
      find.text('How are you cruising through Ilocos Norte?'),
      findsOneWidget,
    );
    await tester.tap(find.text('Next'));
    await tester.pumpAndSettle();

    // Question 4 of 4: Final touches (including overnight stay for 2-day trip)
    expect(find.text('Question 4 of 4'), findsOneWidget);
    expect(find.text('Overnight stay (Day 2+ base)'), findsOneWidget);

    await tester.tap(find.text('Find matching places'));
    await tester.pumpAndSettle();

    expect(find.text('2d · ₱5000 total'), findsOneWidget);
    expect(find.text('Anuplig Falls'), findsOneWidget);
    expect(find.text('92% match'), findsOneWidget);
    expect(find.text('Hidden gem'), findsOneWidget);
    expect(
      find.text('1 of 2 suggested stops are community or lesser-known places (50%).'),
      findsOneWidget,
    );
  });

  testWidgets('planner conversational 7-question flow renders cleanly without overflow on 390x844 phone', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          authNotifierProvider.overrideWith(
            () => FixedAuthNotifier(testTourist),
          ),
          lgusProvider.overrideWith((ref) async => fakeLguDirectory),
          taxonomyProvider.overrideWith((ref) async => fakeTaxonomy),
          plannerRepositoryProvider.overrideWithValue(_FakePlannerRepository()),
        ],
        child: MaterialApp(
          theme: AppTheme.light,
          home: const PlannerScreen(),
        ),
      ),
    );

    await tester.pumpAndSettle();

    // Opener -> Step by step chat (all 7 separate questions including Origin)
    expect(find.text('Pagudpud Weekend'), findsOneWidget);
    await tester.ensureVisible(find.text("Let's plan step by step →"));
    await tester.pumpAndSettle();
    await tester.tap(find.text("Let's plan step by step →"));
    await tester.pumpAndSettle();

    for (var q = 1; q <= 6; q++) {
      expect(find.text('Question $q of 7'), findsOneWidget);
      await tester.tap(find.text('Next'));
      await tester.pumpAndSettle();
    }

    expect(find.text('Question 7 of 7'), findsOneWidget);
    await tester.tap(find.text('Find matching places'));
    await tester.pumpAndSettle();

    // Matched places
    expect(find.text('Matching places (2)'), findsOneWidget);
    expect(find.text('Build itinerary'), findsOneWidget);
  });

  testWidgets('itinerary screen renders route mini-map, human schedule summary, expense breakdown, and timeline', (
    tester,
  ) async {
    final container = ProviderContainer(
      overrides: [
        authNotifierProvider.overrideWith(
          () => FixedAuthNotifier(testTourist),
        ),
        plannerRepositoryProvider.overrideWithValue(_FakePlannerRepository()),
      ],
    );
    addTearDown(container.dispose);

    await container.read(plannerProvider.notifier).buildItinerary();

    await tester.pumpWidget(
      UncontrolledProviderScope(
        container: container,
        child: MaterialApp(
          theme: AppTheme.light,
          home: const ItineraryScreen(),
        ),
      ),
    );

    await tester.pumpAndSettle();

    expect(find.text('Smooth schedule · Fits your hours & budget'), findsOneWidget);
    expect(find.text('Day 1 map ↗'), findsOneWidget);
    expect(find.text('₱515 of ₱2500'), findsOneWidget);
    expect(find.text('Anuplig Falls'), findsOneWidget);
    expect(find.text('09:12 – 10:42'), findsOneWidget);

    expect(find.text('Save'), findsNWidgets(2));
    await tester.tap(find.text('Save').last);
    await tester.pumpAndSettle();
    expect(find.text('Name your trip'), findsOneWidget);
    await tester.tap(find.text('Save plan'));
    await tester.pumpAndSettle();
    expect(find.text('Saved'), findsNWidgets(2));
    expect(find.text('Itinerary saved to My Trips.'), findsOneWidget);
    expect(find.text('My Trips'), findsOneWidget);

    await tester.tap(find.byTooltip('Trip tools'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Adjust plan'));
    await tester.pumpAndSettle();
    expect(find.text('Per person'), findsOneWidget);
    expect(find.text('Total group'), findsOneWidget);
    expect(find.text('₱5,000'), findsOneWidget);

    Navigator.pop(tester.element(find.text('Recalculate plan')));
    await tester.pumpAndSettle();

    expect(find.byTooltip('Lock stop'), findsOneWidget);
    await tester.tap(find.byTooltip('Trip tools'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Share & split group budget'));
    await tester.pumpAndSettle();
    expect(find.text('Share & Group Split'), findsOneWidget);
    expect(find.text('Copy summary'), findsOneWidget);
  });

  testWidgets('planner renders removable chips for draft stops added by name', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(900, 1700);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    final container = ProviderContainer(
      overrides: [
        authNotifierProvider.overrideWith(
          () => FixedAuthNotifier(testTourist),
        ),
        lgusProvider.overrideWith((ref) async => fakeLguDirectory),
        taxonomyProvider.overrideWith((ref) async => fakeTaxonomy),
        plannerRepositoryProvider.overrideWithValue(_FakePlannerRepository()),
      ],
    );
    addTearDown(container.dispose);

    await container.read(authNotifierProvider.future);
    await tester.pumpWidget(
      UncontrolledProviderScope(
        container: container,
        child: MaterialApp(
          theme: AppTheme.light,
          home: const PlannerScreen(),
        ),
      ),
    );
    await tester.pumpAndSettle();

    container
        .read(plannerProvider.notifier)
        .addDestinationToDraft(7, name: 'Anuplig Falls');
    await tester.pumpAndSettle();

    await tester.scrollUntilVisible(
      find.text('Included stops'),
      200,
      scrollable: find.byType(Scrollable).first,
    );
    expect(find.text('Included stops'), findsOneWidget);
    expect(find.text('Anuplig Falls'), findsOneWidget);

    await tester.ensureVisible(find.widgetWithText(InputChip, 'Anuplig Falls'));
    await tester.pumpAndSettle();
    await tester.tap(
      find.descendant(
        of: find.widgetWithText(InputChip, 'Anuplig Falls'),
        matching: find.byType(Icon),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('Included stops'), findsNothing);
    expect(container.read(plannerProvider).preferences.lockedDestinationIds, isEmpty);
  });

  testWidgets('autoRouteNearestToFurthest and ItineraryMapScreen adjust route nearest to furthest', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(900, 1600);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    final container = ProviderContainer(
      overrides: [
        authNotifierProvider.overrideWith(
          () => FixedAuthNotifier(testTourist),
        ),
        plannerRepositoryProvider.overrideWithValue(_TwoStopFakeRepo()),
      ],
    );
    addTearDown(container.dispose);

    await container.read(plannerProvider.notifier).buildItinerary();
    final before = container.read(plannerProvider).itinerary!.days.first.stops;
    expect(before.map((s) => s.name), ['Far Falls', 'Near Pottery']);

    await tester.pumpWidget(
      UncontrolledProviderScope(
        container: container,
        child: MaterialApp(
          theme: AppTheme.light,
          home: const ItineraryMapScreen(),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Nearest → Furthest'), findsOneWidget);
    expect(find.text('Far Falls'), findsOneWidget);
    expect(find.text('Near Pottery'), findsOneWidget);

    await tester.tap(find.text('Nearest → Furthest'));
    await tester.pumpAndSettle();

    final afterAuto = container.read(plannerProvider).itinerary!.days.first.stops;
    expect(afterAuto.map((s) => s.name), ['Near Pottery', 'Far Falls']);

    container.read(plannerProvider.notifier).moveStopInDay(0, 0, 1);
    final afterManual = container.read(plannerProvider).itinerary!.days.first.stops;
    expect(afterManual.map((s) => s.name), ['Far Falls', 'Near Pottery']);
  });

  testWidgets('Start route switches to navigation HUD showing next destination, distance, ETA, and traffic', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(900, 1600);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    final container = ProviderContainer(
      overrides: [
        authNotifierProvider.overrideWith(
          () => FixedAuthNotifier(testTourist),
        ),
        plannerRepositoryProvider.overrideWithValue(_TwoStopFakeRepo()),
      ],
    );
    addTearDown(container.dispose);

    await container.read(plannerProvider.notifier).buildItinerary();

    await tester.pumpWidget(
      UncontrolledProviderScope(
        container: container,
        child: MaterialApp(
          theme: AppTheme.light,
          home: const ItineraryMapScreen(),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Start route'), findsOneWidget);
    await tester.tap(find.text('Start route'));
    await tester.pumpAndSettle();

    expect(find.text('NEXT DESTINATION · STOP 1 OF 2'), findsOneWidget);
    expect(find.text('64.5 km'), findsOneWidget);
    expect(find.text('ETA'), findsOneWidget);
    expect(find.text('TRAFFIC'), findsOneWidget);
    expect(find.text('Light traffic'), findsOneWidget);

    await tester.tap(find.text('Arrived · Next stop'));
    await tester.pumpAndSettle();

    expect(find.text('NEXT DESTINATION · STOP 2 OF 2'), findsOneWidget);
    expect(find.text('Finish route'), findsOneWidget);

    await tester.tap(find.text('Finish route'));
    await tester.pumpAndSettle();
    expect(container.read(plannerProvider).isNavigating, isFalse);
  });

  testWidgets('planner origin picker supports locations across the Philippines', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(900, 1600);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          authNotifierProvider.overrideWith(
            () => FixedAuthNotifier(testTourist),
          ),
          lgusProvider.overrideWith((ref) async => fakeLguDirectory),
          taxonomyProvider.overrideWith((ref) async => fakeTaxonomy),
          plannerRepositoryProvider.overrideWithValue(_FakePlannerRepository()),
        ],
        child: MaterialApp(
          theme: AppTheme.light,
          home: const PlannerScreen(),
        ),
      ),
    );
    await tester.pumpAndSettle();

    await tester.tap(find.text("Let's plan step by step →"));
    await tester.pumpAndSettle();

    expect(find.text('Where are you starting your trip from?'), findsOneWidget);
    await tester.tap(find.text('Pick another town or city (Laoag City)'));
    await tester.pumpAndSettle();

    expect(find.text('Use current GPS location'), findsOneWidget);
    expect(find.text('ACROSS THE PHILIPPINES'), findsOneWidget);
    expect(find.text('Metro Manila'), findsWidgets);

    await tester.tap(find.text('Metro Manila').last);
    await tester.pumpAndSettle();

    expect(find.text('Pick another town or city (Metro Manila)'), findsOneWidget);
  });
}

class _TwoStopFakeRepo extends _FakePlannerRepository {
  @override
  Future<GeneratedItinerary> generateItinerary(TripPreferenceInput input) async {
    return const GeneratedItinerary(
      originName: 'Laoag City',
      originLatitude: 18.1978,
      originLongitude: 120.5936,
      totalDays: 1,
      totalStops: 2,
      totalDistanceKm: 95,
      totalTravelMinutes: 90,
      totalVisitMinutes: 120,
      recalculationTimeMs: 12,
      lesserKnownCount: 1,
      lesserKnownRatio: 0.5,
      expenseBreakdown: ItineraryExpenseBreakdown(
        entranceAndActivityCost: 50,
        parkingCost: 0,
        mealsCost: 0,
        transportCost: 300,
        totalEstimatedCost: 350,
        budgetAmount: 2500,
        remainingBudget: 2150,
      ),
      feasibilityReport: FeasibilityReport(
        isFeasible: true,
        timeBudgetCompliant: true,
        operatingHoursCompliant: true,
        financialBudgetCompliant: true,
        timeWindowCompliant: true,
        routesCalculable: true,
        violatedConstraints: [],
      ),
      days: [
        ItineraryDayPlan(
          dayNumber: 1,
          dayOfWeek: 1,
          startTime: '08:00',
          endTime: '12:00',
          stops: [
            ItineraryStopItem(
              sequenceOrder: 1,
              destinationId: 7,
              slug: 'far-falls',
              name: 'Far Falls',
              lguCode: 'adams',
              lguName: 'Adams',
              categoryCode: 'natural_attraction',
              categoryName: 'Natural Attraction',
              popularityTier: 'hidden_gem',
              isCommunityBased: true,
              isLesserKnown: true,
              startTime: '09:10',
              endTime: '10:10',
              estimatedDurationMinutes: 60,
              travelTimeFromPrevMinutes: 70,
              distanceFromPrevKm: 64.5,
              legTransportCostPhp: 225,
              entryCostPhp: 50,
              estimatedMealCostPhp: 0,
              operatingWindowLabel: 'Open 24 hours',
              isOpenCompliant: true,
              latitude: 18.46,
              longitude: 120.90,
            ),
            ItineraryStopItem(
              sequenceOrder: 2,
              destinationId: 28,
              slug: 'near-pottery',
              name: 'Near Pottery',
              lguCode: 'san-nicolas',
              lguName: 'San Nicolas',
              categoryCode: 'artisan_craft_experience',
              categoryName: 'Artisan & Craft',
              popularityTier: 'hidden_gem',
              isCommunityBased: true,
              isLesserKnown: true,
              startTime: '10:40',
              endTime: '11:40',
              estimatedDurationMinutes: 60,
              travelTimeFromPrevMinutes: 30,
              distanceFromPrevKm: 30.5,
              legTransportCostPhp: 75,
              entryCostPhp: 0,
              estimatedMealCostPhp: 0,
              operatingWindowLabel: 'Open 08:00–17:00',
              isOpenCompliant: true,
              latitude: 18.21,
              longitude: 120.60,
            ),
          ],
        ),
      ],
    );
  }
}
