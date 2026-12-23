import { requireAdminPage } from "../lib/admin-auth";
import StudioFrame from "./studio-frame";
import "./platform.css";

export default async function PlatformLayout({ children }) {
  await requireAdminPage();
  return <StudioFrame>{children}</StudioFrame>;
}
