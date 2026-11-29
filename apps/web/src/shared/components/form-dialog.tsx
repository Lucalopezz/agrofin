import { useId, useLayoutEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { Button } from './ui/button'

type Props = {
  title: string
  children: ReactNode
  busy?: boolean
  onClose: () => void
}

export function FormDialog({ title, children, busy = false, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const titleId = useId()

  useLayoutEffect(() => {
    const element = dialog.current
    if (!element) return
    const opener = document.activeElement
    const viewport = window.visualViewport

    function fitViewport() {
      if (!viewport || !element) return
      // Alguns celulares reduzem só a área visível quando abrem o teclado.
      element.style.setProperty('--dialog-height', `${viewport.height}px`)
      element.style.setProperty('--dialog-bottom', `${Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)}px`)
    }

    fitViewport()
    viewport?.addEventListener('resize', fitViewport)
    viewport?.addEventListener('scroll', fitViewport)
    element.showModal()
    // O título recebe o foco inicial para a pessoa ler o contexto antes de digitar.
    heading.current?.focus({ preventScroll: true })

    return () => {
      viewport?.removeEventListener('resize', fitViewport)
      viewport?.removeEventListener('scroll', fitViewport)
      element.close()
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true })
    }
  }, [])

  return createPortal(
    <dialog
      ref={dialog}
      className="form-dialog"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault()
        if (!busy) onClose()
      }}
    >
      <header className="form-dialog-header">
        <h2 ref={heading} id={titleId} tabIndex={-1}>{title}</h2>
        <Button type="button" variant="outline" disabled={busy} onClick={onClose}>
          <X size={18} aria-hidden="true" /> Fechar
        </Button>
      </header>
      <div className="form-dialog-body">{children}</div>
    </dialog>,
    document.body,
  )
}
