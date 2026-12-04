import { Dialog, DialogClose, DialogContent, DialogTitle } from "~/components/ui/dialog";

export function SearchModalFallback({ onClose }: { readonly onClose: () => void }) {
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
    >
      <DialogContent
        aria-describedby={undefined}
        showCloseButton={false}
        className="w-auto max-w-xs gap-0 rounded-xl bg-white px-4 py-3 text-gray-900 shadow-lg"
      >
        <DialogTitle className="sr-only">Loading search</DialogTitle>
        <div className="flex items-center gap-3 text-sm font-medium">
          <output>Loading search…</output>
          <DialogClose
            type="button"
            className="rounded-md px-2 py-1 text-xs font-medium text-gray-600 hover:bg-gray-100 hover:text-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Cancel
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}
