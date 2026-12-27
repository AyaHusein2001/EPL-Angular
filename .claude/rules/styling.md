---
paths:
  - 'src/**/*.html'
  - 'src/**/*.scss'
  - 'src/**/*.css'
  - 'src/**/*.ts'
---

# Styling and accessibility

- Material for controls, Tailwind for layout and spacing. Do not restyle the inside of a Material control with Tailwind.
- Only the league colours exist (`bg-primary`, `text-on-surface-variant` and so on); Tailwind defaults like `bg-red-500` do nothing. Add a new colour to `src/tailwind.css` as a `--mat-sys-*` reference, never as a hex value.
- Pair every background with its `on-` text colour.
- Keep `src/tailwind.css` plain CSS, because Tailwind v4 cannot go through Sass.
- Pages must work at 360 px without sideways scrolling, by keyboard, and with visible focus.
- Never show meaning by colour alone. Connect form errors to their fields.
- Wide content, such as the seat map, scrolls inside its own container, and its flex or grid parent needs `min-w-0`.
- A composite widget is one tab stop with arrow keys inside, as in `seat-map.ts`.
- There is no icon font: use inline SVG with `aria-hidden="true"` and label the button.
