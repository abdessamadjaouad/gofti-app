// Use one shared SVG sprite for decorative icons. The surrounding link or button
// provides the accessible name.
export function Icon({ name }: {
  name: 'home' | 'basket' | 'clock' | 'gear' | 'plus' | 'search' | 'pin' | 'arrow'
    | 'chevron' | 'check' | 'info' | 'phone'
}) {
  return <svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><use href={'/icons.svg#i-' + name} /></svg>
}
