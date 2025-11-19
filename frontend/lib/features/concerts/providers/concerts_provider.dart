import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/di/injection.dart';
import '../../../core/models/concert.dart';
import '../../../core/network/api_client.dart';

class ConcertsState {
  final List<Concert> concerts;
  final bool isLoading;
  final bool isLoadingMore;
  final bool hasMore;
  final int currentPage;
  final String selectedCountry;
  final String? selectedState;
  final List<String> availableCountries;
  final List<String> availableStates;
  final bool filtersLoading;
  final String? errorMessage;

  const ConcertsState({
    required this.concerts,
    required this.isLoading,
    required this.isLoadingMore,
    required this.hasMore,
    required this.currentPage,
    required this.selectedCountry,
    required this.selectedState,
    required this.availableCountries,
    required this.availableStates,
    required this.filtersLoading,
    this.errorMessage,
  });

  factory ConcertsState.initial() => const ConcertsState(
        concerts: <Concert>[],
        isLoading: true,
        isLoadingMore: false,
        hasMore: true,
        currentPage: 0,
        selectedCountry: '',
        selectedState: null,
        availableCountries: <String>[],
        availableStates: <String>[],
        filtersLoading: true,
        errorMessage: null,
      );

  ConcertsState copyWith({
    List<Concert>? concerts,
    bool? isLoading,
    bool? isLoadingMore,
    bool? hasMore,
    int? currentPage,
    String? selectedCountry,
    String? selectedState,
    List<String>? availableCountries,
    List<String>? availableStates,
    bool? filtersLoading,
    String? errorMessage,
  }) {
    return ConcertsState(
      concerts: concerts ?? this.concerts,
      isLoading: isLoading ?? this.isLoading,
      isLoadingMore: isLoadingMore ?? this.isLoadingMore,
      hasMore: hasMore ?? this.hasMore,
      currentPage: currentPage ?? this.currentPage,
      selectedCountry: selectedCountry ?? this.selectedCountry,
      selectedState: selectedState ?? this.selectedState,
      availableCountries: availableCountries ?? this.availableCountries,
      availableStates: availableStates ?? this.availableStates,
      filtersLoading: filtersLoading ?? this.filtersLoading,
      errorMessage: errorMessage,
    );
  }
}

class ConcertsController extends StateNotifier<ConcertsState> {
  ConcertsController(this._apiClient) : super(ConcertsState.initial()) {
    _initialize();
  }

  static const int _pageSize = 20;
  final ApiClient _apiClient;

  Future<void> _initialize() async {
    await Future.wait([
      _loadFilters(),
      _loadConcerts(reset: true),
    ]);
  }

  Future<void> refresh() async {
    await Future.wait([
      _loadFilters(country: state.selectedCountry),
      _loadConcerts(reset: true),
    ]);
  }

  Future<void> selectCountry(String value) async {
    final normalized = value.toUpperCase();
    if (normalized == state.selectedCountry.toUpperCase()) {
      return;
    }

    state = state.copyWith(
      selectedCountry: normalized,
      selectedState: null,
      availableStates: const <String>[],
    );

    await _loadFilters(country: normalized);
    await _loadConcerts(reset: true);
  }

  Future<void> selectState(String value) async {
    final normalized = value.trim().toUpperCase();
    final nextState = normalized.isEmpty ? null : normalized;
    if (nextState == state.selectedState) return;

    state = state.copyWith(selectedState: nextState);
    await _loadConcerts(reset: true);
  }

  Future<void> loadMore() async {
    if (state.isLoading || state.isLoadingMore || !state.hasMore) {
      return;
    }
    await _loadConcerts(reset: false);
  }

  Future<void> _loadFilters({String? country}) async {
    state = state.copyWith(filtersLoading: true);
    try {
      final response = await _apiClient.getConcertFilters(
        country: (country != null && country.isNotEmpty) ? country : null,
      );
      final countries = ((response.data['countries'] as List<dynamic>? ?? [])
              .cast<String>())
          .map((code) => code.toUpperCase())
          .toList();
      final states = ((response.data['states'] as List<dynamic>? ?? [])
              .cast<String>())
          .map((code) => code.toUpperCase())
          .toList();

      state = state.copyWith(
        availableCountries: countries,
        availableStates: states,
        filtersLoading: false,
      );
    } catch (error) {
      state = state.copyWith(filtersLoading: false);
    }
  }

  Future<void> _loadConcerts({required bool reset}) async {
    if (reset) {
      state = state.copyWith(
        isLoading: true,
        errorMessage: null,
        concerts: [],
        hasMore: true,
        currentPage: 0,
      );
    } else {
      state = state.copyWith(
        isLoadingMore: true,
        errorMessage: null,
      );
    }

    final nextPage = reset ? 1 : state.currentPage + 1;

    try {
      final response = await _apiClient.getConcerts(
        country:
            state.selectedCountry.isNotEmpty ? state.selectedCountry : null,
        state: state.selectedState,
        page: nextPage,
        pageSize: _pageSize,
      );

      final List<dynamic> concertsJson =
          response.data['concerts'] as List<dynamic>? ?? [];
      final newConcerts = concertsJson
          .map((json) => Concert.fromJson(json as Map<String, dynamic>))
          .toList();

      final pagination =
          response.data['pagination'] as Map<String, dynamic>? ?? {};
      final hasMore = pagination['hasMore'] as bool? ??
          (newConcerts.length == _pageSize);

      final updatedList =
          reset ? newConcerts : [...state.concerts, ...newConcerts];

      state = state.copyWith(
        concerts: updatedList,
        isLoading: false,
        isLoadingMore: false,
        hasMore: hasMore,
        currentPage: nextPage,
        errorMessage: null,
      );
    } catch (error) {
      state = state.copyWith(
        isLoading: false,
        isLoadingMore: false,
        errorMessage: error.toString(),
      );
    }
  }
}

final concertsControllerProvider =
    StateNotifierProvider.autoDispose<ConcertsController, ConcertsState>((ref) {
  final apiClient = getIt<ApiClient>();
  return ConcertsController(apiClient);
});

final featuredConcertsProvider = FutureProvider<List<Concert>>((ref) async {
  final apiClient = getIt<ApiClient>();
  final response = await apiClient.getFeaturedConcerts();

  final List<dynamic> concertsJson = response.data['concerts'] as List<dynamic>? ?? [];
  return concertsJson
      .map((json) => Concert.fromJson(json as Map<String, dynamic>))
      .toList();
});
