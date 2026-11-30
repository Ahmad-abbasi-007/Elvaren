import { storeConfig } from "@/data/store-config";

export function AnnouncementBar() {
  return (
    <div className="announcement-bar">
      <div aria-live="polite" className="announcement-rotator">
        <p className="announcement-rotator__message announcement-rotator__message--first">
          Complimentary shipping on orders over ${storeConfig.freeShippingThreshold}
        </p>
        <p className="announcement-rotator__message announcement-rotator__message--second">
          Thoughtfully tailored, always
        </p>
      </div>
    </div>
  );
}
