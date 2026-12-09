# POS UI/UX Design & Anti-AI-Slop Standards

- **Design Source**: Follow Tatalora's existing Tailwind v4 + shadcn/Radix design tokens.
- **Anti-AI-Slop**: No excessive cards, decorative gradients, glassmorphism, random colors, oversized headings, fake data, or non-functional buttons. Every element must serve an operational purpose.
- **Cashier Terminal**: Prioritize speed—compact header (outlet, terminal, cashier/shift, online status), fast search + barcode input, category tabs, product grid, persistent cart panel, customer/discount controls, hold & checkout.
- **Management Screens**: Separate admin complexity (shifts, cash drawer, reports, settings, outlets, terminals, schedules) from the cashier screen.
- **Motion & Accessibility**: 100–250ms purposeful transitions, respect `prefers-reduced-motion`, ≥44px touch targets, visible focus rings, keyboard shortcuts that do not hijack barcode scanner input.
