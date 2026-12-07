export function Icon({ name }: { name: 'home' | 'basket' | 'clock' | 'gear' | 'plus' | 'search' | 'pin' | 'arrow' | 'trash' }) {
  return <svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><use href={'/icons.svg#i-' + name} /></svg>
}
