export default function EmptyState({ text }: { text: string }) {
  return <div className="card muted" style={{ textAlign: 'center', padding: '28px 16px' }}>{text}</div>
}
