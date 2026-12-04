import { cn } from "cn";
import { ArrowUpDown, ChevronDown, X } from "lucide-react";
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router";

import { Button } from "~/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "~/components/ui/sheet";
import {
  applySearchSortToParams,
  buildSearchPath,
  DEFAULT_SEARCH_SORT,
  isSearchSort,
  SEARCH_SORT_OPTIONS,
  type SearchSort,
  searchSortLabels,
} from "~/search/search-url";

interface SearchSortProps {
  readonly sort: SearchSort;
}

export function SearchSortControl({ sort }: SearchSortProps) {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [sheetOpen, setSheetOpen] = useState(false);

  const isCustomSort = sort !== DEFAULT_SEARCH_SORT;
  const activeLabel = searchSortLabels[sort];

  const handleSelect = (value: string) => {
    if (!isSearchSort(value)) {
      return;
    }

    setSheetOpen(false);
    if (value === sort) {
      return;
    }

    navigate(buildSearchPath(applySearchSortToParams(new URLSearchParams(searchParams), value)));
  };

  return (
    <>
      <div className="hidden md:block">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="outline"
              className={cn(
                "h-10 gap-2 rounded-full px-4",
                isCustomSort && "border-foreground bg-accent/50 font-semibold",
              )}
              aria-label={`Sort vehicles: ${activeLabel}`}
            >
              <ArrowUpDown aria-hidden="true" />
              <span>{isCustomSort ? activeLabel : `Sort: ${activeLabel}`}</span>
              <ChevronDown aria-hidden="true" className="text-muted-foreground" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-52 p-1.5">
            <DropdownMenuRadioGroup value={sort} onValueChange={handleSelect}>
              {SEARCH_SORT_OPTIONS.map((option) => (
                <DropdownMenuRadioItem
                  key={option}
                  value={option}
                  className="cursor-pointer py-2 pl-2.5"
                >
                  {searchSortLabels[option]}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="md:hidden">
        <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
          <SheetTrigger asChild>
            <Button
              type="button"
              variant="outline"
              className={cn(
                "relative size-10 rounded-full p-0",
                isCustomSort && "border-foreground bg-accent/50",
              )}
              aria-label={`Sort vehicles: ${activeLabel}`}
            >
              <ArrowUpDown aria-hidden="true" />
              {isCustomSort ? (
                <span
                  aria-hidden="true"
                  className="absolute top-0.5 right-0.5 size-2.5 rounded-full border-2 border-background bg-foreground"
                />
              ) : null}
            </Button>
          </SheetTrigger>
          <SheetContent
            side="bottom"
            showCloseButton={false}
            className="gap-0 rounded-t-2xl px-5 pt-3 pb-6"
          >
            <div aria-hidden="true" className="mx-auto mb-3 h-1 w-9 rounded-full bg-border" />
            <SheetHeader className="flex-row items-center justify-between border-b border-border p-0 pb-3">
              <SheetTitle className="text-base font-semibold">Sort by</SheetTitle>
              <SheetDescription className="sr-only">
                Choose how search results are ordered.
              </SheetDescription>
              <SheetClose asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="size-8 shrink-0 rounded-full"
                >
                  <X className="size-4" aria-hidden="true" />
                  <span className="sr-only">Close</span>
                </Button>
              </SheetClose>
            </SheetHeader>

            <fieldset className="mt-1 divide-y divide-border">
              <legend className="sr-only">Sort by</legend>
              {SEARCH_SORT_OPTIONS.map((option) => {
                const selected = option === sort;

                return (
                  <label
                    key={option}
                    className={cn(
                      "flex w-full cursor-pointer items-center justify-between gap-3 py-3.5 text-left text-sm text-foreground",
                      selected && "font-semibold",
                    )}
                  >
                    <input
                      type="radio"
                      name="search-sort"
                      value={option}
                      checked={selected}
                      onChange={() => handleSelect(option)}
                      onClick={() => {
                        if (selected) {
                          setSheetOpen(false);
                        }
                      }}
                      className="sr-only"
                    />
                    <span>{searchSortLabels[option]}</span>
                    <span
                      aria-hidden="true"
                      className={cn(
                        "size-4 shrink-0 rounded-full border transition-colors",
                        selected ? "border-[5px] border-foreground" : "border-muted-foreground/50",
                      )}
                    />
                  </label>
                );
              })}
            </fieldset>
          </SheetContent>
        </Sheet>
      </div>
    </>
  );
}
