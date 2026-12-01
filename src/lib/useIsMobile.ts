import { useEffect, useState } from "react";

const QUERY = "(max-width: 720px), (max-width: 960px) and (max-height: 520px)";

/** Phone layout switch. Landscape phones and short windows use it too. */
export function useIsMobile(): boolean {
  const [mobile, setMobile] = useState(() =>
    typeof window === "undefined" ? false : window.matchMedia(QUERY).matches,
  );

  useEffect(() => {
    const mq = window.matchMedia(QUERY);
    const onChange = () => setMobile(mq.matches);
    onChange();
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  return mobile;
}
