import { signal } from "@preact/signals";
import { t } from "../i18n";
import { androidNative, haptic, isIos } from "../native";
import { IconChevronRight, IconClose, IconFolder, IconPhotoLibrary } from "./Icons";
import { Overlay } from "./RecipeDetail";

type PhotoCallback = (files: File[]) => unknown;

const pendingPhotoCallback = signal<PhotoCallback | null>(null);

/**
 * On iOS, present our native 2-option Action Sheet ("Photo Library" / "Choose Files" only —
 * never "Take Photo") backed by PHPickerViewController and UIDocumentPickerViewController.
 * Returns true if handled natively, false so desktop/web/Android fall back to <input type="file">.
 */
export function requestIosPhotoPick(onPicked: PhotoCallback): boolean {
  if (!isIos || !androidNative?.pickNativePhotos) return false;
  haptic("light");
  pendingPhotoCallback.value = onPicked;
  return true;
}

export function PhotoPickerSheet() {
  const cb = pendingPhotoCallback.value;
  if (!cb) return null;

  const close = () => {
    pendingPhotoCallback.value = null;
  };

  const pick = async (source: "library" | "files") => {
    haptic("selection");
    const handler = pendingPhotoCallback.value;
    pendingPhotoCallback.value = null;
    if (!handler || !androidNative?.pickNativePhotos) return;
    try {
      const files = await androidNative.pickNativePhotos(source);
      if (files.length > 0) await handler(files);
    } catch {
      // Cancelled or unavailable — ignore silently.
    }
  };

  return (
    <Overlay onClose={close}>
      <div class="dialog action-sheet" role="dialog" aria-modal="true" aria-label={t("photoSourceTitle")}>
        <div class="detail-head">
          <h2>{t("photoSourceTitle")}</h2>
          <button class="icon-btn" aria-label={t("close")} onClick={close}>
            <IconClose size={16} />
          </button>
        </div>
        <div class="sheet-list">
          <button type="button" class="sheet-item" onClick={() => void pick("library")}>
            <span class="sheet-item-main">
              <IconPhotoLibrary size={19} />
              <span>{t("photoSourceLibrary")}</span>
            </span>
            <IconChevronRight size={16} />
          </button>
          <button type="button" class="sheet-item" onClick={() => void pick("files")}>
            <span class="sheet-item-main">
              <IconFolder size={19} />
              <span>{t("photoSourceFiles")}</span>
            </span>
            <IconChevronRight size={16} />
          </button>
        </div>
      </div>
    </Overlay>
  );
}
