import { useState } from 'react'

export function FooterCopyright() {
  const [year] = useState(() => new Date().getFullYear())

  return (
    <span className="footer-copyright">
      © Lucas Dalossa Lopes {year}
    </span>
  )
}
