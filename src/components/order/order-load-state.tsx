import { usePPP } from "@/context/ppp-store";

export function OrderLoadState({ failed, retry }: { failed: boolean; retry: () => void }) {
  const { tr } = usePPP();
  return (
    <div className="mt-5 text-sm">
      {failed ? (
        <>
          <p role="alert">{tr("orders.loadError")}</p>
          <button
            type="button"
            className="mt-2 min-h-11 border border-border px-5 font-semibold focus-ppp"
            onClick={retry}
          >
            {tr("orders.retry")}
          </button>
        </>
      ) : (
        <p role="status">{tr("orders.loading")}</p>
      )}
    </div>
  );
}
