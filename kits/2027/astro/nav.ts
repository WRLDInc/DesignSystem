// The shapes Nav.astro and Foot.astro take.
export type NavLink = { label: string; href: string; icon: string; text: string };
export type NavArt = 'mark' | 'chat' | 'rack' | 'cut' | 'keys';
export type NavItem = { label: string } & ({ href: string } | { id: string; card: { title: string; cta: string; href: string; art: NavArt }; links: NavLink[] });
export type NavData = { sub: string; home: { label: string; href: string }; items: NavItem[]; search?: { label: string; href: string }; signin?: { label: string; href: string }; cta: { label: string; href: string } };
