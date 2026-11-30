import type { Metadata } from "next";
import { noIndex } from "../../../../lib/seo";

export const metadata: Metadata = {
  title: "Edit",
  ...noIndex,
};

export default function EditLayout({ children }: { children: React.ReactNode }) {
  return children;
}
