import { Navigation } from "@/components/Navigation";
import { Footer } from "@/components/home/Footer";
import { showHomeContent } from "@/content/home";
import { identity, showProfile } from "@/content/profile";

export default function ProjectsLayout({children}: {children: React.ReactNode}) {
  return <>
    <a href="#top" className="skip">Skip to content</a>
    <Navigation profile={identity} limited={!showProfile || !showHomeContent} />
    <main id="top" tabIndex={-1}>{children}</main>
    <Footer projectPage />
  </>;
}
