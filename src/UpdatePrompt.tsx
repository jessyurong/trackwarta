import { Modal } from "./Modal";
import { ChangelogList } from "./ChangelogView";
import type { useAppUpdate } from "./useAppUpdate";

type Props = { update: ReturnType<typeof useAppUpdate> };

export function UpdatePrompt({ update }: Props) {
  const {
    needRefresh,
    updateOpen,
    review,
    updating,
    openUpdate,
    updateLater,
    updateNow,
    offlineReady,
    dismissOfflineReady,
    whatsNew,
    dismissWhatsNew,
  } = update;

  const latestVersion = review?.entries[0]?.version;

  return (
    <>
      {needRefresh && !updateOpen && (
        <div className="update-banner" role="status" aria-live="polite">
          <span>New version available{review?.version ? `: v${review.version}` : ""}</span>
          <button type="button" onClick={openUpdate}>
            Review update
          </button>
        </div>
      )}

      {needRefresh && updateOpen && (
        <Modal
          title={review?.version ? `Update available: v${review.version}` : "Update available"}
          onClose={updateLater}
        >
          <p className="muted small">
            {review
              ? "Review the changes before updating. Your data will not be affected."
              : "A new version of the app is available. Fetching release notes…"}
          </p>
          {review ? (
            <ChangelogList entries={review.entries} />
          ) : (
            <p className="muted small" role="status">
              Loading release notes…
            </p>
          )}
          {!review?.entries.length && review && (
            <p className="muted small">New version available. Update to get the latest fixes.</p>
          )}
          <div className="row">
            <button type="button" className="primary" onClick={updateNow} disabled={updating}>
              {updating ? "Updating…" : "Update now"}
            </button>
            <button type="button" onClick={updateLater} disabled={updating}>
              Update later
            </button>
          </div>
        </Modal>
      )}

      {whatsNew && (
        <Modal title={`What's new in v${whatsNew[0]?.version}`} onClose={dismissWhatsNew}>
          <p className="muted small">Thanks for updating! Here&apos;s what&apos;s new:</p>
          <ChangelogList entries={whatsNew} />
          <div className="row">
            <button type="button" className="primary" onClick={dismissWhatsNew}>
              Got it
            </button>
          </div>
        </Modal>
      )}

      {offlineReady && (
        <div className="toast" role="status" aria-live="polite">
          <span>Ready to use offline</span>
          <button type="button" onClick={dismissOfflineReady} aria-label="Dismiss">
            ×
          </button>
        </div>
      )}
    </>
  );
}
