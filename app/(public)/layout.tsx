import Navbar from "@/components/ui/navbar";
import { InstallPrompt } from "@/components/pwa/install-prompt";

export default function PublicLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <>
            <Navbar />
            {children}
            <InstallPrompt />
        </>
    );
}
