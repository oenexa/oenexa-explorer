import React from 'react'

export interface ToastProps {
  message: string | null
  onDismiss?: () => void
}

export const Toast: React.FC<ToastProps> = ({ message, onDismiss }) => {
  if (!message) return null
  return (
    <div className="toast-banner mt-3" role="status" aria-live="polite">
      <span>{message}</span>
      {onDismiss && (
        <button
          type="button"
          className="btn-sm secondary"
          onClick={onDismiss}
          aria-label="Dismiss notification"
        >
          Dismiss
        </button>
      )}
    </div>
  )
}
