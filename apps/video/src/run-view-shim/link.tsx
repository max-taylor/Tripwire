import type { AnchorHTMLAttributes } from "react";

/** Stands in for next/link: a video has nothing to navigate to. */
const Link = (props: AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...props} />;

export default Link;
