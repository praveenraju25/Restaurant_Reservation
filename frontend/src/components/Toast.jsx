export default function Toast({ message, type = 'error', onClose }) {
  if (!message) return null;
  return (
    <div className={`toast toast-${type}`} role="status">
      <span>{message}</span>
      {onClose && <button aria-label="Dismiss message" onClick={onClose}>×</button>}
    </div>
  );
}
