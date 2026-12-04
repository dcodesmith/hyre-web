import { type RefObject, useState } from "react";
import { Link, useNavigation } from "react-router";

import type { CarSearchResponse, SearchCar } from "~/api/cars/schema";
import { calculateBookingUnits } from "~/booking/dates";
import { type BookingType, DAY_BOOKING_TYPE } from "~/booking/types";
import { VehicleCard } from "~/car/vehicle-card";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "~/components/ui/alert";
import { Button } from "~/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "~/components/ui/empty";
import { Skeleton } from "~/components/ui/skeleton";
import { useInfiniteScroll } from "~/hooks/use-infinite-scroll";
import { useSearchJourneyUrl } from "~/hooks/use-search-journey-url";
import { CarSkeleton } from "~/search/car-skeleton";
import { CompactSearchBar } from "~/search/compact-search-bar";
import { PaginationControl } from "~/search/pagination-control";
import { SearchFilters } from "~/search/search-filters";
import { buildResultsHeading } from "~/search/search-heading";
import { SearchModal } from "~/search/search-modal";
import { SearchSortControl } from "~/search/search-sort";
import {
  clearSearchFiltersPath,
  countActiveSearchFilters,
  DEFAULT_SEARCH_SORT,
  parseSearchFilters,
  parseSearchUrl,
  searchResultsIdentity,
  searchSortLabels,
} from "~/search/search-url";

interface SearchPageProps {
  readonly result: CarSearchResponse | null;
}

function SearchCarGrid({
  cars,
  bookingType,
  searchParams,
  hasDateFilters,
  totalUnits,
  hasMore,
  sentinelRef,
}: {
  readonly cars: SearchCar[];
  readonly bookingType: BookingType;
  readonly searchParams: URLSearchParams;
  readonly hasDateFilters: boolean;
  readonly totalUnits: number;
  readonly hasMore: boolean;
  readonly sentinelRef: RefObject<HTMLDivElement | null>;
}) {
  return (
    <>
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {cars.map((car, index) => (
          <VehicleCard
            key={car.id}
            car={car}
            bookingType={bookingType}
            booking={{ preserveSearch: searchParams }}
            priority={index < 6}
            variant="grid"
            showTotal={hasDateFilters}
            totalUnits={totalUnits}
          />
        ))}
      </div>
      {hasMore ? <div ref={sentinelRef} className="h-1" aria-hidden="true" /> : null}
    </>
  );
}

function SearchEmptyState({
  hasActiveFilters,
  searchParams,
}: {
  readonly hasActiveFilters: boolean;
  readonly searchParams: URLSearchParams;
}) {
  const description = hasActiveFilters
    ? "Try removing some filters or adjusting your search criteria."
    : "Try adjusting your dates or search criteria.";

  return (
    <Empty className="rounded-xl border border-gray-200 bg-white py-16">
      <EmptyHeader className="max-w-md gap-0">
        <EmptyTitle className="contents">
          <h3 className="mb-2 text-lg font-semibold text-gray-900">No vehicles found</h3>
        </EmptyTitle>
        <EmptyDescription className="mb-6 text-gray-600">{description}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent className="gap-3 sm:flex-row sm:justify-center">
        {hasActiveFilters ? (
          <Button variant="outline" className="h-10 px-4" asChild>
            <Link to={clearSearchFiltersPath(searchParams)}>Clear filters</Link>
          </Button>
        ) : null}
        <Button className="h-10 px-4" asChild>
          <Link to="/">Browse all vehicles</Link>
        </Button>
      </EmptyContent>
    </Empty>
  );
}

function SearchResultsContent({
  display,
  cars,
  bookingType,
  searchParams,
  hasDateFilters,
  totalUnits,
  hasMore,
  sentinelRef,
  hasActiveFilters,
}: {
  readonly display: "updating" | "empty" | "ready";
  readonly cars: SearchCar[];
  readonly bookingType: BookingType;
  readonly searchParams: URLSearchParams;
  readonly hasDateFilters: boolean;
  readonly totalUnits: number;
  readonly hasMore: boolean;
  readonly sentinelRef: RefObject<HTMLDivElement | null>;
  readonly hasActiveFilters: boolean;
}) {
  if (display === "updating") {
    return <CarSkeleton count={6} />;
  }

  if (display === "empty") {
    return <SearchEmptyState hasActiveFilters={hasActiveFilters} searchParams={searchParams} />;
  }

  return (
    <SearchCarGrid
      cars={cars}
      bookingType={bookingType}
      searchParams={searchParams}
      hasDateFilters={hasDateFilters}
      totalUnits={totalUnits}
      hasMore={hasMore}
      sentinelRef={sentinelRef}
    />
  );
}

function getResultsDisplay(isUpdating: boolean, carCount: number): "updating" | "empty" | "ready" {
  if (isUpdating) {
    return "updating";
  }

  return carCount === 0 ? "empty" : "ready";
}

function isSearchResultsUpdate(
  navigation: ReturnType<typeof useNavigation>,
  searchParams: URLSearchParams,
) {
  if (navigation.state !== "loading" || navigation.location?.pathname !== "/search") {
    return false;
  }

  const nextSearchParams = new URLSearchParams(navigation.location.search);
  return searchResultsIdentity(searchParams) !== searchResultsIdentity(nextSearchParams);
}

function SearchResults({
  result,
  searchParams,
}: {
  readonly result: CarSearchResponse;
  readonly searchParams: URLSearchParams;
}) {
  const navigation = useNavigation();
  const query = parseSearchUrl(searchParams);
  const bookingType: BookingType = query.bookingType ?? DAY_BOOKING_TYPE;
  const isUpdatingResults = isSearchResultsUpdate(navigation, searchParams);
  const {
    allItems: allCars,
    hasMore,
    fetchError,
    isLoading,
    sentinelRef,
    initialItemsCount,
    retry,
  } = useInfiniteScroll({
    initialItems: result.cars,
    initialPagination: result.pagination,
    searchParams,
  });
  const activeFilterCount = countActiveSearchFilters(parseSearchFilters(searchParams));
  const hasActiveFilters = activeFilterCount > 0;
  const hasDateFilters = Boolean(query.from && query.to);
  const totalUnits = calculateBookingUnits(query.from, query.to, bookingType);
  const resultsHeading = buildResultsHeading(result.pagination.total, result.filters.vehicleTypes);

  return (
    <>
      <div className="flex items-center justify-between gap-4 py-0 pb-2 sm:py-4 md:mb-4 md:py-0">
        <div className="min-w-0">
          <h1 className="m-0 font-semibold leading-5">
            {isUpdatingResults ? <Skeleton className="h-5 w-32" /> : resultsHeading}
          </h1>
          {!isUpdatingResults && query.sort !== DEFAULT_SEARCH_SORT ? (
            <p className="mt-1 text-xs text-muted-foreground md:hidden">
              Sorted by: {searchSortLabels[query.sort]}
            </p>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <SearchSortControl sort={query.sort} />
          <SearchFilters
            facets={result.facets}
            bookingType={bookingType}
            activeFilterCount={activeFilterCount}
          />
        </div>
      </div>

      <PaginationControl
        currentPage={result.pagination.page}
        totalPages={result.pagination.totalPages}
        hasNextPage={result.pagination.hasNextPage}
        hasPreviousPage={result.pagination.hasPreviousPage}
        searchParams={searchParams}
      />

      <SearchResultsContent
        display={getResultsDisplay(isUpdatingResults, allCars.length)}
        cars={allCars}
        bookingType={bookingType}
        searchParams={searchParams}
        hasDateFilters={hasDateFilters}
        totalUnits={totalUnits}
        hasMore={hasMore}
        sentinelRef={sentinelRef}
        hasActiveFilters={hasActiveFilters}
      />

      {!isUpdatingResults && hasMore && isLoading ? (
        <div className="mt-6">
          <CarSkeleton count={3} />
        </div>
      ) : null}

      {fetchError ? (
        <Alert variant="destructive" className="mt-6">
          <AlertTitle>Couldn&apos;t load more vehicles</AlertTitle>
          <AlertDescription>{fetchError}</AlertDescription>
          <AlertAction>
            <Button variant="outline" size="sm" onClick={retry}>
              Retry
            </Button>
          </AlertAction>
        </Alert>
      ) : null}

      {!isUpdatingResults && !hasMore && allCars.length > initialItemsCount ? (
        <p className="mt-6 py-8 text-center text-sm text-gray-500">
          You&apos;ve reached the end of available vehicles
        </p>
      ) : null}
    </>
  );
}

export function SearchPage({ result }: SearchPageProps) {
  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);
  const searchParams = useSearchJourneyUrl(result?.searchId);
  const resultsKey = searchResultsIdentity(searchParams);

  return (
    <div className="min-h-screen">
      <div className="fixed top-0 right-0 left-0 z-30 border-b-0 bg-gray-100 px-4 py-4 shadow-sm md:hidden">
        <SearchModal
          isOpen={isSearchModalOpen}
          onOpen={() => setIsSearchModalOpen(true)}
          onClose={() => setIsSearchModalOpen(false)}
          trigger={<CompactSearchBar />}
          preserveFilterParams
        />
      </div>

      <div className="mx-auto my-24 w-full px-4 sm:max-w-160 md:mt-3.5 md:mb-0 md:max-w-3xl lg:max-w-5xl xl:max-w-7xl">
        {result ? (
          <SearchResults key={resultsKey} result={result} searchParams={searchParams} />
        ) : (
          <Empty className="rounded-xl border border-amber-200 bg-amber-50 px-6 py-10">
            <EmptyHeader>
              <EmptyTitle className="contents">
                <h1 className="text-lg font-semibold text-gray-950">
                  Vehicles are temporarily unavailable
                </h1>
              </EmptyTitle>
              <EmptyDescription className="text-gray-600">
                Please try again shortly or contact Tripdly support for help with a booking.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}
      </div>
    </div>
  );
}
