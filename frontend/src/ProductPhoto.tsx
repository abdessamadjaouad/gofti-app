import { useState } from 'preact/hooks'
import { Icon } from './Icon'

// Share the same thumbnail and fallback everywhere. A fixed box keeps the
// text from moving as an image loads. Old saved baskets can have no URL.
export function ProductPhoto({ name, url }: { name: string; url?: string | null }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  if (url && url !== failedUrl) {
    return <img class="thumb" src={url} width="64" height="64" alt={name}
      loading="lazy" onError={() => setFailedUrl(url)} />
  }
  return <span class="thumb fallback" role="img" aria-label="Photo indisponible"><Icon name="basket" /></span>
}
