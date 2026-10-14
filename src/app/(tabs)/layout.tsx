import { Gate } from "@/components/app/gate";
import { TabBar } from "@/components/ui/nav";

export default function TabsLayout({ children }: LayoutProps<"/">) {
  return (
    <Gate>
      {children}
      <TabBar />
    </Gate>
  );
}
